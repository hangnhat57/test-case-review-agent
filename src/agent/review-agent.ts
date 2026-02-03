// src/agent/review-agent.ts
// Main agent: compare test case documents vs source code

import { TestCaseParser } from '../parsers/testcase-parser.js';
import { CodeParser } from '../parsers/code-parser.js';
import { MemoryManager } from '../memory/memory-manager.js';
import { LLMClient } from '../llm/client.js';
import {
  TestSuiteDocument,
  CodePath,
  CoverageReport,
  CoverageMapping,
  FullReviewReport,
  ReviewResult,
  MissingScenario,
  SuggestedTestCase,
  AgentConfig,
  ProjectKnowledge,
  LearnedScenario,
} from '../types/index.js';

const SYSTEM_PROMPT = `You are an expert QA Test Case Reviewer. Your job is to analyze test case documents written by QA engineers and compare them against source code to identify:

1. **Coverage gaps** - Which code scenarios are NOT covered by test cases?
2. **Missing test cases** - What test cases should be added?
3. **Quality issues** - Ambiguous steps, unclear expected results, missing preconditions
4. **Completeness** - Are negative tests, boundary tests, edge cases included?

## Test Case Quality Criteria:
- Clear, unambiguous steps
- Specific expected results (not vague like "works correctly")
- Proper preconditions stated
- Covers: happy path, error cases, boundary values, edge cases
- Each test case tests ONE scenario

## Scoring:
- 90-100: Excellent coverage, well-written test cases
- 70-89: Good coverage, minor gaps
- 50-69: Adequate but notable gaps
- 30-49: Poor coverage, needs significant improvement
- 0-29: Critical gaps, major rewrite needed

Always output valid JSON matching the expected schema.`;

export class TestCaseReviewAgent {
  private testCaseParser: TestCaseParser;
  private codeParser: CodeParser;
  private memory: MemoryManager;
  private llm: LLMClient;
  private config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
    this.testCaseParser = new TestCaseParser();
    this.codeParser = new CodeParser();
    this.memory = new MemoryManager(config.memory.storagePath);
    this.llm = new LLMClient({
      provider: config.llm.provider,
      model: config.llm.model,
      temperature: config.llm.temperature,
      maxTokens: config.llm.maxTokens,
    });
  }

  async initialize(): Promise<void> {
    await this.memory.initialize();
  }

  async review(
    testCaseFile: string,
    sourceFiles: string[],
  ): Promise<FullReviewReport> {
    // 1. Parse test case document
    const testSuite = this.testCaseParser.parseFile(testCaseFile);
    
    // 2. Parse source code files
    const allCodePaths: CodePath[] = [];
    for (const srcFile of sourceFiles) {
      const paths = this.codeParser.parseFile(srcFile);
      allCodePaths.push(...paths);
    }

    // 3. Extract all scenarios from code
    const allScenarios = allCodePaths.flatMap(cp => cp.scenarios);

    // 4. Initial coverage mapping (heuristic)
    const initialCoverage = this.mapCoverage(testSuite, allScenarios);

    // 5. Use LLM for deep analysis
    const llmResult = await this.llmAnalysis(testSuite, allCodePaths, initialCoverage);

    // 6. Build final report
    const report = this.buildReport(
      testCaseFile,
      sourceFiles,
      testSuite,
      initialCoverage,
      llmResult,
    );

    // 7. Learn from review
    await this.learnFromReview(report);

    return report;
  }

  private mapCoverage(
    testSuite: TestSuiteDocument,
    scenarios: { id: string; description: string; type: string }[],
  ): CoverageMapping[] {
    const mappings: CoverageMapping[] = [];

    for (const scenario of scenarios) {
      const coveredBy = testSuite.testCases.filter(tc => {
        const tcText = `${tc.title} ${tc.steps.map(s => s.action).join(' ')} ${tc.expectedResults.join(' ')}`.toLowerCase();
        const scenarioText = scenario.description.toLowerCase();
        
        // Simple keyword matching
        const keywords = scenarioText.split(/\s+/).filter(w => w.length > 3);
        const matches = keywords.filter(kw => tcText.includes(kw));
        
        return matches.length >= Math.min(2, keywords.length * 0.5);
      });

      mappings.push({
        scenario: scenario as any,
        coveredBy,
        status: coveredBy.length > 0 ? 'covered' : 'missing',
        confidence: coveredBy.length > 0 ? 0.7 : 0,
      });
    }

    return mappings;
  }

  private async llmAnalysis(
    testSuite: TestSuiteDocument,
    codePaths: CodePath[],
    initialCoverage: CoverageMapping[],
  ): Promise<LLMAnalysisResult> {
    const prompt = this.buildPrompt(testSuite, codePaths, initialCoverage);
    
    const response = await this.llm.chat(prompt, SYSTEM_PROMPT);
    
    try {
      let json = response;
      if (response.includes('```json')) {
        json = response.split('```json')[1].split('```')[0];
      } else if (response.includes('```')) {
        json = response.split('```')[1].split('```')[0];
      }
      return JSON.parse(json.trim());
    } catch {
      return {
        overallScore: 50,
        summary: 'Unable to complete full analysis',
        testCaseReviews: [],
        missingScenarios: [],
        suggestedTestCases: [],
        recommendations: ['Please retry the analysis'],
      };
    }
  }

  private buildPrompt(
    testSuite: TestSuiteDocument,
    codePaths: CodePath[],
    coverage: CoverageMapping[],
  ): string {
    // Format test cases
    let testCasesText = '## Test Case Documents\n\n';
    for (const tc of testSuite.testCases) {
      testCasesText += `### ${tc.id}: ${tc.title}\n`;
      testCasesText += `**Type:** ${tc.type} | **Priority:** ${tc.priority}\n\n`;
      
      if (tc.preconditions.length > 0) {
        testCasesText += `**Preconditions:**\n${tc.preconditions.map(p => `- ${p}`).join('\n')}\n\n`;
      }
      
      testCasesText += `**Steps:**\n`;
      for (const step of tc.steps) {
        testCasesText += `${step.number}. ${step.action}\n`;
        if (step.expectedResult) testCasesText += `   → ${step.expectedResult}\n`;
      }
      
      testCasesText += `\n**Expected Results:**\n${tc.expectedResults.map(r => `- ${r}`).join('\n')}\n\n---\n\n`;
    }

    // Format code scenarios
    let codeText = '## Source Code Scenarios\n\n';
    for (const path of codePaths) {
      codeText += `### Function: ${path.function} (complexity: ${path.complexity})\n`;
      codeText += `File: ${path.filePath}\n\n`;
      
      codeText += `**Scenarios to test:**\n`;
      for (const s of path.scenarios) {
        codeText += `- [${s.type}] ${s.description} (${s.codeReference})\n`;
        codeText += `  Condition: ${s.condition}\n`;
        codeText += `  Expected: ${s.expectedOutcome}\n`;
      }
      
      if (path.errorHandling.length > 0) {
        codeText += `\n**Error handling:**\n`;
        for (const e of path.errorHandling) {
          codeText += `- ${e.errorType}: ${e.message || 'no message'} (line ${e.lineNumber})\n`;
        }
      }
      
      codeText += '\n---\n\n';
    }

    // Coverage summary
    const covered = coverage.filter(c => c.status === 'covered').length;
    const missing = coverage.filter(c => c.status === 'missing').length;
    
    let coverageText = `## Initial Coverage Analysis\n`;
    coverageText += `- Total scenarios: ${coverage.length}\n`;
    coverageText += `- Covered: ${covered}\n`;
    coverageText += `- Missing: ${missing}\n`;
    coverageText += `- Coverage: ${((covered / coverage.length) * 100).toFixed(1)}%\n\n`;
    
    coverageText += `**Missing scenarios:**\n`;
    for (const c of coverage.filter(c => c.status === 'missing')) {
      coverageText += `- ${c.scenario.description}\n`;
    }

    return `${testCasesText}\n${codeText}\n${coverageText}

Please analyze the test cases against the source code and provide:
1. Overall coverage score (0-100)
2. Review of each test case (issues, suggestions)
3. List of missing scenarios that need test cases
4. Suggested test cases to add
5. General recommendations

Output as JSON:
{
  "overallScore": <number>,
  "summary": "<string>",
  "testCaseReviews": [
    {
      "testCaseId": "<string>",
      "status": "pass|fail|warning|incomplete",
      "score": <number>,
      "coveredScenarios": ["<string>"],
      "issues": [{"type": "<string>", "description": "<string>", "severity": "error|warning|info"}],
      "suggestions": ["<string>"]
    }
  ],
  "missingScenarios": [
    {
      "description": "<string>",
      "type": "error|edge_case|boundary|validation",
      "priority": "critical|high|medium|low"
    }
  ],
  "suggestedTestCases": [
    {
      "title": "<string>",
      "preconditions": ["<string>"],
      "steps": ["<string>"],
      "expectedResult": "<string>"
    }
  ],
  "recommendations": ["<string>"]
}`;
  }

  private buildReport(
    testCaseFile: string,
    sourceFiles: string[],
    testSuite: TestSuiteDocument,
    coverage: CoverageMapping[],
    llmResult: LLMAnalysisResult,
  ): FullReviewReport {
    const covered = coverage.filter(c => c.status === 'covered').length;
    const partial = coverage.filter(c => c.status === 'partial').length;
    const missing = coverage.filter(c => c.status === 'missing').length;

    return {
      testSuiteFile: testCaseFile,
      sourceFiles,
      reviewDate: new Date(),
      overallScore: llmResult.overallScore,
      coverageReport: {
        totalScenarios: coverage.length,
        coveredScenarios: covered,
        partialScenarios: partial,
        missingScenarios: missing,
        coveragePercent: (covered / coverage.length) * 100,
        mappings: coverage,
      },
      testCaseReviews: llmResult.testCaseReviews.map(r => ({
        testCaseId: r.testCaseId,
        testCaseTitle: testSuite.testCases.find(tc => tc.id === r.testCaseId)?.title || r.testCaseId,
        status: r.status as any,
        score: r.score,
        coveredScenarios: r.coveredScenarios,
        missingScenarios: [],
        issues: r.issues,
        suggestions: r.suggestions,
      })),
      summary: llmResult.summary,
      suggestedTestCases: llmResult.suggestedTestCases,
      recommendations: llmResult.recommendations,
      patternsFound: [],
      gapsFound: llmResult.missingScenarios.map(s => s.description),
    };
  }

  private async learnFromReview(report: FullReviewReport): Promise<void> {
    // Store common gaps for future reference
    for (const gap of report.gapsFound) {
      await this.memory.storeGap(gap, report.testSuiteFile);
    }

    // Store the review itself
    await this.memory.storeReview({
      file: report.testSuiteFile,
      score: report.overallScore,
      coverage: report.coverageReport.coveragePercent,
      date: report.reviewDate.toISOString(),
    });
  }

  // ==================== REVIEW WITH PROJECT KNOWLEDGE ====================

  async reviewWithKnowledge(
    testCaseFile: string,
    knowledge: ProjectKnowledge,
  ): Promise<FullReviewReport> {
    // 1. Parse test case document
    const testSuite = this.testCaseParser.parseFile(testCaseFile);

    // 2. Convert project knowledge to scenarios
    const allScenarios: LearnedScenario[] = knowledge.functions.flatMap(f => f.scenarios);

    // 3. Map coverage
    const coverage = this.mapKnowledgeCoverage(testSuite, allScenarios);

    // 4. LLM analysis with knowledge context
    const llmResult = await this.llmAnalysisWithKnowledge(testSuite, knowledge, coverage);

    // 5. Build report
    const covered = coverage.filter(c => c.status === 'covered').length;
    const partial = coverage.filter(c => c.status === 'partial').length;
    const missing = coverage.filter(c => c.status === 'missing').length;
    const total = coverage.length || 1;

    const report: FullReviewReport = {
      testSuiteFile: testCaseFile,
      sourceFiles: [...new Set(knowledge.functions.map(f => f.filePath))],
      reviewDate: new Date(),
      overallScore: llmResult.overallScore,
      coverageReport: {
        totalScenarios: total,
        coveredScenarios: covered,
        partialScenarios: partial,
        missingScenarios: missing,
        coveragePercent: (covered / total) * 100,
        mappings: coverage as any,
      },
      testCaseReviews: llmResult.testCaseReviews.map(r => ({
        testCaseId: r.testCaseId,
        testCaseTitle: testSuite.testCases.find(tc => tc.id === r.testCaseId)?.title || r.testCaseId,
        status: r.status as any,
        score: r.score,
        coveredScenarios: r.coveredScenarios,
        missingScenarios: [],
        issues: r.issues,
        suggestions: r.suggestions,
      })),
      summary: llmResult.summary,
      suggestedTestCases: llmResult.suggestedTestCases,
      recommendations: llmResult.recommendations,
      patternsFound: [],
      gapsFound: llmResult.missingScenarios.map(s => s.description),
    };

    await this.learnFromReview(report);
    return report;
  }

  private mapKnowledgeCoverage(
    testSuite: TestSuiteDocument,
    scenarios: LearnedScenario[],
  ): Array<{ scenario: LearnedScenario; coveredBy: any[]; status: string; confidence: number }> {
    const mappings: Array<{ scenario: LearnedScenario; coveredBy: any[]; status: string; confidence: number }> = [];

    for (const scenario of scenarios) {
      const coveredBy = testSuite.testCases.filter(tc => {
        const tcText = `${tc.title} ${tc.steps.map(s => s.action).join(' ')} ${tc.expectedResults.join(' ')}`.toLowerCase();
        const scenarioText = scenario.description.toLowerCase();
        
        const keywords = scenarioText.split(/\s+/).filter(w => w.length > 3);
        const matches = keywords.filter(kw => tcText.includes(kw));
        
        return matches.length >= Math.min(2, keywords.length * 0.5);
      });

      mappings.push({
        scenario,
        coveredBy,
        status: coveredBy.length > 0 ? 'covered' : 'missing',
        confidence: coveredBy.length > 0 ? 0.7 : 0,
      });
    }

    return mappings;
  }

  private async llmAnalysisWithKnowledge(
    testSuite: TestSuiteDocument,
    knowledge: ProjectKnowledge,
    coverage: Array<{ scenario: LearnedScenario; status: string }>,
  ): Promise<LLMAnalysisResult> {
    // Format test cases
    let testCasesText = '## Test Case Documents\n\n';
    for (const tc of testSuite.testCases) {
      testCasesText += `### ${tc.id}: ${tc.title}\n`;
      testCasesText += `**Type:** ${tc.type} | **Priority:** ${tc.priority}\n\n`;
      if (tc.preconditions.length > 0) {
        testCasesText += `**Preconditions:**\n${tc.preconditions.map(p => `- ${p}`).join('\n')}\n\n`;
      }
      testCasesText += `**Steps:**\n`;
      for (const step of tc.steps) {
        testCasesText += `${step.number}. ${step.action}\n`;
      }
      testCasesText += `\n**Expected:**\n${tc.expectedResults.map(r => `- ${r}`).join('\n')}\n\n---\n\n`;
    }

    // Format knowledge
    let knowledgeText = '## Project Knowledge (from source code)\n\n';
    
    // API Endpoints
    if (knowledge.apiEndpoints.length > 0) {
      knowledgeText += '### API Endpoints\n';
      for (const ep of knowledge.apiEndpoints.slice(0, 20)) {
        knowledgeText += `- ${ep.method} ${ep.path} (${ep.filePath})\n`;
      }
      knowledgeText += '\n';
    }

    // Functions & Scenarios
    knowledgeText += '### Functions & Scenarios\n';
    for (const func of knowledge.functions.slice(0, 30)) {
      knowledgeText += `\n**${func.name}** (${func.filePath}, complexity: ${func.complexity})\n`;
      for (const s of func.scenarios.slice(0, 5)) {
        knowledgeText += `  - [${s.type}] ${s.description}\n`;
      }
    }

    // Error Types
    if (knowledge.errorTypes.length > 0) {
      knowledgeText += '\n### Error Types to Test\n';
      for (const err of knowledge.errorTypes) {
        knowledgeText += `- ${err}\n`;
      }
    }

    // Business Rules
    if (knowledge.businessRules.length > 0) {
      knowledgeText += '\n### Business Rules\n';
      for (const rule of knowledge.businessRules) {
        knowledgeText += `- ${rule}\n`;
      }
    }

    // Coverage summary
    const covered = coverage.filter(c => c.status === 'covered').length;
    const missing = coverage.filter(c => c.status === 'missing').length;
    const total = coverage.length || 1;
    
    let coverageText = `\n## Coverage Analysis\n`;
    coverageText += `- Total scenarios: ${total}\n`;
    coverageText += `- Covered: ${covered} (${((covered/total)*100).toFixed(1)}%)\n`;
    coverageText += `- Missing: ${missing}\n\n`;
    
    coverageText += `**Missing scenarios:**\n`;
    for (const c of coverage.filter(c => c.status === 'missing').slice(0, 20)) {
      coverageText += `- [${c.scenario.type}] ${c.scenario.description}\n`;
    }

    const prompt = `${testCasesText}\n${knowledgeText}\n${coverageText}

Please analyze the test cases against the project knowledge and provide:
1. Overall coverage score (0-100)
2. Review of each test case
3. Missing scenarios that need test cases
4. Suggested test cases to add
5. Recommendations

Output as JSON with this structure:
{
  "overallScore": <number>,
  "summary": "<string>",
  "testCaseReviews": [{"testCaseId": "<string>", "status": "pass|fail|warning", "score": <number>, "coveredScenarios": [], "issues": [], "suggestions": []}],
  "missingScenarios": [{"description": "<string>", "type": "<string>", "priority": "critical|high|medium|low"}],
  "suggestedTestCases": [{"title": "<string>", "preconditions": [], "steps": [], "expectedResult": "<string>"}],
  "recommendations": ["<string>"]
}`;

    const response = await this.llm.chat(prompt, SYSTEM_PROMPT);
    
    try {
      let json = response;
      if (response.includes('```json')) {
        json = response.split('```json')[1].split('```')[0];
      } else if (response.includes('```')) {
        json = response.split('```')[1].split('```')[0];
      }
      return JSON.parse(json.trim());
    } catch {
      return {
        overallScore: Math.round((covered / total) * 100),
        summary: `Coverage: ${covered}/${total} scenarios covered`,
        testCaseReviews: [],
        missingScenarios: coverage.filter(c => c.status === 'missing').map(c => ({
          description: c.scenario.description,
          type: c.scenario.type,
          priority: 'medium',
        })),
        suggestedTestCases: [],
        recommendations: ['Run LLM analysis for detailed review'],
      };
    }
  }
}

interface LLMAnalysisResult {
  overallScore: number;
  summary: string;
  testCaseReviews: Array<{
    testCaseId: string;
    status: string;
    score: number;
    coveredScenarios: string[];
    issues: Array<{ type: string; description: string; severity: string }>;
    suggestions: string[];
  }>;
  missingScenarios: Array<{
    description: string;
    type: string;
    priority: string;
  }>;
  suggestedTestCases: SuggestedTestCase[];
  recommendations: string[];
}
