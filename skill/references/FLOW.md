# Test Case Review Flow

Detailed operation flow of the Test Case Review Agent.

## Overview

```
SETUP → LEARN → REVIEW → OUTPUT
```

## Phase 1: Setup (One-time)

### Create Project
```bash
tc-review project create payment
```
Creates project entry in `memory/projects.json`.

### Add Repositories
```bash
tc-review project add-repo payment https://github.com/org/payment-api.git
tc-review project add-repo payment https://github.com/org/payment-web.git
```
Links GitHub repos to project.

## Phase 2: Learn (Once per codebase update)

### Command
```bash
tc-review learn payment
```

### Process
1. **Git Clone** - Clone all repos to `memory/projects/{id}/repos/`
2. **Parse Code** - AST parsing for TS, JS, Java, Go, Python
3. **LLM Analysis** - Claude extracts test scenarios per function
4. **Save Knowledge** - Store to `knowledge.json` + `KNOWLEDGE.md`

### Knowledge Extracted
```json
{
  "functions": [
    {
      "name": "processPayment",
      "filePath": "payment.controller.ts",
      "complexity": 8,
      "scenarios": [
        { "type": "happy", "description": "Valid payment" },
        { "type": "negative", "description": "Invalid card" },
        { "type": "error", "description": "Timeout" }
      ]
    }
  ],
  "apiEndpoints": [
    { "method": "POST", "path": "/api/pay", "filePath": "..." }
  ],
  "errorTypes": ["PaymentDeclined", "InvalidCard", "Timeout"],
  "businessRules": ["Amount > 0", "Card not expired"]
}
```

## Phase 3: Review (Repeatable)

### Command
```bash
tc-review review testcases/checkout.md --project payment
```

### Process
1. **Parse Test Case** - Extract test cases from Markdown
2. **Load Knowledge** - From local memory + Dify RAG
3. **LLM Review** - Compare test cases vs known scenarios
4. **Generate Report** - Coverage, gaps, suggestions

### Test Case Parsing
Markdown structure:
```markdown
# Test Suite: {title}

## TC-001: {title}
**Preconditions:** ...
**Steps:** 1. ... 2. ...
**Expected Result:** ...
```

Parsed to:
```json
{
  "title": "Checkout Flow",
  "testCases": [
    {
      "id": "TC-001",
      "title": "Successful Payment",
      "preconditions": ["User logged in"],
      "steps": ["Navigate...", "Enter..."],
      "expectedResult": "Payment success"
    }
  ]
}
```

### Memory Search
Searches both:
- **Local** (keyword match in knowledge.json)
- **Dify RAG** (semantic/vector search)

Combines results, removes duplicates.

### LLM Review
Prompt to Claude:
```
Compare these test cases against source knowledge.
Find: covered scenarios, missing scenarios, score.
```

## Phase 4: Output

### Console Report
```
📊 Review Report: checkout.md
Score: 65/100    Coverage: 65%

✅ Covered: 5 scenarios
⚠️ Missing: 3 scenarios
💡 Suggested: 3 test cases
```

### Saved Files
- `memory/reviews/{project}.jsonl` - Review history
- `memory/gaps/{project}.md` - Missing scenarios

## Phase 5: Continuous Learning

Gaps from each review are stored and used in future reviews:
- Agent suggests previously-missed scenarios first
- Tracks which gaps have been addressed
- Provides improvement trends over time

## Data Flow Diagram

```
GitHub Repos
    │ git clone
    ▼
Source Code (.ts, .js, .java)
    │ Code Parser (AST)
    ▼
Functions, Classes, APIs
    │ LLM Analysis
    ▼
Test Scenarios
    │
    ├──► Local Memory (MD + JSON)
    └──► Dify RAG (Vector DB)
            │
Test Cases (.md)    │
    │ TC Parser     │
    ▼               ▼
TestSuite ──► Review Agent ──► Report
                  │
                  ├── Console output
                  ├── reviews/*.jsonl
                  └── gaps/*.md
```
