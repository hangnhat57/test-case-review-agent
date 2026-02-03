// src/llm/client.ts

import Anthropic from '@anthropic-ai/sdk';

export interface LLMConfig {
  provider: 'anthropic' | 'openai';
  model: string;
  temperature: number;
  maxTokens: number;
  apiKey?: string;
}

export class LLMClient {
  private config: LLMConfig;
  private anthropic?: Anthropic;

  constructor(config: LLMConfig) {
    this.config = config;

    if (config.provider === 'anthropic') {
      this.anthropic = new Anthropic({
        apiKey: config.apiKey || process.env.ANTHROPIC_API_KEY,
      });
    }
  }

  async chat(prompt: string, systemPrompt?: string): Promise<string> {
    if (this.config.provider === 'anthropic') {
      return this.chatAnthropic(prompt, systemPrompt);
    }
    
    throw new Error(`Unsupported provider: ${this.config.provider}`);
  }

  private async chatAnthropic(prompt: string, systemPrompt?: string): Promise<string> {
    if (!this.anthropic) {
      throw new Error('Anthropic client not initialized');
    }

    const response = await this.anthropic.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
    });

    const textBlock = response.content.find(block => block.type === 'text');
    return textBlock?.type === 'text' ? textBlock.text : '';
  }
}
