// src/config.ts
// Configuration with environment variables

import * as fs from 'fs';
import * as path from 'path';
import { AgentConfig } from './types/index.js';
import { MemoryConfig } from './memory/types.js';

export interface FullConfig {
  agent: AgentConfig;
  memory: MemoryConfig;
}

export function loadConfig(configPath?: string): FullConfig {
  // Try to load from file
  const configFile = configPath || './config.json';
  let fileConfig: Partial<FullConfig> = {};
  
  if (fs.existsSync(configFile)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
    } catch {
      // Ignore parse errors
    }
  }

  // Build config with env vars taking precedence
  const config: FullConfig = {
    agent: {
      llm: {
        provider: (process.env.LLM_PROVIDER as 'anthropic' | 'openai') || fileConfig.agent?.llm?.provider || 'anthropic',
        model: process.env.LLM_MODEL || fileConfig.agent?.llm?.model || 'claude-sonnet-4-20250514',
        temperature: parseFloat(process.env.LLM_TEMPERATURE || '') || fileConfig.agent?.llm?.temperature || 0.3,
        maxTokens: parseInt(process.env.LLM_MAX_TOKENS || '') || fileConfig.agent?.llm?.maxTokens || 4096,
      },
      memory: {
        storagePath: process.env.MEMORY_PATH || fileConfig.agent?.memory?.storagePath || './memory',
        useVectorSearch: process.env.USE_VECTOR_SEARCH === 'true' || fileConfig.agent?.memory?.useVectorSearch || false,
      },
      review: {
        minCoveragePercent: parseInt(process.env.MIN_COVERAGE || '') || fileConfig.agent?.review?.minCoveragePercent || 80,
        requireNegativeTests: process.env.REQUIRE_NEGATIVE_TESTS !== 'false',
        requireBoundaryTests: process.env.REQUIRE_BOUNDARY_TESTS !== 'false',
        checkAmbiguousSteps: process.env.CHECK_AMBIGUOUS_STEPS !== 'false',
      },
    },
    memory: {
      local: {
        enabled: true,
        storagePath: process.env.MEMORY_PATH || fileConfig.memory?.local?.storagePath || './memory',
      },
      remote: process.env.DIFY_API_KEY ? {
        enabled: process.env.DIFY_ENABLED !== 'false',
        provider: 'dify',
        baseUrl: process.env.DIFY_BASE_URL || fileConfig.memory?.remote?.baseUrl || 'https://api.dify.ai/v1',
        apiKey: process.env.DIFY_API_KEY || fileConfig.memory?.remote?.apiKey || '',
        datasetId: process.env.DIFY_DATASET_ID || fileConfig.memory?.remote?.datasetId || '',
      } : undefined,
    },
  };

  return config;
}

export function saveConfig(config: FullConfig, configPath: string = './config.json'): void {
  // Don't save sensitive data
  const safeConfig = {
    ...config,
    memory: {
      ...config.memory,
      remote: config.memory.remote ? {
        ...config.memory.remote,
        apiKey: '***',
      } : undefined,
    },
  };
  
  fs.writeFileSync(configPath, JSON.stringify(safeConfig, null, 2));
}

export function createSampleConfig(): string {
  return `{
  "agent": {
    "llm": {
      "provider": "anthropic",
      "model": "claude-sonnet-4-20250514",
      "temperature": 0.3,
      "maxTokens": 4096
    },
    "memory": {
      "storagePath": "./memory",
      "useVectorSearch": false
    },
    "review": {
      "minCoveragePercent": 80,
      "requireNegativeTests": true,
      "requireBoundaryTests": true,
      "checkAmbiguousSteps": true
    }
  },
  "memory": {
    "local": {
      "enabled": true,
      "storagePath": "./memory"
    },
    "remote": {
      "enabled": true,
      "provider": "dify",
      "baseUrl": "https://api.dify.ai/v1",
      "apiKey": "YOUR_DIFY_API_KEY",
      "datasetId": "YOUR_DATASET_ID"
    }
  }
}`;
}
