# 🔄 Flow - Test Case Review Agent

> Chi tiết luồng hoạt động của hệ thống

## Overview

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  SETUP   │────▶│  LEARN   │────▶│  REVIEW  │────▶│  OUTPUT  │
│ (1 lần)  │     │ (1 lần)  │     │ (N lần)  │     │          │
└──────────┘     └──────────┘     └──────────┘     └──────────┘
```

---

## Phase 1: Setup (Một lần)

### 1.1 Create Project

```bash
tc-review project create payment
```

```
┌─────────────────────────────────────────────────────────┐
│                    PROJECT MANAGER                       │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Input: "payment"                                        │
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Generate UUID                                     │  │
│  │  Create project record                             │  │
│  │  Save to memory/projects.json                      │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Output: Project {                                       │
│    id: "a1b2c3d4",                                       │
│    name: "payment",                                      │
│    repos: [],                                            │
│    tags: [],                                             │
│    createdAt: "2024-01-15T10:00:00Z"                    │
│  }                                                       │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 1.2 Add Repos

```bash
tc-review project add-repo payment https://github.com/company/payment-api.git
tc-review project add-repo payment https://github.com/company/payment-web.git
```

```
┌─────────────────────────────────────────────────────────┐
│                                                          │
│  Project: payment                                        │
│  ┌───────────────────────────────────────────────────┐  │
│  │  repos: [                                          │  │
│  │    {                                               │  │
│  │      url: "https://github.com/company/payment-api",│  │
│  │      branch: "main",                               │  │
│  │      addedAt: "2024-01-15T10:05:00Z"               │  │
│  │    },                                              │  │
│  │    {                                               │  │
│  │      url: "https://github.com/company/payment-web",│  │
│  │      branch: "main",                               │  │
│  │      addedAt: "2024-01-15T10:06:00Z"               │  │
│  │    }                                               │  │
│  │  ]                                                 │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Phase 2: Learn (Một lần hoặc khi code thay đổi)

### 2.1 Clone Repositories

```bash
tc-review learn payment
```

```
┌─────────────────────────────────────────────────────────┐
│                     REPO LEARNER                         │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Step 1: Git Clone                                       │
│  ┌───────────────────────────────────────────────────┐  │
│  │  $ git clone payment-api → memory/projects/       │  │
│  │  $ git clone payment-web → memory/projects/       │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Result:                                                 │
│  memory/projects/payment/repos/                          │
│  ├── payment-api/                                        │
│  │   ├── src/                                            │
│  │   │   ├── controllers/payment.controller.ts           │
│  │   │   ├── services/payment.service.ts                 │
│  │   │   └── validators/card.validator.ts                │
│  │   └── package.json                                    │
│  └── payment-web/                                        │
│      └── src/                                            │
│          └── pages/checkout.tsx                          │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 2.2 Parse Source Code

```
┌─────────────────────────────────────────────────────────┐
│                     CODE PARSER                          │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Step 2: AST Parsing                                     │
│  ┌───────────────────────────────────────────────────┐  │
│  │  For each file (.ts, .js, .java, .go, .py):       │  │
│  │                                                    │  │
│  │  payment.controller.ts                             │  │
│  │  ├── class PaymentController                       │  │
│  │  │   ├── processPayment()                         │  │
│  │  │   ├── refundPayment()                          │  │
│  │  │   └── getPaymentStatus()                       │  │
│  │  │                                                 │  │
│  │  payment.service.ts                                │  │
│  │  ├── class PaymentService                          │  │
│  │  │   ├── validateCard()                           │  │
│  │  │   ├── chargeCard()                             │  │
│  │  │   └── handleTimeout()                          │  │
│  │                                                    │  │
│  │  Extracted:                                        │  │
│  │  - Functions: 15                                   │  │
│  │  - Classes: 5                                      │  │
│  │  - API Routes: 8                                   │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 2.3 LLM Analysis

```
┌─────────────────────────────────────────────────────────┐
│                   LLM ANALYSIS (Claude)                  │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Step 3: Extract Test Scenarios                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Prompt to Claude:                                 │  │
│  │  "Given this function, what scenarios should be    │  │
│  │   tested?"                                         │  │
│  │                                                    │  │
│  │  Input: processPayment(amount, cardNumber, cvv)    │  │
│  │                                                    │  │
│  │  Output:                                           │  │
│  │  {                                                 │  │
│  │    scenarios: [                                    │  │
│  │      { type: "happy", desc: "Valid payment" },     │  │
│  │      { type: "negative", desc: "Invalid card" },   │  │
│  │      { type: "negative", desc: "Expired card" },   │  │
│  │      { type: "boundary", desc: "Amount = 0" },     │  │
│  │      { type: "boundary", desc: "Max amount" },     │  │
│  │      { type: "error", desc: "Timeout" },           │  │
│  │      { type: "error", desc: "Network failure" }    │  │
│  │    ]                                               │  │
│  │  }                                                 │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 2.4 Save to Local Memory

```
┌─────────────────────────────────────────────────────────┐
│                    LOCAL MEMORY                          │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  memory/projects/payment/                                │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │  knowledge.json (Structured)                     │    │
│  │  {                                               │    │
│  │    "functions": [                                │    │
│  │      {                                           │    │
│  │        "name": "processPayment",                 │    │
│  │        "filePath": "payment.controller.ts",      │    │
│  │        "complexity": 8,                          │    │
│  │        "scenarios": [                            │    │
│  │          { "type": "happy", "desc": "..." },     │    │
│  │          { "type": "negative", "desc": "..." }   │    │
│  │        ]                                         │    │
│  │      },                                          │    │
│  │      ...                                         │    │
│  │    ],                                            │    │
│  │    "apiEndpoints": [                             │    │
│  │      { "method": "POST", "path": "/api/pay" },   │    │
│  │      { "method": "POST", "path": "/api/refund" } │    │
│  │    ],                                            │    │
│  │    "errorTypes": [                               │    │
│  │      "PaymentDeclinedError",                     │    │
│  │      "InvalidCardError",                         │    │
│  │      "TimeoutError"                              │    │
│  │    ],                                            │    │
│  │    "businessRules": [                            │    │
│  │      "Amount must be > 0",                       │    │
│  │      "Card must not be expired",                 │    │
│  │      "CVV must be 3-4 digits"                    │    │
│  │    ]                                             │    │
│  │  }                                               │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │  KNOWLEDGE.md (Human-readable)                   │    │
│  │                                                  │    │
│  │  # Project: payment                              │    │
│  │                                                  │    │
│  │  ## Summary                                      │    │
│  │  - Functions: 15                                 │    │
│  │  - API Endpoints: 8                              │    │
│  │  - Error Types: 5                                │    │
│  │                                                  │    │
│  │  ## API Endpoints                                │    │
│  │  | Method | Path | File |                        │    │
│  │  |--------|------|------|                        │    │
│  │  | POST | /api/pay | payment.controller.ts |     │    │
│  │                                                  │    │
│  │  ## Functions                                    │    │
│  │  ### processPayment                              │    │
│  │  - File: payment.controller.ts                   │    │
│  │  - Scenarios:                                    │    │
│  │    - [happy] Valid payment                       │    │
│  │    - [negative] Invalid card                     │    │
│  │    - [error] Timeout                             │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 2.5 Sync to Dify RAG (Optional)

```bash
tc-review memory sync payment
```

```
┌─────────────────────────────────────────────────────────┐
│                   DIFY RAG SYNC                          │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  POST /datasets/{id}/document/create-by-text      │  │
│  │                                                    │  │
│  │  Documents created:                                │  │
│  │  ┌──────────────────────────────────────────────┐ │  │
│  │  │  payment-api-endpoints                        │ │  │
│  │  │  "POST /api/pay - payment.controller.ts       │ │  │
│  │  │   POST /api/refund - payment.controller.ts    │ │  │
│  │  │   ..."                                        │ │  │
│  │  └──────────────────────────────────────────────┘ │  │
│  │  ┌──────────────────────────────────────────────┐ │  │
│  │  │  payment-functions-1                          │ │  │
│  │  │  "## processPayment                           │ │  │
│  │  │   Scenarios: valid payment, invalid card...   │ │  │
│  │  │   ..."                                        │ │  │
│  │  └──────────────────────────────────────────────┘ │  │
│  │  ┌──────────────────────────────────────────────┐ │  │
│  │  │  payment-error-types                          │ │  │
│  │  │  payment-business-rules                       │ │  │
│  │  └──────────────────────────────────────────────┘ │  │
│  │                                                    │  │
│  │  → Dify creates vector embeddings                  │  │
│  │  → Enables semantic search                         │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Phase 3: Review (Lặp lại nhiều lần)

### 3.1 QA Writes Test Cases

```markdown
# testcases/checkout.md

# Test Suite: Checkout Flow

## TC-001: Successful Payment
**Preconditions:** 
- User logged in
- Cart has items

**Steps:**
1. Navigate to checkout
2. Enter valid card details
3. Click "Pay Now"

**Expected Result:**
- Payment success message
- Order confirmation email
- Redirect to order page

## TC-002: Invalid Card Number
**Preconditions:** User at checkout

**Steps:**
1. Enter invalid card number (1234...)
2. Click "Pay Now"

**Expected Result:**
- Error: "Invalid card number"
- Stay on checkout page
```

### 3.2 Parse Test Cases

```bash
tc-review review testcases/checkout.md --project payment
```

```
┌─────────────────────────────────────────────────────────┐
│                  TEST CASE PARSER                        │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Input: checkout.md                                      │
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Parse Markdown structure                          │  │
│  │  - H1 → Test Suite title                           │  │
│  │  - H2 → Test Case                                  │  │
│  │  - Bold text → Sections (Preconditions, Steps...)  │  │
│  │  - Lists → Step items                              │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Output: TestSuite {                                     │
│    title: "Checkout Flow",                               │
│    testCases: [                                          │
│      {                                                   │
│        id: "TC-001",                                     │
│        title: "Successful Payment",                      │
│        preconditions: ["User logged in", "Cart..."],     │
│        steps: ["Navigate...", "Enter...", "Click..."],   │
│        expectedResult: "Payment success..."              │
│      },                                                  │
│      {                                                   │
│        id: "TC-002",                                     │
│        title: "Invalid Card Number",                     │
│        ...                                               │
│      }                                                   │
│    ]                                                     │
│  }                                                       │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 3.3 Search Memory

```
┌─────────────────────────────────────────────────────────┐
│                   MEMORY SEARCH                          │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Query: "checkout payment card validation"               │
│                                                          │
│  ┌─────────────────────┐  ┌─────────────────────┐       │
│  │   LOCAL SEARCH      │  │   DIFY SEARCH       │       │
│  │   (Keyword)         │  │   (Semantic)        │       │
│  ├─────────────────────┤  ├─────────────────────┤       │
│  │                     │  │                     │       │
│  │ Match: "payment"    │  │ Vector similarity:  │       │
│  │ Match: "card"       │  │ - processPayment    │       │
│  │ Match: "validation" │  │   (0.92)            │       │
│  │                     │  │ - validateCard      │       │
│  │ Results:            │  │   (0.89)            │       │
│  │ - processPayment    │  │ - CardValidator     │       │
│  │ - validateCard      │  │   (0.85)            │       │
│  │ - POST /api/pay     │  │                     │       │
│  │                     │  │                     │       │
│  └──────────┬──────────┘  └──────────┬──────────┘       │
│             │                        │                   │
│             └────────┬───────────────┘                   │
│                      ▼                                   │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Combined Results (deduplicated, ranked)          │  │
│  │                                                    │  │
│  │  1. processPayment                                 │  │
│  │     - Scenarios: happy, invalid card, expired,    │  │
│  │       timeout, network error, concurrent          │  │
│  │                                                    │  │
│  │  2. validateCard                                   │  │
│  │     - Scenarios: valid, invalid format, expired,  │  │
│  │       wrong CVV, stolen card                      │  │
│  │                                                    │  │
│  │  3. POST /api/pay                                  │  │
│  │     - Required: amount, cardNumber, cvv           │  │
│  │     - Errors: 400, 402, 500, 504                  │  │
│  │                                                    │  │
│  │  4. Business Rules:                                │  │
│  │     - Amount > 0                                   │  │
│  │     - Card not expired                             │  │
│  │     - CVV 3-4 digits                               │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 3.4 LLM Review

```
┌─────────────────────────────────────────────────────────┐
│                  REVIEW AGENT (Claude)                   │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Prompt:                                           │  │
│  │                                                    │  │
│  │  "You are a QA review expert. Compare these test   │  │
│  │   cases against the source code knowledge.         │  │
│  │                                                    │  │
│  │   TEST CASES:                                      │  │
│  │   - TC-001: Successful Payment                     │  │
│  │   - TC-002: Invalid Card Number                    │  │
│  │                                                    │  │
│  │   SOURCE CODE KNOWLEDGE:                           │  │
│  │   - processPayment scenarios: [happy, invalid,     │  │
│  │     expired, timeout, network, concurrent]         │  │
│  │   - validateCard scenarios: [valid, invalid,       │  │
│  │     expired, wrong CVV, stolen]                    │  │
│  │   - Error types: [PaymentDeclined, InvalidCard,    │  │
│  │     Timeout, NetworkError]                         │  │
│  │                                                    │  │
│  │   Find:                                            │  │
│  │   1. Which scenarios are covered?                  │  │
│  │   2. Which scenarios are MISSING?                  │  │
│  │   3. Score the coverage (0-100)                    │  │
│  │   4. Suggest new test cases"                       │  │
│  │                                                    │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │  LLM Response:                                     │  │
│  │                                                    │  │
│  │  COVERAGE ANALYSIS:                                │  │
│  │  ✅ Covered:                                       │  │
│  │     - Happy path (TC-001)                          │  │
│  │     - Invalid card format (TC-002)                 │  │
│  │                                                    │  │
│  │  ❌ Missing:                                       │  │
│  │     - Expired card                                 │  │
│  │     - Wrong CVV                                    │  │
│  │     - Payment timeout                              │  │
│  │     - Network failure                              │  │
│  │     - Concurrent payments                          │  │
│  │     - Stolen card handling                         │  │
│  │     - Boundary: amount = 0                         │  │
│  │     - Boundary: max amount                         │  │
│  │                                                    │  │
│  │  SCORE: 25/100 (2 of 8 major scenarios)           │  │
│  │                                                    │  │
│  │  SUGGESTED TEST CASES:                             │  │
│  │  - TC-003: Expired Card                            │  │
│  │  - TC-004: Payment Timeout                         │  │
│  │  - TC-005: Network Failure Recovery                │  │
│  │  - TC-006: Concurrent Payment Prevention           │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 3.5 Generate Report

```
┌─────────────────────────────────────────────────────────┐
│                    OUTPUT                                │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Console Output:                                         │
│  ┌───────────────────────────────────────────────────┐  │
│  │  📊 Review Report: checkout.md                     │  │
│  │  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━       │  │
│  │                                                    │  │
│  │  Score: 25/100    Coverage: 25%                    │  │
│  │                                                    │  │
│  │  ✅ Covered (2):                                   │  │
│  │    • Successful payment                            │  │
│  │    • Invalid card format                           │  │
│  │                                                    │  │
│  │  ⚠️ Missing (6):                                   │  │
│  │    • Expired card                                  │  │
│  │    • Wrong CVV                                     │  │
│  │    • Payment timeout                               │  │
│  │    • Network failure                               │  │
│  │    • Concurrent payments                           │  │
│  │    • Boundary tests                                │  │
│  │                                                    │  │
│  │  💡 Suggested:                                     │  │
│  │    TC-003: Expired Card                            │  │
│  │    TC-004: Payment Timeout                         │  │
│  │                                                    │  │
│  │  📝 Recommendations:                               │  │
│  │    → Add error handling tests                      │  │
│  │    → Add boundary tests                            │  │
│  │    → Consider concurrent scenarios                 │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Files saved:                                            │
│  - memory/reviews/payment.jsonl (history)                │
│  - memory/gaps/payment.md (missing scenarios)            │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Phase 4: Continuous Learning

```
┌─────────────────────────────────────────────────────────┐
│                CONTINUOUS LEARNING                       │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Review #1          Review #2          Review #3         │
│  ┌─────────┐        ┌─────────┐        ┌─────────┐      │
│  │ Gaps:   │        │ Gaps:   │        │ Gaps:   │      │
│  │ A, B, C │───────▶│ C, D    │───────▶│ E       │      │
│  └─────────┘        └─────────┘        └─────────┘      │
│       │                  │                  │            │
│       ▼                  ▼                  ▼            │
│  ┌───────────────────────────────────────────────────┐  │
│  │  memory/gaps/payment.md                            │  │
│  │                                                    │  │
│  │  # Gaps History                                    │  │
│  │  - [2024-01-15] Expired card         ✓ Fixed      │  │
│  │  - [2024-01-15] Payment timeout      ✓ Fixed      │  │
│  │  - [2024-01-15] Network failure      ⚠ Open       │  │
│  │  - [2024-01-20] Concurrent payments  ⚠ Open       │  │
│  │  - [2024-01-25] Rate limiting        ⚠ New        │  │
│  │                                                    │  │
│  │  → Agent learns from past gaps                     │  │
│  │  → Prioritizes suggesting these first              │  │
│  │  → Tracks which gaps have been addressed           │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Review History:                                         │
│  ┌───────────────────────────────────────────────────┐  │
│  │  memory/reviews/payment.jsonl                      │  │
│  │                                                    │  │
│  │  {"date":"2024-01-15","file":"checkout.md",        │  │
│  │   "score":25,"coverage":25}                        │  │
│  │  {"date":"2024-01-20","file":"checkout.md",        │  │
│  │   "score":60,"coverage":60}                        │  │
│  │  {"date":"2024-01-25","file":"checkout.md",        │  │
│  │   "score":85,"coverage":85}                        │  │
│  │                                                    │  │
│  │  → Track improvement over time                     │  │
│  │  → Identify persistent gaps                        │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## Summary: Data Flow

```
┌──────────────┐
│ GitHub Repos │
└──────┬───────┘
       │ git clone
       ▼
┌──────────────┐     ┌──────────────┐
│ Source Code  │────▶│ Code Parser  │
│ (.ts/.js/..) │     │ (AST)        │
└──────────────┘     └──────┬───────┘
                            │
                            ▼
                     ┌──────────────┐
                     │ LLM Analysis │
                     │ (Claude)     │
                     └──────┬───────┘
                            │
       ┌────────────────────┴────────────────────┐
       ▼                                         ▼
┌──────────────┐                         ┌──────────────┐
│ Local Memory │                         │ Dify RAG     │
│ (MD + JSON)  │                         │ (Vectors)    │
└──────┬───────┘                         └──────┬───────┘
       │                                        │
       └────────────────┬───────────────────────┘
                        ▼
                 ┌──────────────┐
                 │Memory Manager│
                 │ (Search API) │
                 └──────┬───────┘
                        │
┌──────────────┐        │
│ Test Cases   │        │
│ (.md)        │        │
└──────┬───────┘        │
       │                │
       ▼                ▼
┌──────────────┐  ┌──────────────┐
│ TC Parser    │  │ Review Agent │◀─────┐
│              │──▶│ (Claude)     │      │
└──────────────┘  └──────┬───────┘      │
                         │              │
                         ▼              │
                  ┌──────────────┐      │
                  │ Report       │      │
                  │ + Gaps       │──────┘
                  │ + Suggestions│  (feedback loop)
                  └──────────────┘
```
