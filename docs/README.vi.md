# 🤖 Test Case Review Agent

> AI Agent tự động review Test Case Documents (Markdown) so với Source Code, với Memory 2 lớp: Local (MD) + Remote (Dify RAG)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Claude](https://img.shields.io/badge/LLM-Claude-orange.svg)](https://anthropic.com/)
[![OpenAI](https://img.shields.io/badge/LLM-OpenAI-green.svg)](https://openai.com/)
[![Dify](https://img.shields.io/badge/RAG-Dify-purple.svg)](https://dify.ai/)

**[English](../README.md)** | **[中文](./README.zh.md)** | **[Tiếng Việt](./README.vi.md)**

## 🎯 Vấn đề giải quyết

QA Engineers viết test cases bằng Markdown, nhưng:
- ❌ Không biết source code có những scenarios nào
- ❌ Bỏ sót edge cases, error handling
- ❌ Review thủ công tốn thời gian
- ❌ Không có cách đo coverage của test cases

**Giải pháp:** AI Agent học source code, sau đó review test cases và chỉ ra gaps.

## ✨ Tính năng

- 🔍 **Học từ Source Code** - Clone repos, parse code, trích xuất scenarios
- 📝 **Review Test Cases** - So sánh test cases với knowledge từ code
- 🧠 **Memory 2 lớp** - Local (MD) + Remote (Dify RAG)
- 🤖 **Multi-LLM** - Claude (Anthropic) + OpenAI Codex
- 📊 **Coverage Report** - Đo độ phủ của test cases
- 💡 **Auto Suggestions** - Gợi ý test cases còn thiếu
- 🔄 **Continuous Learning** - Học từ gaps để cải thiện

## 📦 Cài đặt

```bash
# Clone
git clone https://github.com/hangnhat57/test-case-review-agent.git
cd test-case-review-agent

# Cài dependencies
npm install

# Build
npm run build

# Link globally (optional)
npm link
```

## ⚙️ Cấu hình

### LLM Providers

Agent hỗ trợ nhiều LLM providers. Chọn một trong hai:

#### Option 1: Anthropic Claude (Khuyên dùng)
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
# hoặc Codex
export LLM_MODEL=code-davinci-002
```

### Dify RAG (Tùy chọn)
```bash
export DIFY_API_KEY=app-...
export DIFY_DATASET_ID=abc123...
export DIFY_BASE_URL=https://api.dify.ai/v1
```

### Tất cả Environment Variables

| Biến | Bắt buộc | Mặc định | Mô tả |
|------|----------|----------|-------|
| `LLM_PROVIDER` | Không | `anthropic` | LLM provider: `anthropic` hoặc `openai` |
| `ANTHROPIC_API_KEY` | Nếu dùng anthropic | - | Anthropic API key |
| `OPENAI_API_KEY` | Nếu dùng openai | - | OpenAI API key |
| `LLM_MODEL` | Không | `claude-sonnet-4-20250514` | Tên model |
| `LLM_TEMPERATURE` | Không | `0.3` | Temperature (0-1) |
| `LLM_MAX_TOKENS` | Không | `4096` | Max tokens |
| `MEMORY_PATH` | Không | `./memory` | Đường dẫn local memory |
| `DIFY_ENABLED` | Không | `false` | Bật Dify RAG |
| `DIFY_BASE_URL` | Không | `https://api.dify.ai/v1` | Dify API URL |
| `DIFY_API_KEY` | Nếu dùng Dify | - | Dify API key |
| `DIFY_DATASET_ID` | Nếu dùng Dify | - | Dify dataset ID |

## 🚀 Bắt đầu nhanh

```bash
# 1. Tạo project
tc-review project create payment

# 2. Thêm source code repos
tc-review project add-repo payment https://github.com/company/payment-api.git

# 3. Học source code
tc-review learn payment

# 4. Review test cases
tc-review review testcases/checkout.md --project payment

# 5. Lấy gợi ý
tc-review suggest payment
```

## 📖 Tài liệu

- [FLOW.md](./FLOW.md) - Chi tiết flow hoạt động
- [ROADMAP.md](./ROADMAP.md) - Lộ trình phát triển
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Kiến trúc hệ thống

## 🧠 Memory System

| Layer | Storage | Search | Use Case |
|-------|---------|--------|----------|
| **Local** | MD + JSON | Keyword | Offline, fast, git-friendly |
| **Remote** | Dify RAG | Semantic | Scalable, cross-project |

```bash
# Kiểm tra memory status
tc-review memory status

# Tìm kiếm knowledge
tc-review memory search payment "payment validation"

# Sync lên Dify
tc-review memory sync payment
```

## 📋 Commands

### Quản lý Project
```bash
tc-review project create <name>           # Tạo project
tc-review project list                    # Liệt kê projects
tc-review project show <name>             # Xem chi tiết
tc-review project add-repo <name> <url>   # Thêm GitHub repo
tc-review project delete <name>           # Xóa project
```

### Learning & Review
```bash
tc-review learn <project>                 # Học từ repos
tc-review review <file> --project <name>  # Review test case
tc-review suggest <project>               # Gợi ý test cases
```

### Memory
```bash
tc-review memory status                   # Kiểm tra memory
tc-review memory search <project> <query> # Tìm kiếm
tc-review memory sync <project>           # Sync lên Dify
```

### Config
```bash
tc-review config show                     # Xem config
tc-review config init                     # Tạo config file
tc-review config env                      # Xem env vars
```

## 📊 Ví dụ Output

```
📊 Review Report: checkout.md
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Score: 65/100    Coverage: 65%

✅ Đã cover:
  • Thanh toán thành công
  • Số thẻ không hợp lệ
  • Số dư không đủ

⚠️ Còn thiếu:
  • Xử lý timeout
  • Thẻ hết hạn
  • Thanh toán đồng thời
  • Hoàn tiền

💡 Gợi ý Test Cases:
  TC-005: Payment Gateway Timeout
    Steps: 1. Mock timeout → 2. Submit payment → 3. Verify retry
    Expected: Hiển thị lỗi timeout, cho phép thử lại

📝 Khuyến nghị:
  → Thêm negative test cases cho tất cả error types
  → Thêm boundary tests cho giới hạn số tiền
```

## 🏗️ Cấu trúc Project

```
test-case-review-agent/
├── src/
│   ├── memory/              # Memory System
│   ├── project/             # Quản lý Project
│   ├── agent/               # Review Agent
│   ├── parsers/             # Parsers
│   ├── llm/                 # LLM Clients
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

## 📈 Thống kê

| Metric | Value |
|--------|-------|
| Dòng code | ~4,400 |
| TypeScript Files | 13 |
| Commands | 15 |

## 🤝 Đóng góp

1. Fork repo
2. Tạo feature branch (`git checkout -b feature/awesome`)
3. Commit changes (`git commit -m 'Add awesome feature'`)
4. Push (`git push origin feature/awesome`)
5. Mở Pull Request

## 📄 License

MIT © 2024 Nathan Nguyen

---

Built with ❤️ by [Nathan Nguyen](https://github.com/hangnhat57)
