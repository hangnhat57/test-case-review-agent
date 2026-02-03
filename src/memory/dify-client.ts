// src/memory/dify-client.ts
// Dify RAG API client for remote memory

import { DifyDocument, DifyHitTestingResult } from './types.js';

export interface DifyConfig {
  baseUrl: string;
  apiKey: string;
  datasetId: string;
}

export class DifyClient {
  private config: DifyConfig;

  constructor(config: DifyConfig) {
    this.config = config;
  }

  private get headers(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.config.apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    
    const response = await fetch(url, {
      method,
      headers: this.headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Dify API error: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // ==================== DOCUMENTS ====================

  /**
   * Create document by text
   * POST /datasets/{dataset_id}/document/create-by-text
   */
  async createDocument(name: string, text: string, options?: {
    indexingTechnique?: 'high_quality' | 'economy';
    processRule?: {
      mode: 'automatic' | 'custom';
      rules?: {
        pre_processing_rules?: Array<{ id: string; enabled: boolean }>;
        segmentation?: { separator: string; max_tokens: number };
      };
    };
  }): Promise<{ document: DifyDocument; batch: string }> {
    return this.request('POST', `/datasets/${this.config.datasetId}/document/create-by-text`, {
      name,
      text,
      indexing_technique: options?.indexingTechnique || 'high_quality',
      process_rule: options?.processRule || { mode: 'automatic' },
    });
  }

  /**
   * Update document by text
   * POST /datasets/{dataset_id}/documents/{document_id}/update-by-text
   */
  async updateDocument(documentId: string, name: string, text: string): Promise<{ document: DifyDocument; batch: string }> {
    return this.request('POST', `/datasets/${this.config.datasetId}/documents/${documentId}/update-by-text`, {
      name,
      text,
    });
  }

  /**
   * Delete document
   * DELETE /datasets/{dataset_id}/documents/{document_id}
   */
  async deleteDocument(documentId: string): Promise<{ result: string }> {
    return this.request('DELETE', `/datasets/${this.config.datasetId}/documents/${documentId}`);
  }

  /**
   * List documents
   * GET /datasets/{dataset_id}/documents
   */
  async listDocuments(options?: {
    page?: number;
    limit?: number;
    keyword?: string;
  }): Promise<{
    data: DifyDocument[];
    has_more: boolean;
    limit: number;
    total: number;
    page: number;
  }> {
    const params = new URLSearchParams();
    if (options?.page) params.set('page', options.page.toString());
    if (options?.limit) params.set('limit', options.limit.toString());
    if (options?.keyword) params.set('keyword', options.keyword);

    const query = params.toString();
    return this.request('GET', `/datasets/${this.config.datasetId}/documents${query ? `?${query}` : ''}`);
  }

  /**
   * Get document detail
   * GET /datasets/{dataset_id}/documents/{document_id}
   */
  async getDocument(documentId: string): Promise<DifyDocument> {
    return this.request('GET', `/datasets/${this.config.datasetId}/documents/${documentId}`);
  }

  // ==================== HIT TESTING (SEARCH) ====================

  /**
   * Hit testing / Retrieve
   * POST /datasets/{dataset_id}/retrieve
   */
  async search(query: string, options?: {
    topK?: number;
    scoreThreshold?: number;
    retrievalModel?: {
      search_method: 'keyword_search' | 'semantic_search' | 'full_text_search' | 'hybrid_search';
      reranking_enable?: boolean;
      reranking_model?: {
        reranking_provider_name: string;
        reranking_model_name: string;
      };
      top_k?: number;
      score_threshold_enabled?: boolean;
      score_threshold?: number;
    };
  }): Promise<DifyHitTestingResult> {
    return this.request('POST', `/datasets/${this.config.datasetId}/retrieve`, {
      query,
      retrieval_model: options?.retrievalModel || {
        search_method: 'semantic_search',
        top_k: options?.topK || 5,
        score_threshold_enabled: options?.scoreThreshold !== undefined,
        score_threshold: options?.scoreThreshold || 0.5,
      },
    });
  }

  // ==================== SEGMENTS ====================

  /**
   * List segments (chunks) of a document
   * GET /datasets/{dataset_id}/documents/{document_id}/segments
   */
  async listSegments(documentId: string, options?: {
    keyword?: string;
    status?: 'completed' | 'pending' | 'paused' | 'error';
  }): Promise<{
    data: Array<{
      id: string;
      content: string;
      position: number;
      word_count: number;
      tokens: number;
      keywords: string[];
      status: string;
    }>;
    has_more: boolean;
  }> {
    const params = new URLSearchParams();
    if (options?.keyword) params.set('keyword', options.keyword);
    if (options?.status) params.set('status', options.status);

    const query = params.toString();
    return this.request('GET', `/datasets/${this.config.datasetId}/documents/${documentId}/segments${query ? `?${query}` : ''}`);
  }

  /**
   * Add segment to document
   * POST /datasets/{dataset_id}/documents/{document_id}/segments
   */
  async addSegment(documentId: string, content: string, options?: {
    answer?: string;
    keywords?: string[];
  }): Promise<{
    data: { id: string; content: string };
  }> {
    return this.request('POST', `/datasets/${this.config.datasetId}/documents/${documentId}/segments`, {
      segments: [{
        content,
        answer: options?.answer,
        keywords: options?.keywords,
      }],
    });
  }

  // ==================== DATASET INFO ====================

  /**
   * Get dataset info
   * GET /datasets/{dataset_id}
   */
  async getDataset(): Promise<{
    id: string;
    name: string;
    description: string;
    provider: string;
    permission: string;
    data_source_type: string;
    indexing_technique: string;
    app_count: number;
    document_count: number;
    word_count: number;
    created_by: string;
    created_at: number;
    updated_by: string;
    updated_at: number;
  }> {
    return this.request('GET', `/datasets/${this.config.datasetId}`);
  }
}
