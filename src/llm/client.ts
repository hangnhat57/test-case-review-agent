// src/llm/client.ts
// Multi-provider LLM client: Anthropic Claude + OpenAI

import Anthropic from '@anthropic-ai/sdk';

export type LLMProvider = 'anthropic' | 'openai';

export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  temperature: number;
  maxTokens: number;
  apiKey?: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export class LLMClient {
  private config: LLMConfig;
  private anthropicClient?: Anthropic;

  constructor(config: LLMConfig) {
    this.config = config;

    if (config.provider === 'anthropic') {
      const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY is required for Anthropic provider');
      }
      this.anthropicClient = new Anthropic({ apiKey });
    } else if (config.provider === 'openai') {
      const apiKey = config.apiKey || process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error('OPENAI_API_KEY is required for OpenAI provider');
      }
    }
  }

  async complete(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
    if (this.config.provider === 'anthropic') {
      return this.completeAnthropic(prompt, systemPrompt);
    } else {
      return this.completeOpenAI(prompt, systemPrompt);
    }
  }

  private async completeAnthropic(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
    if (!this.anthropicClient) {
      throw new Error('Anthropic client not initialized');
    }

    const response = await this.anthropicClient.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
      system: systemPrompt || 'You are a helpful assistant specialized in software testing and QA.',
      messages: [
        { role: 'user', content: prompt }
      ],
    });

    const textContent = response.content.find(c => c.type === 'text');
    
    return {
      content: textContent?.type === 'text' ? textContent.text : '',
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }

  private async completeOpenAI(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
    const apiKey = this.config.apiKey || process.env.OPENAI_API_KEY;
    const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

    const messages = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    } else {
      messages.push({ 
        role: 'system', 
        content: 'You are a helpful assistant specialized in software testing and QA.' 
      });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    
    return {
      content: data.choices[0]?.message?.content || '',
      usage: data.usage ? {
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens,
      } : undefined,
    };
  }

  // ==================== SPECIALIZED METHODS ====================

  /**
   * Extract test scenarios from function code
   */
  async extractScenarios(functionCode: string, functionName: string): Promise<Array<{
    type: 'happy' | 'negative' | 'boundary' | 'error';
    description: string;
  }>> {
    const prompt = `Analyze this function and list all test scenarios that should be tested.

Function: ${functionName}
\`\`\`
${functionCode}
\`\`\`

Return a JSON array of scenarios:
[
  { "type": "happy", "description": "..." },
  { "type": "negative", "description": "..." },
  { "type": "boundary", "description": "..." },
  { "type": "error", "description": "..." }
]

Types:
- happy: Normal successful flow
- negative: Invalid inputs, failures
- boundary: Edge cases, limits
- error: Error handling, exceptions

Return ONLY the JSON array, no other text.`;

    const response = await this.complete(prompt);
    
    try {
      // Extract JSON from response
      const jsonMatch = response.content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return [];
    } catch {
      console.warn('Failed to parse LLM response as JSON');
      return [];
    }
  }

  /**
   * Review a test case against knowledge
   */
  async reviewTestCase(
    testCase: { title: string; steps: string[]; expectedResult: string },
    knowledge: { scenarios: string[]; businessRules: string[] }
  ): Promise<{
    score: number;
    coveredScenarios: string[];
    missingScenarios: string[];
    issues: string[];
    suggestions: string[];
  }> {
    const prompt = `Review this test case against the source code knowledge.

TEST CASE:
Title: ${testCase.title}
Steps:
${testCase.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}
Expected: ${testCase.expectedResult}

SOURCE CODE KNOWLEDGE:
Known Scenarios:
${knowledge.scenarios.map(s => `- ${s}`).join('\n')}

Business Rules:
${knowledge.businessRules.map(r => `- ${r}`).join('\n')}

Evaluate:
1. Which scenarios does this test case cover?
2. Which scenarios are still missing?
3. Are there any issues with the test case?
4. Suggestions to improve?

Return JSON:
{
  "score": 0-100,
  "coveredScenarios": ["..."],
  "missingScenarios": ["..."],
  "issues": ["..."],
  "suggestions": ["..."]
}

Return ONLY the JSON, no other text.`;

    const response = await this.complete(prompt);
    
    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return {
        score: 0,
        coveredScenarios: [],
        missingScenarios: [],
        issues: ['Failed to analyze'],
        suggestions: [],
      };
    } catch {
      return {
        score: 0,
        coveredScenarios: [],
        missingScenarios: [],
        issues: ['Failed to parse response'],
        suggestions: [],
      };
    }
  }

  /**
   * Suggest new test cases based on gaps
   */
  async suggestTestCases(gaps: string[], context: string): Promise<Array<{
    title: string;
    preconditions: string[];
    steps: string[];
    expectedResult: string;
  }>> {
    const prompt = `Generate test cases to cover these missing scenarios.

MISSING SCENARIOS:
${gaps.map(g => `- ${g}`).join('\n')}

CONTEXT:
${context}

Generate test cases in this format:
[
  {
    "title": "TC-XXX: ...",
    "preconditions": ["..."],
    "steps": ["...", "..."],
    "expectedResult": "..."
  }
]

Return ONLY the JSON array.`;

    const response = await this.complete(prompt);
    
    try {
      const jsonMatch = response.content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return [];
    } catch {
      return [];
    }
  }

  /**
   * Get provider info
   */
  getProviderInfo(): { provider: LLMProvider; model: string } {
    return {
      provider: this.config.provider,
      model: this.config.model,
    };
  }
}

// Available models for each provider
export const AVAILABLE_MODELS = {
  anthropic: [
    'claude-sonnet-4-20250514',
    'claude-opus-4-20250514',
    'claude-3-5-sonnet-20241022',
    'claude-3-opus-20240229',
    'claude-3-haiku-20240307',
  ],
  openai: [
    'gpt-4-turbo',
    'gpt-4o',
    'gpt-4o-mini',
    'gpt-4',
    'gpt-3.5-turbo',
    'code-davinci-002',  // Codex
    'o1-preview',
    'o1-mini',
  ],
};
