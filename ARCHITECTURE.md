# Test Case Document Review Agent

> 🤖 AI Agent review Test Case Documents (Markdown) viết bởi QA, so sánh với Source Code để kiểm tra coverage & correctness

## Problem

QA viết test case documents (MD format) mô tả business logic:
- Steps, expected results, preconditions
- Nhưng có thể miss edge cases, không cover hết code paths
- Cần AI review để đảm bảo test cases đủ & đúng

## Input

### 1. Test Case Document (Markdown)
```markdown
# TC-001: User Login

## Preconditions
- User đã có account active

## Steps
1. Mở trang login
2. Nhập email hợp lệ
3. Nhập password đúng
4. Click "Login"

## Expected Result
- User được redirect về dashboard
- Hiển thị message "Welcome back"
```

### 2. Source Code
```python
def login(email, password):
    user = find_user(email)
    if not user:
        raise UserNotFound()
    if not user.is_active:
        raise AccountDisabled()
    if user.is_locked:
        raise AccountLocked()
    if not verify_password(password, user.password_hash):
        user.failed_attempts += 1
        if user.failed_attempts >= 5:
            user.lock_account()
        raise InvalidPassword()
    
    user.failed_attempts = 0
    create_session(user)
    return redirect('/dashboard')
```

## Output

Agent phân tích và trả về:
- ✅ Scenarios đã cover
- ❌ Scenarios bị miss (từ code analysis)
- ⚠️ Suggestions để improve test cases
- 📊 Coverage score

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│               TEST CASE REVIEW AGENT                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────┐     ┌──────────────────┐              │
│  │  Test Case Doc   │     │   Source Code    │              │
│  │  Parser (MD)     │     │   Parser (AST)   │              │
│  └────────┬─────────┘     └────────┬─────────┘              │
│           │                        │                         │
│           │    ┌───────────────────┘                         │
│           │    │                                             │
│           ▼    ▼                                             │
│  ┌─────────────────────────────────────────────┐            │
│  │           Scenario Extractor                 │            │
│  │  - Extract test scenarios from MD            │            │
│  │  - Extract code paths from AST               │            │
│  │  - Map scenarios ↔ code paths                │            │
│  └─────────────────┬───────────────────────────┘            │
│                    │                                         │
│                    ▼                                         │
│  ┌─────────────────────────────────────────────┐            │
│  │           Coverage Analyzer                  │            │
│  │  - Which code paths are tested?              │            │
│  │  - Which scenarios are missing?              │            │
│  │  - Edge cases? Error handling?               │            │
│  └─────────────────┬───────────────────────────┘            │
│                    │                                         │
│                    ▼                                         │
│  ┌─────────────────────────────────────────────┐            │
│  │           Review Agent (LLM)                 │            │
│  │  - Analyze coverage gaps                     │            │
│  │  - Generate missing test cases               │            │
│  │  - Score & recommendations                   │            │
│  └─────────────────┬───────────────────────────┘            │
│                    │                                         │
│         ┌─────────┴─────────┐                               │
│         ▼                   ▼                               │
│  ┌─────────────┐     ┌─────────────┐                       │
│  │   Report    │     │   Memory    │                       │
│  │   Output    │     │   (Learn)   │                       │
│  └─────────────┘     └─────────────┘                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Memory System

### What Agent Learns
1. **Business Rules** - Domain-specific logic patterns
2. **Common Gaps** - Frequently missed scenarios
3. **Test Patterns** - Good test case structures
4. **Project Context** - Codebase conventions, naming

### Storage
```
memory/
├── knowledge/
│   ├── business_rules.md      # Domain rules learned
│   ├── common_gaps.md         # Frequently missed scenarios
│   └── test_patterns.md       # Good test case examples
├── reviews/                   # Historical reviews
└── embeddings/                # Vector search (ChromaDB)
```
