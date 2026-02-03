# 🤖 Test Case Review Agent

> AI Agent tự động review Test Case Documents (Markdown) so với Source Code, với Memory 2 lớp: Local (MD) + Remote (Dify RAG)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Claude](https://img.shields.io/badge/LLM-Claude-orange.svg)](https://anthropic.com/)
[![Dify](https://img.shields.io/badge/RAG-Dify-purple.svg)](https://dify.ai/)

## 🎯 Vấn đề giải quyết

QA Engineers viết test cases bằng Markdown, nhưng:
- ❌ Không biết source code có những scenarios nào
- ❌ Bỏ sót edge cases, error handling
- ❌ Review thủ công tốn thời gian
- ❌ Không có cách đo coverage của test cases

**Solution:** AI Agent học source code, sau đó review test cases và chỉ ra gaps.

## ✨ Features

- 🔍 **Learn from Source Code** - Clone repos, parse code, extract scenarios
- 📝 **Review Test Cases** - So sánh test cases với knowledge từ code
- 🧠 **Dual Memory System** - Local (MD) + Remote (Dify RAG)
- 📊 **Coverage Report** - Đo độ phủ của test cases
- 💡 **Auto Suggestions** - Gợi ý test cases còn thiếu
- 🔄 **Continuous Learning** - Học từ gaps để cải thiện

## 📦 Installation

```bash
# Clone
git clone https://github.com/hangnhat57/test-case-review-agent.git
cd test-case-review-agent

# Install dependencies
npm install

# Build
npm run build

# Link globally (optional)
npm link
```

## ⚙️ Configuration

### Environment Variables

```bash
# Required: LLM
export ANTHROPIC_API_KEY=sk-ant-...

# Optional: Dify RAG
export DIFY_API_KEY=app-...
export DIFY_DATASET_ID=abc123...
export DIFY_BASE_URL=https://api.dify.ai/v1
```

### Config File (optional)

```bash
tc-review config init
```

## 🚀 Quick Start

```bash
# 1. Create project
tc-review project create payment

# 2. Add source code repos
tc-review project add-repo payment https://github.com/company/payment-api.git
tc-review project add-repo payment https://github.com/company/payment-web.git

# 3. Learn source code
tc-review learn payment

# 4. Review test cases
tc-review review testcases/checkout.md --project payment

# 5. Get suggestions
tc-review suggest payment
```

## 📖 Documentation

- [FLOW.md](./docs/FLOW.md) - Chi tiết flow hoạt động
- [ROADMAP.md](./docs/ROADMAP.md) - Lộ trình phát triển
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) - Kiến trúc hệ thống

## 🧠 Memory System

| Layer | Storage | Search | Use Case |
|-------|---------|--------|----------|
| **Local** | MD + JSON | Keyword | Offline, fast, git-friendly |
| **Remote** | Dify RAG | Semantic | Scalable, cross-project |

```bash
# Check memory status
tc-review memory status

# Search knowledge
tc-review memory search payment "payment validation"

# Sync to Dify
tc-review memory sync payment
```

## 📋 Commands

### Project Management

```bash
tc-review project create <name>           # Create project
tc-review project list                    # List all projects
tc-review project show <name>             # Show project details
tc-review project add-repo <name> <url>   # Add GitHub repo
tc-review project delete <name>           # Delete project
```

### Learning & Review

```bash
tc-review learn <project>                 # Learn from repos
tc-review review <file> --project <name>  # Review test case
tc-review suggest <project>               # Suggest test cases
```

### Memory

```bash
tc-review memory status                   # Check memory status
tc-review memory search <project> <query> # Search knowledge
tc-review memory sync <project>           # Sync to Dify RAG
```

### Config

```bash
tc-review config show                     # Show config
tc-review config init                     # Create config file
tc-review config env                      # Show env var names
```

## 📊 Example Output

```
📊 Review Report: checkout.md
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Score: 65/100    Coverage: 65%

✅ Covered Scenarios:
  • Successful payment
  • Invalid card number
  • Insufficient balance

⚠️ Missing Scenarios:
  • Payment timeout handling
  • Expired card validation
  • Concurrent payment requests
  • Refund flow

💡 Suggested Test Cases:
  TC-005: Payment Gateway Timeout
    Steps: 1. Mock timeout → 2. Submit payment → 3. Verify retry
    Expected: Show timeout error, allow retry

  TC-006: Expired Card
    Steps: 1. Enter expired card → 2. Submit
    Expected: Show "Card expired" error

📝 Recommendations:
  → Add negative test cases for all error types
  → Include boundary tests for amount limits
  → Add concurrency tests
```

## 🏗️ Project Structure

```
test-case-review-agent/
├── src/
│   ├── memory/              # Memory System
│   │   ├── memory-manager.ts    # Unified API
│   │   ├── local-memory.ts      # MD files
│   │   ├── dify-client.ts       # Dify RAG
│   │   └── types.ts
│   ├── project/             # Project Management
│   │   ├── project-manager.ts
│   │   └── repo-learner.ts
│   ├── agent/               # Review Agent
│   │   └── review-agent.ts
│   ├── parsers/             # Parsers
│   │   ├── testcase-parser.ts
│   │   └── code-parser.ts
│   ├── llm/                 # LLM Client
│   │   └── client.ts
│   ├── config.ts            # Configuration
│   ├── types/index.ts       # Types
│   └── cli.ts               # CLI Entry
├── docs/
│   ├── FLOW.md
│   ├── ROADMAP.md
│   └── ARCHITECTURE.md
├── memory/                  # Local storage
├── package.json
└── tsconfig.json
```

## 📈 Stats

| Metric | Value |
|--------|-------|
| Lines of Code | ~4,400 |
| TypeScript Files | 13 |
| Commands | 15 |

## 🤝 Contributing

1. Fork the repo
2. Create feature branch (`git checkout -b feature/awesome`)
3. Commit changes (`git commit -m 'Add awesome feature'`)
4. Push (`git push origin feature/awesome`)
5. Open Pull Request

## 📄 License

MIT © 2024

---

Built with ❤️ by Nathan Nguyen
