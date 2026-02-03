# 🤖 测试用例审查代理

> AI代理自动审查测试用例文档（Markdown）与源代码，双重记忆系统：本地（MD）+ 远程（Dify RAG）

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Claude](https://img.shields.io/badge/LLM-Claude-orange.svg)](https://anthropic.com/)
[![OpenAI](https://img.shields.io/badge/LLM-OpenAI-green.svg)](https://openai.com/)
[![Dify](https://img.shields.io/badge/RAG-Dify-purple.svg)](https://dify.ai/)

**[English](../README.md)** | **[中文](./README.zh.md)** | **[Tiếng Việt](./README.vi.md)**

## 🎯 问题

QA工程师用Markdown编写测试用例，但是：
- ❌ 不知道源代码中有哪些场景
- ❌ 遗漏边界情况、错误处理
- ❌ 手动审查耗时费力
- ❌ 无法衡量测试用例覆盖率

**解决方案：** AI代理学习源代码，然后审查测试用例并识别缺口。

## ✨ 功能特性

- 🔍 **学习源代码** - 克隆仓库、解析代码、提取场景
- 📝 **审查测试用例** - 将测试用例与代码知识进行对比
- 🧠 **双重记忆系统** - 本地（MD）+ 远程（Dify RAG）
- 🤖 **多LLM支持** - Claude（Anthropic）+ OpenAI Codex
- 📊 **覆盖率报告** - 测量测试用例覆盖率
- 💡 **自动建议** - 建议缺失的测试用例
- 🔄 **持续学习** - 从缺口中学习以改进

## 📦 安装

```bash
# 克隆
git clone https://github.com/hangnhat57/test-case-review-agent.git
cd test-case-review-agent

# 安装依赖
npm install

# 构建
npm run build

# 全局链接（可选）
npm link
```

## ⚙️ 配置

### LLM 提供商

代理支持多个LLM提供商。选择其一：

#### 选项1：Anthropic Claude（推荐）
```bash
export LLM_PROVIDER=anthropic
export ANTHROPIC_API_KEY=sk-ant-...
export LLM_MODEL=claude-sonnet-4-20250514
```

#### 选项2：OpenAI / Codex
```bash
export LLM_PROVIDER=openai
export OPENAI_API_KEY=sk-...
export LLM_MODEL=gpt-4-turbo
# 或者使用Codex
export LLM_MODEL=code-davinci-002
```

### Dify RAG（可选）
```bash
export DIFY_API_KEY=app-...
export DIFY_DATASET_ID=abc123...
export DIFY_BASE_URL=https://api.dify.ai/v1
```

### 所有环境变量

| 变量 | 必需 | 默认值 | 描述 |
|------|------|--------|------|
| `LLM_PROVIDER` | 否 | `anthropic` | LLM提供商：`anthropic` 或 `openai` |
| `ANTHROPIC_API_KEY` | 如果用anthropic | - | Anthropic API密钥 |
| `OPENAI_API_KEY` | 如果用openai | - | OpenAI API密钥 |
| `LLM_MODEL` | 否 | `claude-sonnet-4-20250514` | 模型名称 |
| `LLM_TEMPERATURE` | 否 | `0.3` | 温度（0-1）|
| `LLM_MAX_TOKENS` | 否 | `4096` | 最大tokens |
| `MEMORY_PATH` | 否 | `./memory` | 本地记忆路径 |
| `DIFY_ENABLED` | 否 | `false` | 启用Dify RAG |
| `DIFY_BASE_URL` | 否 | `https://api.dify.ai/v1` | Dify API URL |
| `DIFY_API_KEY` | 如果用Dify | - | Dify API密钥 |
| `DIFY_DATASET_ID` | 如果用Dify | - | Dify数据集ID |

## 🚀 快速开始

```bash
# 1. 创建项目
tc-review project create payment

# 2. 添加源代码仓库
tc-review project add-repo payment https://github.com/company/payment-api.git

# 3. 学习源代码
tc-review learn payment

# 4. 审查测试用例
tc-review review testcases/checkout.md --project payment

# 5. 获取建议
tc-review suggest payment
```

## 📖 文档

- [FLOW.md](./FLOW.md) - 详细操作流程
- [ROADMAP.md](./ROADMAP.md) - 开发路线图
- [ARCHITECTURE.md](./ARCHITECTURE.md) - 系统架构

## 🧠 记忆系统

| 层级 | 存储 | 搜索 | 使用场景 |
|------|------|------|----------|
| **本地** | MD + JSON | 关键词 | 离线、快速、Git友好 |
| **远程** | Dify RAG | 语义 | 可扩展、跨项目 |

```bash
# 检查记忆状态
tc-review memory status

# 搜索知识
tc-review memory search payment "支付验证"

# 同步到Dify
tc-review memory sync payment
```

## 📋 命令

### 项目管理
```bash
tc-review project create <name>           # 创建项目
tc-review project list                    # 列出所有项目
tc-review project show <name>             # 显示项目详情
tc-review project add-repo <name> <url>   # 添加GitHub仓库
tc-review project delete <name>           # 删除项目
```

### 学习与审查
```bash
tc-review learn <project>                 # 从仓库学习
tc-review review <file> --project <name>  # 审查测试用例
tc-review suggest <project>               # 建议测试用例
```

### 记忆
```bash
tc-review memory status                   # 检查记忆状态
tc-review memory search <project> <query> # 搜索知识
tc-review memory sync <project>           # 同步到Dify RAG
```

### 配置
```bash
tc-review config show                     # 显示配置
tc-review config init                     # 创建配置文件
tc-review config env                      # 显示环境变量名
```

## 📊 输出示例

```
📊 审查报告：checkout.md
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

分数：65/100    覆盖率：65%

✅ 已覆盖场景：
  • 成功支付
  • 无效卡号
  • 余额不足

⚠️ 缺失场景：
  • 支付超时处理
  • 过期卡验证
  • 并发支付请求
  • 退款流程

💡 建议的测试用例：
  TC-005：支付网关超时
    步骤：1. 模拟超时 → 2. 提交支付 → 3. 验证重试
    预期：显示超时错误，允许重试

📝 建议：
  → 为所有错误类型添加负面测试用例
  → 包含金额限制的边界测试
```

## 🏗️ 项目结构

```
test-case-review-agent/
├── src/
│   ├── memory/              # 记忆系统
│   ├── project/             # 项目管理
│   ├── agent/               # 审查代理
│   ├── parsers/             # 解析器
│   ├── llm/                 # LLM客户端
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

## 📈 统计

| 指标 | 数值 |
|------|------|
| 代码行数 | ~4,400 |
| TypeScript文件 | 13 |
| 命令数 | 15 |

## 🤝 贡献

1. Fork仓库
2. 创建功能分支 (`git checkout -b feature/awesome`)
3. 提交更改 (`git commit -m 'Add awesome feature'`)
4. 推送 (`git push origin feature/awesome`)
5. 开启Pull Request

## 📄 许可证

MIT © 2024 Nathan Nguyen

---

由 [Nathan Nguyen](https://github.com/hangnhat57) 用 ❤️ 构建
