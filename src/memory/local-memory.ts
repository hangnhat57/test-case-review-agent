// src/memory/local-memory.ts
// Local memory using Markdown files

import * as fs from 'fs';
import * as path from 'path';
import { MemoryEntry } from './types.js';

export class LocalMemory {
  private storagePath: string;

  constructor(storagePath: string) {
    this.storagePath = storagePath;
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    const dirs = ['knowledge', 'projects', 'reviews', 'gaps'];
    for (const dir of dirs) {
      const dirPath = path.join(this.storagePath, dir);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
    }
  }

  // ==================== PROJECT KNOWLEDGE ====================

  /**
   * Save project knowledge to markdown file
   */
  saveProjectKnowledge(projectId: string, knowledge: {
    functions: Array<{
      name: string;
      filePath: string;
      complexity: number;
      scenarios: Array<{ type: string; description: string }>;
    }>;
    apiEndpoints: Array<{
      method: string;
      path: string;
      filePath: string;
    }>;
    errorTypes: string[];
    businessRules: string[];
  }): void {
    const projectDir = path.join(this.storagePath, 'projects', projectId);
    if (!fs.existsSync(projectDir)) {
      fs.mkdirSync(projectDir, { recursive: true });
    }

    // Save as JSON for structured access
    fs.writeFileSync(
      path.join(projectDir, 'knowledge.json'),
      JSON.stringify(knowledge, null, 2)
    );

    // Save as Markdown for human readability
    const md = this.knowledgeToMarkdown(projectId, knowledge);
    fs.writeFileSync(path.join(projectDir, 'KNOWLEDGE.md'), md);
  }

  /**
   * Load project knowledge from file
   */
  loadProjectKnowledge(projectId: string): any | null {
    const filePath = path.join(this.storagePath, 'projects', projectId, 'knowledge.json');
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch {
      return null;
    }
  }

  private knowledgeToMarkdown(projectId: string, knowledge: any): string {
    let md = `# Project Knowledge: ${projectId}\n\n`;
    md += `Generated: ${new Date().toISOString()}\n\n`;

    // Summary
    md += `## Summary\n`;
    md += `- Functions: ${knowledge.functions?.length || 0}\n`;
    md += `- API Endpoints: ${knowledge.apiEndpoints?.length || 0}\n`;
    md += `- Error Types: ${knowledge.errorTypes?.length || 0}\n`;
    md += `- Business Rules: ${knowledge.businessRules?.length || 0}\n\n`;

    // API Endpoints
    if (knowledge.apiEndpoints?.length > 0) {
      md += `## API Endpoints\n\n`;
      md += `| Method | Path | File |\n|--------|------|------|\n`;
      for (const ep of knowledge.apiEndpoints) {
        md += `| ${ep.method} | ${ep.path} | ${ep.filePath} |\n`;
      }
      md += '\n';
    }

    // Error Types
    if (knowledge.errorTypes?.length > 0) {
      md += `## Error Types\n\n`;
      for (const err of knowledge.errorTypes) {
        md += `- ${err}\n`;
      }
      md += '\n';
    }

    // Business Rules
    if (knowledge.businessRules?.length > 0) {
      md += `## Business Rules\n\n`;
      for (const rule of knowledge.businessRules) {
        md += `- ${rule}\n`;
      }
      md += '\n';
    }

    // Functions
    md += `## Functions\n\n`;
    for (const func of (knowledge.functions || []).slice(0, 50)) {
      md += `### ${func.name}\n`;
      md += `- File: ${func.filePath}\n`;
      md += `- Complexity: ${func.complexity}\n`;
      if (func.scenarios?.length > 0) {
        md += `- Scenarios:\n`;
        for (const s of func.scenarios.slice(0, 5)) {
          md += `  - [${s.type}] ${s.description}\n`;
        }
      }
      md += '\n';
    }

    return md;
  }

  // ==================== GAPS ====================

  /**
   * Store a gap (missed scenario)
   */
  storeGap(projectId: string, gap: string, source: string): void {
    const gapsFile = path.join(this.storagePath, 'gaps', `${projectId}.md`);
    const entry = `- ${gap} (from: ${source}, at: ${new Date().toISOString()})\n`;
    fs.appendFileSync(gapsFile, entry);
  }

  /**
   * Get gaps for a project
   */
  getGaps(projectId: string): string[] {
    const gapsFile = path.join(this.storagePath, 'gaps', `${projectId}.md`);
    try {
      const content = fs.readFileSync(gapsFile, 'utf-8');
      return content.split('\n')
        .filter(line => line.startsWith('- '))
        .map(line => line.replace(/^- /, '').replace(/ \(from:.*$/, ''));
    } catch {
      return [];
    }
  }

  // ==================== REVIEWS ====================

  /**
   * Store review result
   */
  storeReview(projectId: string, review: {
    file: string;
    score: number;
    coverage: number;
    date: string;
    summary?: string;
  }): void {
    const reviewsFile = path.join(this.storagePath, 'reviews', `${projectId}.jsonl`);
    const entry = JSON.stringify(review) + '\n';
    fs.appendFileSync(reviewsFile, entry);
  }

  /**
   * Get review history for a project
   */
  getReviews(projectId: string, limit: number = 10): Array<{
    file: string;
    score: number;
    coverage: number;
    date: string;
  }> {
    const reviewsFile = path.join(this.storagePath, 'reviews', `${projectId}.jsonl`);
    try {
      const content = fs.readFileSync(reviewsFile, 'utf-8');
      return content.split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line))
        .reverse()
        .slice(0, limit);
    } catch {
      return [];
    }
  }

  // ==================== SEARCH (Simple keyword) ====================

  /**
   * Simple keyword search in project knowledge
   */
  search(projectId: string, query: string): MemoryEntry[] {
    const knowledge = this.loadProjectKnowledge(projectId);
    if (!knowledge) return [];

    const results: MemoryEntry[] = [];
    const queryLower = query.toLowerCase();
    const keywords = queryLower.split(/\s+/).filter(k => k.length > 2);

    // Search functions
    for (const func of knowledge.functions || []) {
      const text = `${func.name} ${func.filePath} ${func.scenarios?.map((s: any) => s.description).join(' ') || ''}`.toLowerCase();
      const matches = keywords.filter(k => text.includes(k));
      
      if (matches.length > 0) {
        results.push({
          id: `func-${func.name}`,
          type: 'function',
          content: `Function: ${func.name}\nFile: ${func.filePath}\nScenarios: ${func.scenarios?.map((s: any) => s.description).join('; ') || 'none'}`,
          metadata: func,
          source: func.filePath,
          projectId,
          createdAt: new Date(),
        });
      }
    }

    // Search endpoints
    for (const ep of knowledge.apiEndpoints || []) {
      const text = `${ep.method} ${ep.path} ${ep.filePath}`.toLowerCase();
      const matches = keywords.filter(k => text.includes(k));
      
      if (matches.length > 0) {
        results.push({
          id: `ep-${ep.method}-${ep.path}`,
          type: 'endpoint',
          content: `${ep.method} ${ep.path} (${ep.filePath})`,
          metadata: ep,
          source: ep.filePath,
          projectId,
          createdAt: new Date(),
        });
      }
    }

    // Search business rules
    for (const rule of knowledge.businessRules || []) {
      if (keywords.some(k => rule.toLowerCase().includes(k))) {
        results.push({
          id: `rule-${rule.slice(0, 20)}`,
          type: 'business_rule',
          content: rule,
          metadata: {},
          source: 'learned',
          projectId,
          createdAt: new Date(),
        });
      }
    }

    return results;
  }
}
