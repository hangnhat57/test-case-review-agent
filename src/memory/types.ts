// src/memory/types.ts

export interface MemoryConfig {
  // Local memory (markdown files)
  local: {
    enabled: boolean;
    storagePath: string;
  };
  // Remote RAG (Dify)
  remote?: {
    enabled: boolean;
    provider: 'dify';
    baseUrl: string;       // e.g., https://api.dify.ai/v1 or self-hosted
    apiKey: string;
    datasetId: string;     // Dify dataset/knowledge base ID
  };
}

export interface MemoryEntry {
  id: string;
  type: 'function' | 'scenario' | 'endpoint' | 'error_type' | 'business_rule' | 'gap' | 'review';
  content: string;
  metadata: Record<string, unknown>;
  source: string;         // which repo/file this came from
  projectId: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface SearchResult {
  entries: MemoryEntry[];
  source: 'local' | 'remote' | 'both';
  scores?: number[];
}

export interface DifyDocument {
  id: string;
  name: string;
  text: string;
  status: string;
  created_at: number;
}

export interface DifyHitTestingResult {
  records: Array<{
    segment: {
      id: string;
      content: string;
      document_id: string;
      position: number;
      word_count: number;
      tokens: number;
      keywords: string[];
      hit_count: number;
      index_node_hash: string;
      enabled: boolean;
      disabled_at: number | null;
      disabled_by: string | null;
      status: string;
      created_by: string;
      created_at: number;
      answer: string | null;
    };
    score: number;
    tsne_position: unknown;
  }>;
}
