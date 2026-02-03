// src/types/index.ts

// ==================== PROJECT ====================

export interface Project {
  id: string;
  name: string;
  description?: string;
  repos: ProjectRepo[];
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectRepo {
  url: string;
  branch: string;
  paths: string[];  // specific paths to learn, e.g., ['src/', 'lib/']
  exclude: string[];  // paths to exclude
  lastSynced?: Date;
}

export interface ProjectKnowledge {
  projectId: string;
  functions: LearnedFunction[];
  classes: LearnedClass[];
  businessRules: string[];
  errorTypes: string[];
  validations: string[];
  apiEndpoints: ApiEndpoint[];
}

export interface LearnedFunction {
  name: string;
  filePath: string;
  repoUrl: string;
  signature: string;
  description?: string;
  parameters: string[];
  returnType?: string;
  scenarios: LearnedScenario[];
  complexity: number;
  tags: string[];
}

export interface LearnedClass {
  name: string;
  filePath: string;
  repoUrl: string;
  methods: string[];
  attributes: string[];
  description?: string;
}

export interface LearnedScenario {
  id: string;
  description: string;
  type: 'happy_path' | 'error' | 'edge_case' | 'boundary' | 'validation';
  condition: string;
  expectedOutcome: string;
  codeReference: string;
}

export interface ApiEndpoint {
  method: string;
  path: string;
  handler: string;
  filePath: string;
  parameters: string[];
  responses: string[];
}

// ==================== TEST CASE DOCUMENT ====================

export interface TestCaseDocument {
  id: string;
  title: string;
  description?: string;
  preconditions: string[];
  steps: TestStep[];
  expectedResults: string[];
  tags: string[];
  priority: 'critical' | 'high' | 'medium' | 'low';
  type: 'positive' | 'negative' | 'boundary' | 'edge';
  filePath: string;
  rawContent: string;
}

export interface TestStep {
  number: number;
  action: string;
  data?: string;
  expectedResult?: string;
}

export interface TestSuiteDocument {
  name: string;
  filePath: string;
  testCases: TestCaseDocument[];
  metadata?: Record<string, string>;
}

// ==================== CODE ANALYSIS ====================

export interface CodeScenario {
  id: string;
  description: string;
  type: 'happy_path' | 'error' | 'edge_case' | 'boundary' | 'validation';
  condition: string;
  codeReference: string;
  relatedBranch?: string;
  inputs?: string[];
  expectedOutcome: string;
}

export interface CodePath {
  function: string;
  filePath: string;
  scenarios: CodeScenario[];
  branches: Branch[];
  errorHandling: ErrorHandler[];
  validations: Validation[];
  complexity: number;
}

export interface Branch {
  condition: string;
  lineNumber: number;
  type: 'if' | 'else' | 'elif' | 'switch' | 'ternary';
  nestedLevel: number;
}

export interface ErrorHandler {
  errorType: string;
  lineNumber: number;
  message?: string;
}

export interface Validation {
  field: string;
  rule: string;
  lineNumber: number;
}

// ==================== COVERAGE ====================

export interface CoverageMapping {
  scenario: CodeScenario;
  coveredBy: TestCaseDocument[];
  status: 'covered' | 'partial' | 'missing';
  confidence: number;
}

export interface CoverageReport {
  totalScenarios: number;
  coveredScenarios: number;
  partialScenarios: number;
  missingScenarios: number;
  coveragePercent: number;
  mappings: CoverageMapping[];
}

// ==================== REVIEW RESULT ====================

export interface ReviewResult {
  testCaseId: string;
  testCaseTitle: string;
  status: 'pass' | 'fail' | 'warning' | 'incomplete';
  score: number;
  coveredScenarios: string[];
  missingScenarios: MissingScenario[];
  issues: ReviewIssue[];
  suggestions: string[];
}

export interface MissingScenario {
  description: string;
  type: CodeScenario['type'];
  priority: 'critical' | 'high' | 'medium' | 'low';
  suggestedTestCase?: SuggestedTestCase;
}

export interface ReviewIssue {
  type: 'ambiguous_step' | 'missing_precondition' | 'unclear_expected' | 'no_negative_test' | 'no_boundary_test';
  description: string;
  location?: string;
  severity: 'error' | 'warning' | 'info';
}

export interface SuggestedTestCase {
  title: string;
  preconditions: string[];
  steps: string[];
  expectedResult: string;
}

// ==================== FULL REPORT ====================

export interface FullReviewReport {
  projectId?: string;
  testSuiteFile: string;
  sourceFiles: string[];
  reviewDate: Date;
  overallScore: number;
  coverageReport: CoverageReport;
  testCaseReviews: ReviewResult[];
  summary: string;
  suggestedTestCases: SuggestedTestCase[];
  recommendations: string[];
  patternsFound: string[];
  gapsFound: string[];
}

// ==================== MEMORY ====================

export interface MemoryEntry {
  id: string;
  type: 'business_rule' | 'common_gap' | 'test_pattern' | 'review';
  content: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  accessCount: number;
}

// ==================== CONFIG ====================

export interface AgentConfig {
  llm: {
    provider: 'anthropic' | 'openai';
    model: string;
    temperature: number;
    maxTokens: number;
  };
  memory: {
    storagePath: string;
    useVectorSearch: boolean;
  };
  review: {
    minCoveragePercent: number;
    requireNegativeTests: boolean;
    requireBoundaryTests: boolean;
    checkAmbiguousSteps: boolean;
  };
}
