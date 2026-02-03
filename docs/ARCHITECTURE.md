# 🏗️ Architecture - Test Case Review Agent

> Kiến trúc hệ thống chi tiết

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        TEST CASE REVIEW AGENT                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                           CLI LAYER                                  │   │
│  │                          (src/cli.ts)                                │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │   │
│  │  │ project │ │  learn  │ │ review  │ │ memory  │ │ config  │       │   │
│  │  │ commands│ │ command │ │ command │ │ commands│ │ commands│       │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘       │   │
│  │       │           │           │           │           │             │   │
│  └───────┼───────────┼───────────┼───────────┼───────────┼─────────────┘   │
│          │           │           │           │           │                  │
│  ┌───────┼───────────┼───────────┼───────────┼───────────┼─────────────┐   │
│  │       ▼           ▼           ▼           ▼           ▼             │   │
│  │                        CORE LAYER                                    │   │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐   │   │
│  │  │   Project   │ │    Repo     │ │   Review    │ │   Memory    │   │   │
│  │  │   Manager   │ │   Learner   │ │   Agent     │ │   Manager   │   │   │
│  │  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬──────┘   │   │
│  │         │               │               │               │           │   │
│  └─────────┼───────────────┼───────────────┼───────────────┼───────────┘   │
│            │               │               │               │                │
│  ┌─────────┼───────────────┼───────────────┼───────────────┼───────────┐   │
│  │         ▼               ▼               ▼               ▼           │   │
│  │                      SERVICE LAYER                                   │   │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐   │   │
│  │  │    Code     │ │  Test Case  │ │     LLM     │ │    Dify     │   │   │
│  │  │   Parser    │ │   Parser    │ │   Client    │ │   Client    │   │   │
│  │  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘   │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                         STORAGE LAYER                                 │   │
│  │  ┌─────────────────────────┐     ┌─────────────────────────┐         │   │
│  │  │     Local Storage       │     │    Remote Storage       │         │   │
│  │  │  ┌───────────────────┐  │     │  ┌───────────────────┐  │         │   │
│  │  │  │ memory/           │  │     │  │   Dify RAG        │  │         │   │
│  │  │  │ ├── projects/     │  │     │  │   (Vector DB)     │  │         │   │
│  │  │  │ ├── gaps/         │  │     │  │                   │  │         │   │
│  │  │  │ └── reviews/      │  │     │  │   - Documents     │  │         │   │
│  │  │  └───────────────────┘  │     │  │   - Embeddings    │  │         │   │
│  │  └─────────────────────────┘     │  │   - Segments      │  │         │   │
│  │                                   │  └───────────────────┘  │         │   │
│  │                                   └─────────────────────────┘         │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                        EXTERNAL SERVICES                              │   │
│  │  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐             │   │
│  │  │   GitHub    │     │   Claude    │     │    Dify     │             │   │
│  │  │   (Repos)   │     │   (LLM)     │     │   (RAG)     │             │   │
│  │  └─────────────┘     └─────────────┘     └─────────────┘             │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Module Details

### 1. CLI Layer (`src/cli.ts`)

**Responsibility:** Parse commands, route to handlers, format output

```typescript
// Command structure
program
  .command('project <action>')
  .command('learn <project>')
  .command('review <file>')
  .command('memory <action>')
  .command('config <action>')
```

**Dependencies:**
- commander (CLI parsing)
- chalk (colors)
- ora (spinners)
- cli-table3 (tables)

---

### 2. Core Layer

#### 2.1 Project Manager (`src/project/project-manager.ts`)

**Responsibility:** CRUD operations for projects

```typescript
class ProjectManager {
  // Data
  private storagePath: string;
  private projectsFile: string;  // projects.json
  
  // Methods
  createProject(name: string, description?: string): Project
  getProject(nameOrId: string): Project | null
  listProjects(): Project[]
  addRepo(projectId: string, repoUrl: string): void
  deleteProject(projectId: string): void
}
```

**Data Model:**
```typescript
interface Project {
  id: string;           // UUID
  name: string;         // User-friendly name
  description?: string;
  repos: ProjectRepo[]; // GitHub repos
  tags: string[];       // For filtering
  createdAt: Date;
  updatedAt: Date;
}

interface ProjectRepo {
  url: string;          // GitHub URL
  branch: string;       // Default: main
  addedAt: Date;
}
```

---

#### 2.2 Repo Learner (`src/project/repo-learner.ts`)

**Responsibility:** Clone repos, analyze code, extract knowledge

```typescript
class RepoLearner {
  // Dependencies
  private config: AgentConfig;
  private projectManager: ProjectManager;
  private codeParser: CodeParser;
  private llmClient: LLMClient;
  
  // Methods
  async learnProject(projectId: string): Promise<ProjectKnowledge>
  async learnRepo(repoUrl: string, targetDir: string): Promise<RepoKnowledge>
  loadKnowledge(projectId: string): ProjectKnowledge | null
  
  // Internal
  private cloneRepo(url: string, dir: string): void
  private analyzeFile(filePath: string): FileAnalysis
  private extractScenarios(func: FunctionInfo): Scenario[]
}
```

**Output:**
```typescript
interface ProjectKnowledge {
  functions: LearnedFunction[];
  apiEndpoints: ApiEndpoint[];
  errorTypes: string[];
  businessRules: string[];
  learnedAt: Date;
}

interface LearnedFunction {
  name: string;
  filePath: string;
  complexity: number;
  scenarios: Scenario[];
}

interface Scenario {
  type: 'happy' | 'negative' | 'boundary' | 'error';
  description: string;
}
```

---

#### 2.3 Review Agent (`src/agent/review-agent.ts`)

**Responsibility:** Compare test cases vs knowledge, generate report

```typescript
class TestCaseReviewAgent {
  // Dependencies
  private config: AgentConfig;
  private llmClient: LLMClient;
  private memoryManager: MemoryManager;
  
  // Methods
  async reviewTestSuite(
    testSuite: TestSuite,
    projectId: string
  ): Promise<FullReviewReport>
  
  async reviewTestCase(
    testCase: TestCase,
    knowledge: ProjectKnowledge
  ): Promise<TestCaseReview>
  
  async suggestTestCases(projectId: string): Promise<SuggestedTestCase[]>
  
  // Internal
  private calculateCoverage(testCases: TestCase[], knowledge: ProjectKnowledge): CoverageReport
  private findGaps(testCases: TestCase[], knowledge: ProjectKnowledge): string[]
  private generateSuggestions(gaps: string[]): SuggestedTestCase[]
}
```

**Output:**
```typescript
interface FullReviewReport {
  testSuiteFile: string;
  projectId?: string;
  reviewDate: Date;
  overallScore: number;          // 0-100
  coverageReport: CoverageReport;
  testCaseReviews: TestCaseReview[];
  gapsFound: string[];
  suggestedTestCases: SuggestedTestCase[];
  recommendations: string[];
  summary: string;
}

interface CoverageReport {
  totalScenarios: number;
  coveredScenarios: number;
  missingScenarios: number;
  coveragePercent: number;
}
```

---

#### 2.4 Memory Manager (`src/memory/memory-manager.ts`)

**Responsibility:** Unified API for local + remote memory

```typescript
class MemoryManager {
  // Storage backends
  private local: LocalMemory;
  private remote?: DifyClient;
  
  // Configuration
  private config: MemoryConfig;
  
  // Methods
  async initialize(): Promise<void>
  
  // Store
  async storeProjectKnowledge(projectId: string, knowledge: any): Promise<void>
  async storeGap(projectId: string, gap: string, source: string): Promise<void>
  async storeReview(projectId: string, review: ReviewRecord): Promise<void>
  
  // Retrieve
  loadProjectKnowledge(projectId: string): any | null
  getGaps(projectId: string): string[]
  getReviews(projectId: string, limit?: number): ReviewRecord[]
  
  // Search
  async search(projectId: string, query: string, options?: SearchOptions): Promise<SearchResult>
  async searchScenarios(projectId: string, text: string): Promise<MemoryEntry[]>
  
  // Sync
  async syncAllToRemote(): Promise<void>
  async getRemoteInfo(): Promise<RemoteInfo>
}
```

---

### 3. Service Layer

#### 3.1 Code Parser (`src/parsers/code-parser.ts`)

**Responsibility:** Parse source code, extract functions/classes

```typescript
class CodeParser {
  // Supported languages
  private parsers: Map<string, LanguageParser>;
  
  // Methods
  parseFile(filePath: string): FileAnalysis
  parseFunction(code: string, lang: string): FunctionInfo
  
  // Language support
  parseTypeScript(code: string): FileAnalysis
  parseJavaScript(code: string): FileAnalysis
  parseJava(code: string): FileAnalysis
  parsePython(code: string): FileAnalysis
  parseGo(code: string): FileAnalysis
}

interface FileAnalysis {
  filePath: string;
  language: string;
  functions: FunctionInfo[];
  classes: ClassInfo[];
  imports: string[];
  exports: string[];
}

interface FunctionInfo {
  name: string;
  params: Parameter[];
  returnType?: string;
  complexity: number;
  loc: number;
  comments: string[];
}
```

---

#### 3.2 Test Case Parser (`src/parsers/testcase-parser.ts`)

**Responsibility:** Parse Markdown test cases

```typescript
class TestCaseParser {
  // Methods
  parseFile(filePath: string): TestSuite
  parseMarkdown(content: string): TestSuite
  
  // Internal
  private parseTestCase(section: string): TestCase
  private extractSteps(text: string): string[]
  private extractExpectedResult(text: string): string
}

interface TestSuite {
  title: string;
  description?: string;
  testCases: TestCase[];
  tags: string[];
}

interface TestCase {
  id: string;              // TC-001
  title: string;
  description?: string;
  preconditions: string[];
  steps: string[];
  expectedResult: string;
  priority?: 'high' | 'medium' | 'low';
  tags: string[];
}
```

**Supported Markdown Format:**
```markdown
# Test Suite: {title}

## TC-001: {title}
**Preconditions:**
- {condition 1}
- {condition 2}

**Steps:**
1. {step 1}
2. {step 2}

**Expected Result:**
{expected result}
```

---

#### 3.3 LLM Client (`src/llm/client.ts`)

**Responsibility:** Interface with Claude API

```typescript
class LLMClient {
  // Configuration
  private provider: 'anthropic' | 'openai';
  private model: string;
  private client: Anthropic;
  
  // Methods
  async complete(prompt: string): Promise<string>
  async analyze(code: string, task: string): Promise<any>
  
  // Specific tasks
  async extractScenarios(functionCode: string): Promise<Scenario[]>
  async reviewTestCase(testCase: TestCase, knowledge: any): Promise<TestCaseReview>
  async suggestTestCases(gaps: string[]): Promise<SuggestedTestCase[]>
}
```

---

#### 3.4 Dify Client (`src/memory/dify-client.ts`)

**Responsibility:** Interface with Dify RAG API

```typescript
class DifyClient {
  // Configuration
  private baseUrl: string;
  private apiKey: string;
  private datasetId: string;
  
  // Document operations
  async createDocument(name: string, text: string): Promise<DifyDocument>
  async updateDocument(docId: string, name: string, text: string): Promise<DifyDocument>
  async deleteDocument(docId: string): Promise<void>
  async listDocuments(options?: ListOptions): Promise<DocumentList>
  
  // Search (Hit Testing)
  async search(query: string, options?: SearchOptions): Promise<DifyHitTestingResult>
  
  // Segments
  async listSegments(docId: string): Promise<SegmentList>
  async addSegment(docId: string, content: string): Promise<Segment>
  
  // Dataset info
  async getDataset(): Promise<DatasetInfo>
}
```

---

### 4. Storage Layer

#### 4.1 Local Storage Structure

```
memory/
├── projects.json              # Project registry
│   [
│     { id, name, repos, tags, ... }
│   ]
│
├── projects/
│   └── {project-id}/
│       ├── knowledge.json     # Structured knowledge
│       │   {
│       │     functions: [...],
│       │     apiEndpoints: [...],
│       │     errorTypes: [...],
│       │     businessRules: [...]
│       │   }
│       │
│       ├── KNOWLEDGE.md       # Human-readable
│       │   # Project: payment
│       │   ## API Endpoints
│       │   ## Functions
│       │   ## Error Types
│       │
│       └── repos/             # Cloned source code
│           ├── payment-api/
│           └── payment-web/
│
├── gaps/
│   └── {project-id}.md        # Missing scenarios
│       - Gap 1 (from: file.md, at: timestamp)
│       - Gap 2 (from: file.md, at: timestamp)
│
└── reviews/
    └── {project-id}.jsonl     # Review history
        {"date":"...","file":"...","score":75}
        {"date":"...","file":"...","score":82}
```

---

#### 4.2 Remote Storage (Dify)

```
Dify Dataset: {dataset-id}
│
├── Document: {project}-api-endpoints
│   Content: "POST /api/pay - payment.controller.ts\n..."
│   └── Segments (auto-chunked by Dify)
│       ├── Segment 1: "POST /api/pay..."
│       └── Segment 2: "GET /api/status..."
│
├── Document: {project}-functions-1
│   Content: "## processPayment\nScenarios: ..."
│   └── Segments
│
├── Document: {project}-functions-2
│   (if functions > 50, chunked)
│
├── Document: {project}-error-types
│   Content: "- PaymentDeclinedError\n- InvalidCardError\n..."
│
├── Document: {project}-business-rules
│   Content: "- Amount > 0\n- Card not expired\n..."
│
└── Document: {project}-gaps
    Content: "- Timeout not tested\n- Expired card not tested\n..."
    (Updated on each review)
```

---

## Data Flow

### Learn Flow

```
GitHub Repo
    │
    ▼ (git clone)
Local Files (.ts, .js, ...)
    │
    ▼ (CodeParser)
FileAnalysis { functions, classes }
    │
    ▼ (LLMClient.extractScenarios)
Scenarios per function
    │
    ▼ (aggregate)
ProjectKnowledge
    │
    ├──────────────────────────────┐
    ▼                              ▼
Local Memory                  Dify RAG
(knowledge.json)              (documents)
```

### Review Flow

```
Test Case (.md)
    │
    ▼ (TestCaseParser)
TestSuite { testCases }
    │
    ▼ (MemoryManager.search)
    │
┌───┴────────────────┐
│                    │
▼                    ▼
Local Search     Dify Search
(keyword)        (semantic)
│                    │
└────────┬───────────┘
         ▼
Combined Knowledge
         │
         ▼ (ReviewAgent + LLMClient)
FullReviewReport
    │
    ├── Console output
    ├── Save to reviews/
    └── Update gaps/
```

---

## Configuration

### Config Sources (Priority)

1. **Environment Variables** (highest)
2. **Config File** (`config.json`)
3. **Defaults** (lowest)

### Environment Variables

```bash
# LLM
ANTHROPIC_API_KEY=sk-ant-...
LLM_PROVIDER=anthropic
LLM_MODEL=claude-sonnet-4-20250514
LLM_TEMPERATURE=0.3
LLM_MAX_TOKENS=4096

# Memory
MEMORY_PATH=./memory
USE_VECTOR_SEARCH=false

# Dify
DIFY_ENABLED=true
DIFY_BASE_URL=https://api.dify.ai/v1
DIFY_API_KEY=app-...
DIFY_DATASET_ID=...

# Review
MIN_COVERAGE=80
REQUIRE_NEGATIVE_TESTS=true
REQUIRE_BOUNDARY_TESTS=true
CHECK_AMBIGUOUS_STEPS=true
```

### Config File (`config.json`)

```json
{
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
      "apiKey": "***",
      "datasetId": "..."
    }
  }
}
```

---

## Error Handling

### Error Types

```typescript
// Custom errors
class ProjectNotFoundError extends Error {}
class RepoCloneError extends Error {}
class LLMError extends Error {}
class DifyError extends Error {}
class ParseError extends Error {}

// Error handling in CLI
try {
  await reviewAgent.reviewTestSuite(suite, projectId);
} catch (e) {
  if (e instanceof ProjectNotFoundError) {
    console.error(chalk.red(`Project not found: ${e.message}`));
    console.log(chalk.gray('Run: tc-review project list'));
    process.exit(1);
  }
  if (e instanceof LLMError) {
    console.error(chalk.red(`LLM error: ${e.message}`));
    console.log(chalk.gray('Check ANTHROPIC_API_KEY'));
    process.exit(1);
  }
  throw e;  // Unknown error
}
```

---

## Testing Strategy

### Unit Tests

```
tests/
├── unit/
│   ├── code-parser.test.ts
│   ├── testcase-parser.test.ts
│   ├── project-manager.test.ts
│   ├── memory-manager.test.ts
│   └── dify-client.test.ts
```

### Integration Tests

```
tests/
├── integration/
│   ├── learn-flow.test.ts
│   ├── review-flow.test.ts
│   └── memory-sync.test.ts
```

### E2E Tests

```
tests/
├── e2e/
│   └── full-flow.test.ts
│       - Create project
│       - Add repo
│       - Learn
│       - Review
│       - Check output
```

---

## Security Considerations

1. **API Keys**
   - Never log API keys
   - Don't save to config file (use env vars)
   - Mask in error messages

2. **Source Code**
   - Clone to local only
   - Don't upload raw code to Dify
   - Extract knowledge, not full code

3. **Memory**
   - Local storage is plaintext
   - Consider encryption for sensitive projects
   - Dify has its own security

4. **LLM Prompts**
   - Don't include secrets in prompts
   - Sanitize code before sending
   - Limit context size

---

## Performance Considerations

1. **Learning**
   - Clone repos in parallel (future)
   - Cache parsed files
   - Incremental re-learn (changed files only)

2. **Search**
   - Local search is instant
   - Dify search has network latency
   - Consider caching frequent queries

3. **LLM Calls**
   - Batch similar requests
   - Cache scenario extraction
   - Use cheaper models for simple tasks

---

*Last updated: 2024-02-03*
