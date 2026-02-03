# 🤖 Test Case Review Agent

> AI Agent that automatically reviews Test Case Documents (Markdown) against Source Code, with Dual Memory: Local (MD) + Remote (Dify RAG)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Claude](https://img.shields.io/badge/LLM-Claude-orange.svg)](https://anthropic.com/)
[![OpenAI](https://img.shields.io/badge/LLM-OpenAI-green.svg)](https://openai.com/)
[![Dify](https://img.shields.io/badge/RAG-Dify-purple.svg)](https://dify.ai/)

**[English](./README.md)** | **[中文](./docs/README.zh.md)** | **[Tiếng Việt](./docs/README.vi.md)**

## 🎯 Problem

QA Engineers write test cases in Markdown, but:
- ❌ Don't know what scenarios exist in source code
- ❌ Miss edge cases, error handling
- ❌ Manual review is time-consuming
- ❌ No way to measure test case coverage

**Solution:** AI Agent learns source code, then reviews test cases and identifies gaps.

## ✨ Features

- 🔍 **Learn from Source Code** - Clone repos, parse code, extract scenarios
- 📝 **Review Test Cases** - Compare test cases against knowledge from code
- 🧠 **Dual Memory System** - Local (MD) + Remote (Dify RAG)
- 🤖 **Multi-LLM Support** - Claude (Anthropic) + OpenAI Codex
- 📊 **Coverage Report** - Measure test case coverage
- 💡 **Auto Suggestions** - Suggest missing test cases
- 🔄 **Continuous Learning** - Learn from gaps to improve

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

### LLM Providers

The agent supports multiple LLM providers. Choose one:

#### Option 1: Anthropic Claude (Recommended)
```bash
export LLM_PROVIDER=anthropic
export ANTHROPIC_API_KEY=sk-ant-...
export LLM_MODEL=claude-sonnet-4-20250514
```

#### Option 2: OpenAI / Codex
```bash
export LLM_PROVIDER=openai
export OPENAI_API_KEY=sk-...
export LLM_MODEL=gpt-4-turbo
# or for Codex
export LLM_MODEL=code-davinci-002
```

### Dify RAG (Optional)
```bash
export DIFY_API_KEY=app-...
export DIFY_DATASET_ID=abc123...
export DIFY_BASE_URL=https://api.dify.ai/v1
```

### All Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `LLM_PROVIDER` | No | `anthropic` | LLM provider: `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | If anthropic | - | Anthropic API key |
| `OPENAI_API_KEY` | If openai | - | OpenAI API key |
| `LLM_MODEL` | No | `claude-sonnet-4-20250514` | Model name |
| `LLM_TEMPERATURE` | No | `0.3` | Temperature (0-1) |
| `LLM_MAX_TOKENS` | No | `4096` | Max tokens |
| `MEMORY_PATH` | No | `./memory` | Local memory path |
| `DIFY_ENABLED` | No | `false` | Enable Dify RAG |
| `DIFY_BASE_URL` | No | `https://api.dify.ai/v1` | Dify API URL |
| `DIFY_API_KEY` | If Dify | - | Dify API key |
| `DIFY_DATASET_ID` | If Dify | - | Dify dataset ID |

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

# 3. Learn source code
tc-review learn payment

# 4. Review test cases
tc-review review testcases/checkout.md --project payment

# 5. Get suggestions
tc-review suggest payment
```

## 📖 Documentation

- [FLOW.md](./docs/FLOW.md) - Detailed operation flow
- [ROADMAP.md](./docs/ROADMAP.md) - Development roadmap
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) - System architecture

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

📝 Recommendations:
  → Add negative test cases for all error types
  → Include boundary tests for amount limits
```

## 🏗️ Project Structure

```
test-case-review-agent/
├── src/
│   ├── memory/              # Memory System
│   │   ├── memory-manager.ts
│   │   ├── local-memory.ts
│   │   ├── dify-client.ts
│   │   └── types.ts
│   ├── project/             # Project Management
│   │   ├── project-manager.ts
│   │   └── repo-learner.ts
│   ├── agent/               # Review Agent
│   │   └── review-agent.ts
│   ├── parsers/             # Parsers
│   │   ├── testcase-parser.ts
│   │   └── code-parser.ts
│   ├── llm/                 # LLM Clients
│   │   └── client.ts
│   ├── config.ts
│   ├── types/index.ts
│   └── cli.ts
├── docs/
│   ├── FLOW.md
│   ├── ROADMAP.md
│   ├── ARCHITECTURE.md
│   ├── README.zh.md         # 中文文档
│   └── README.vi.md         # Tiếng Việt
├── memory/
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

MIT © 2024 Nathan Nguyen

---

Built with ❤️ by [Nathan Nguyen](https://github.com/hangnhat57)
