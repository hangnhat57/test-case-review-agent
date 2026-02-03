// src/memory/memory-manager.ts
// Unified memory manager: Local (MD) + Remote (Dify RAG)

import { LocalMemory } from './local-memory.js';
import { DifyClient } from './dify-client.js';
import { MemoryConfig, MemoryEntry, SearchResult } from './types.js';

export class MemoryManager {
  private local: LocalMemory;
  private remote?: DifyClient;
  private config: MemoryConfig;

  constructor(config: MemoryConfig) {
    this.config = config;
    this.local = new LocalMemory(config.local.storagePath);

    if (config.remote?.enabled && config.remote.provider === 'dify') {
      this.remote = new DifyClient({
        baseUrl: config.remote.baseUrl,
        apiKey: config.remote.apiKey,
        datasetId: config.remote.datasetId,
      });
    }
  }

  async initialize(): Promise<void> {
    // Verify Dify connection if enabled
    if (this.remote) {
      try {
        const dataset = await this.remote.getDataset();
        console.log(`Connected to Dify dataset: ${dataset.name} (${dataset.document_count} docs)`);
      } catch (e) {
        console.warn(`Warning: Could not connect to Dify: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  // ==================== STORE ====================

  /**
   * Store project knowledge (both local and remote)
   */
  async storeProjectKnowledge(projectId: string, knowledge: any): Promise<void> {
    // Always store locally
    this.local.saveProjectKnowledge(projectId, knowledge);

    // Sync to Dify if enabled
    if (this.remote && this.config.remote?.enabled) {
      await this.syncToRemote(projectId, knowledge);
    }
  }

  /**
   * Sync knowledge to Dify RAG
   */
  private async syncToRemote(projectId: string, knowledge: any): Promise<void> {
    if (!this.remote) return;

    try {
      // Create/update document for each major section
      
      // 1. API Endpoints document
      if (knowledge.apiEndpoints?.length > 0) {
        const endpointsText = knowledge.apiEndpoints
          .map((ep: any) => `${ep.method} ${ep.path}\nFile: ${ep.filePath}\n`)
          .join('\n---\n');
        
        await this.remote.createDocument(
          `${projectId}-api-endpoints`,
          `# API Endpoints for ${projectId}\n\n${endpointsText}`
        );
      }

      // 2. Functions document (split if too large)
      const functions = knowledge.functions || [];
      const chunkSize = 50;
      for (let i = 0; i < functions.length; i += chunkSize) {
        const chunk = functions.slice(i, i + chunkSize);
        const functionsText = chunk
          .map((f: any) => {
            const scenarios = f.scenarios?.map((s: any) => `  - [${s.type}] ${s.description}`).join('\n') || '';
            return `## ${f.name}\nFile: ${f.filePath}\nComplexity: ${f.complexity}\nScenarios:\n${scenarios}`;
          })
          .join('\n\n---\n\n');
        
        await this.remote.createDocument(
          `${projectId}-functions-${Math.floor(i / chunkSize) + 1}`,
          `# Functions for ${projectId} (Part ${Math.floor(i / chunkSize) + 1})\n\n${functionsText}`
        );
      }

      // 3. Error types document
      if (knowledge.errorTypes?.length > 0) {
        await this.remote.createDocument(
          `${projectId}-error-types`,
          `# Error Types for ${projectId}\n\n${knowledge.errorTypes.map((e: string) => `- ${e}`).join('\n')}`
        );
      }

      // 4. Business rules document
      if (knowledge.businessRules?.length > 0) {
        await this.remote.createDocument(
          `${projectId}-business-rules`,
          `# Business Rules for ${projectId}\n\n${knowledge.businessRules.map((r: string) => `- ${r}`).join('\n')}`
        );
      }

      console.log(`Synced ${projectId} knowledge to Dify RAG`);
    } catch (e) {
      console.warn(`Warning: Could not sync to Dify: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * Store gap
   */
  async storeGap(projectId: string, gap: string, source: string): Promise<void> {
    // Store locally
    this.local.storeGap(projectId, gap, source);

    // Also add to Dify as segment if enabled
    if (this.remote && this.config.remote?.enabled) {
      try {
        // Find or create gaps document
        const docs = await this.remote.listDocuments({ keyword: `${projectId}-gaps` });
        if (docs.data.length > 0) {
          await this.remote.addSegment(docs.data[0].id, `Gap: ${gap}\nSource: ${source}`);
        } else {
          await this.remote.createDocument(
            `${projectId}-gaps`,
            `# Gaps for ${projectId}\n\n- ${gap} (from: ${source})`
          );
        }
      } catch {
        // Ignore remote errors
      }
    }
  }

  /**
   * Store review
   */
  async storeReview(projectId: string, review: {
    file: string;
    score: number;
    coverage: number;
    date: string;
  }): Promise<void> {
    this.local.storeReview(projectId, review);
  }

  // ==================== RETRIEVE ====================

  /**
   * Load project knowledge (local only)
   */
  loadProjectKnowledge(projectId: string): any | null {
    return this.local.loadProjectKnowledge(projectId);
  }

  /**
   * Get gaps
   */
  getGaps(projectId: string): string[] {
    return this.local.getGaps(projectId);
  }

  /**
   * Get reviews
   */
  getReviews(projectId: string, limit: number = 10): Array<{
    file: string;
    score: number;
    coverage: number;
    date: string;
  }> {
    return this.local.getReviews(projectId, limit);
  }

  // ==================== SEARCH ====================

  /**
   * Search knowledge (local + remote)
   */
  async search(projectId: string, query: string, options?: {
    useRemote?: boolean;
    topK?: number;
  }): Promise<SearchResult> {
    const results: MemoryEntry[] = [];
    let source: 'local' | 'remote' | 'both' = 'local';

    // Local search (always)
    const localResults = this.local.search(projectId, query);
    results.push(...localResults);

    // Remote search (if enabled)
    if (options?.useRemote !== false && this.remote && this.config.remote?.enabled) {
      try {
        const remoteResults = await this.remote.search(query, {
          topK: options?.topK || 10,
          scoreThreshold: 0.5,
        });

        for (const record of remoteResults.records) {
          results.push({
            id: record.segment.id,
            type: 'scenario',
            content: record.segment.content,
            metadata: {
              score: record.score,
              keywords: record.segment.keywords,
              documentId: record.segment.document_id,
            },
            source: 'dify',
            projectId,
            createdAt: new Date(record.segment.created_at * 1000),
          });
        }

        source = localResults.length > 0 ? 'both' : 'remote';
      } catch (e) {
        console.warn(`Remote search failed: ${e instanceof Error ? e.message : e}`);
      }
    }

    return { entries: results, source };
  }

  /**
   * Search specifically for scenarios relevant to test case review
   */
  async searchScenarios(projectId: string, testCaseText: string): Promise<MemoryEntry[]> {
    const result = await this.search(projectId, testCaseText, { useRemote: true, topK: 20 });
    return result.entries.filter(e => 
      e.type === 'function' || e.type === 'scenario' || e.type === 'endpoint'
    );
  }

  /**
   * Search for similar gaps
   */
  async searchGaps(projectId: string, scenario: string): Promise<string[]> {
    const gaps = this.local.getGaps(projectId);
    const queryLower = scenario.toLowerCase();
    
    return gaps.filter(gap => {
      const gapLower = gap.toLowerCase();
      const keywords = queryLower.split(/\s+/).filter(k => k.length > 3);
      return keywords.some(k => gapLower.includes(k));
    });
  }

  // ==================== DIFY SPECIFIC ====================

  /**
   * Get Dify dataset info
   */
  async getRemoteInfo(): Promise<{
    connected: boolean;
    name?: string;
    documentCount?: number;
    wordCount?: number;
  }> {
    if (!this.remote) {
      return { connected: false };
    }

    try {
      const dataset = await this.remote.getDataset();
      return {
        connected: true,
        name: dataset.name,
        documentCount: dataset.document_count,
        wordCount: dataset.word_count,
      };
    } catch {
      return { connected: false };
    }
  }

  /**
   * Force sync all projects to Dify
   */
  async syncAllToRemote(): Promise<void> {
    if (!this.remote) {
      throw new Error('Remote memory not configured');
    }

    // Get all project directories
    const projectsDir = `${this.config.local.storagePath}/projects`;
    const { readdirSync } = await import('fs');
    
    try {
      const projects = readdirSync(projectsDir);
      for (const projectId of projects) {
        const knowledge = this.local.loadProjectKnowledge(projectId);
        if (knowledge) {
          console.log(`Syncing ${projectId}...`);
          await this.syncToRemote(projectId, knowledge);
        }
      }
    } catch {
      // Projects dir may not exist
    }
  }
}

// Re-export for backward compatibility
export { LocalMemory } from './local-memory.js';
export { DifyClient } from './dify-client.js';
export * from './types.js';
