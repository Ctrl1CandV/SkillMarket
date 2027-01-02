# Gemini Ultra Harness (`guh`) 0.1.0

面向 **Antigravity**、**Claude Code**、**Cursor**、**Pi** 及任意支持 MCP 的编码代理（Agent Harness）的**跨平台算力分层与双轨记忆插件**。

让本地 Harness 保持在低消耗执行模式，将复杂架构设计、疑难 Bug 根因诊断、提交前严苛审计与深度技术调研卸载到用户已订阅的 **Gemini AI Ultra 网页端（Neon / Carbon / Deep Research / NotebookLM）**，通过本地直读打包、自动 DLP 脱敏和长短双轨记忆，把本地 Token 损耗压到最低。

---

## 核心架构

- **Layer 3 — 统一复合 MCP Server (`src/mcp/`)**：仅暴露 5 个高语义工具（`guh_consult`、`guh_deep_research`、`guh_memory_init`、`guh_memory_log`、`guh_memory_milestone`），支持长达 20 分钟（1200s）的异步轮询与 `notifications/progress` 心跳保活。
- **Layer 2 — 本地零损耗打包与双轨记忆引擎 (`src/core/`)**：
  - `packer.ts` + `sanitizer.ts`：MCP 进程本地直读磁盘生成受限深度目录树、带行号源码、排除巨型 lock 文件的 `git diff HEAD`，自动拦截 `.env` / 私钥文件并正则脱敏 API Key、Token、JWT 与数据库连接串密码。
  - `memory.ts`：**短期无痕游击模式**（无 `.collab/config.json` 时仅在系统 `os.tmpdir()` 临时打包并阅后即焚，工作区零残留）与 **长期双轨演进模式**（NotebookLM 稳态基线 + `.collab/ACTIVE_MEMORY.md` 150 行阈值热增量 + `.collab/KNOWLEDGE_BASE.md` 里程碑归档与 `sessionKey` 轮换）。
- **Layer 1 — 真实 Chrome MV3 扩展桥与 NotebookLM 同源自动同步 (`src/transport/` & `bridge-addon/`)**：复用 [`nariahlamb/gemini-app-bridge`](https://github.com/nariahlamb/gemini-app-bridge)（MIT）的本地回环守护进程（`http://127.0.0.1:17321/mcp` + Bearer Token + Chrome MV3 真实登录态），并由 `guh bridge-setup` 自动打入零依赖 MV3 NotebookLM 扩展模块（`bridge-addon/guh-notebooklm.js` + `guh-nlm.ts`），支持冷启动自动拉起守护进程与**全程零点击同源上传/原子替换 NotebookLM 稳态快照**，严禁纯 Cookie 裸协议逆向。

---

## 快速安装（任意新电脑 / 多 Harness 通用）

环境要求：**Node.js 20+**（推荐 Node 24+）、**Git**、**Google Chrome 116+**（已登录 Gemini AI Ultra 账号）。

### 1. 构建并全局注册 `guh` CLI

```bash
cd plugins/gemini-ultra-harness
npm install
npm run build
npm link
guh --version
```

### 2. 一键初始化底层 Chrome MV3 扩展桥

如果本机尚未安装 `gemini-app-bridge`，直接执行：

```bash
guh bridge-setup
```

该命令会自动将 `nariahlamb/gemini-app-bridge` 克隆至 `~/.gemini/bridges/gemini-app-bridge`、安装依赖、**自动打入 GUH 的 Chrome MV3 NotebookLM 同源自动上传扩展模块**、编译，并生成本机回环鉴权配置（Windows 位于 `%LOCALAPPDATA%\gemini-app-mcp\bridge.json`）及扩展配对文件 `extension/local-config.json`（默认写入 `accountTier: "ultra"`，确保 Carbon 不会被降级为 Neon；非 Ultra 账号可传 `--tier pro` 或 `--tier auto`）。已安装过旧版桥的用户可直接运行 `guh bridge-setup --patch-only` 无损升级。

### 3. 在 Chrome 中加载并配对扩展（一次性）

1. 在已登录 Gemini AI Ultra 的 Chrome 中打开 `chrome://extensions`。
2. 开启右上角 **开发者模式（Developer mode）**。
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择 `guh bridge-setup` 输出的 `extension/` 目录（默认 `~/.gemini/bridges/gemini-app-bridge/extension`）。
4. 打开一次 [https://gemini.google.com/app](https://gemini.google.com/app) 确认登录态正常。
5. 点开 Chrome 右上角的 **Gemini App MCP Bridge** 扩展图标，点击 **「读取本地配置」**，确认账号档位为 **Ultra**；后续保持 Chrome 运行即可（零标签页静默通信）。

### 4. 一键挂载到目标 Agent Harness

所有安装命令在修改已有配置文件前都会自动生成带时间戳的 `.bak.<timestamp>` 备份，**无损合并**，绝不覆盖你原有的其他 MCP 服务。

```bash
# Antigravity（写入 ~/.gemini/config/mcp_config.json 与 ~/.gemini/config/skills/gemini-ultra-harness/SKILL.md）
guh install --target antigravity

# Claude Code（无损合并 ~/.claude.json 并写入 ~/.claude/skills/gemini-ultra-harness/SKILL.md）
guh install --target claude-code

# Cursor（无损合并 ~/.cursor/mcp.json 并写入 ~/.cursor/rules/gemini-ultra-harness.mdc）
guh install --target cursor

# Pi（无损合并 ~/.pi/agent/mcp.json [exposure: direct] 并写入 ~/.pi/agent/skills/gemini-ultra-harness/SKILL.md）
guh install --target pi

# 其他任意 MCP 客户端（Windsurf / Cline / Roo Code 等：打印标准 JSON 与通用规则路径）
guh install --target generic

# 一次性全部安装
guh install --target all
```

### 5. 全链路健康自检与 NotebookLM 查询

```bash
# 自检（首次拉起守护进程时可加 --wait-ext 15 等待扩展自动握手）
guh doctor --wait-ext 15

# 可选：列出当前 Google 账号的 NotebookLM ID，用于长期项目绑定
guh notebooks
```

确认 Node、GUH 入口、`gemini-app-bridge` 守护进程、Chrome MV3 扩展连接状态、Neon/Carbon 模型映射以及目标 Harness 配置全部为 `[OK]` 后，重启/重载你的 Harness 即可投入使用。

卸载某个宿主的挂载：

```bash
guh uninstall --target antigravity
```

---

## 日常使用口令速查表

### 对话内自然语言触发（交给 Agent 自动调度）

| 场景 | 档位 | 你只需这样说 | 实际调用的 MCP 工具 |
|---|---|---|---|
| 单文件常规开发 / 跑测试 | **L0 本地** | 正常描述需求 | 本地直接完成，不调插件 |
| 中等模块方案权衡 / 预审 | **L1 Neon** | “用 Neon 碰撞一下 `src/auth/` 的接口设计” | `guh_consult(tier="neon", role="architect", files=[...])` |
| 跨模块架构 / 重构蓝图 | **L2 Carbon** | “请 Carbon 审计 `src/core/` 并给出重构蓝图” | `guh_consult(tier="carbon", role="architect", files=[...])` |
| 连续 2 次排错失败熔断 | **L2 Carbon** | 自动触发，或直接说“切 Carbon 查这个报错根因” | `guh_consult(tier="carbon", role="debugger", files=[...], extraContext=...)` |
| 核心代码提交前严苛审计 | **L2 Carbon** | “提交前让 Carbon 审一下当前 diff 的并发和安全风险” | `guh_consult(tier="carbon", role="auditor", includeGitDiff=true)` |
| 陌生库 / 前沿技术深研 | **L3 Deep Research** | “用 Deep Research 调研 Node 24 Streamable HTTP MCP 最佳实践” | `guh_deep_research(topic=..., tier="carbon"\|"neon", contextFiles=["package.json"])` |
| 升级为长期协作工程 | **双轨记忆** | “把当前项目升级为 guh 长期记忆并自动创建 NotebookLM 知识库” | `guh_memory_init(..., createNotebook=true)`（或传已有 `notebookId`） |
| 归档里程碑自动刷新知识库 | **双轨记忆** | “执行里程碑归档：Phase 1 存储层完成” | `guh_memory_milestone(...)`（自动上传新快照并原子替换旧版 GUH 快照） |

### 终端 CLI 速查

| 命令 | 说明 |
|---|---|
| `guh doctor [--wait-ext <秒>]` | 全链路诊断（Node / Bridge 守护进程 / Chrome 扩展 / 模型档位 / Harness 配置），加 `--json` 输出结构化结果 |
| `guh bridge-setup` | 自动克隆、打入 NotebookLM MV3 自动同步模块、构建并初始化底层桥与 Chrome 扩展配对文件（支持 `--dir` / `--port` / `--auth-user` / `--tier` / `--patch-only` / `--update`） |
| `guh install --target <name>` | 一键挂载 MCP Server 与调度技能/规则（`antigravity` / `claude-code` / `cursor` / `pi` / `generic` / `all`） |
| `guh uninstall --target <name>` | 无损移除目标 Harness 的 MCP 配置与技能/规则文件 |
| `guh notebooks [list\|create\|sources\|upload\|delete-notebook]` | 管理 NotebookLM 笔记本与正式来源（默认 `list`；支持零点击建本、查看来源、上传并替换旧快照） |
| `guh init [dir] --name <name> [--notebook <id> \| --create-notebook]` | 在工作区初始化 `.collab/` 长期双轨记忆目录（加 `--create-notebook` 自动建本并上传初始基线） |
| `guh milestone [dir] --title "<title>" [--no-sync]` | 归档 `ACTIVE_MEMORY.md` 至 `KNOWLEDGE_BASE.md`、自动上传快照并原子替换旧版 GUH 来源，轮换 `sessionKey` |
| `guh mcp` | 直接以 Stdio 模式启动统一 MCP Server |

---

## 常见问题排查

| 现象 | 原因与处理 |
|---|---|
| `guh doctor` 提示扩展未连接（`disconnected`） | 确认 Chrome 已打开；点开 **Gemini App MCP Bridge** 扩展弹窗点击 **「读取本地配置」** 或 **「重连」**，再跑 `guh doctor --wait-ext 15`。 |
| 选了 `tier="carbon"` 却降级到 `Neon` | 扩展弹窗中 **账号档位** 仍为默认的 `Pro`。运行 `guh bridge-setup --tier ultra` 后在扩展弹窗点 **「读取本地配置」**，确认档位切为 `Ultra`。 |
| 提示 `needs_login` 或 `needs_human_verification` | 回到 Chrome 打开 [https://gemini.google.com/app](https://gemini.google.com/app) 完成 Google 登录或人机校验，并在扩展弹窗点 **「一键更新 Token」**。 |
| 本机端口 `17321` 冲突 | 运行 `guh bridge-setup --port <新端口>` 与 `guh install --target <宿主> --port <新端口>`，再在扩展弹窗点 **「读取本地配置」**。 |
| 挂载 NotebookLM 后提示 `0 个来源` | Gemini 网页端只检索 NotebookLM 的正式 **来源（Sources）**，不检索笔记或「复制的文字」生成的只读笔记。请点击 **「+ 添加来源 → 上传文件」** 上传 `.collab/snapshots/milestone-*.md`（或网页链接），待 `guh notebooks` 显示 `>=1 sources` 即可命中。 |

---

## 环境变量（可选）

- `GUH_BRIDGE_DIR`：自定义 `gemini-app-bridge` 仓库路径（默认 `~/.gemini/bridges/gemini-app-bridge`）
- `GUH_BRIDGE_PORT`：自定义底层桥回环端口（默认 `17321`）
- `GUH_TIMEOUT_MS`：自定义单次外脑请示总超时上限（默认 `1200000`，即 20 分钟）
- `GUH_AGY_CONFIG_DIR`：覆盖 Antigravity 全局配置目录（默认 `~/.gemini/config`）
- `PI_CODING_AGENT_DIR`：覆盖 Pi 全局配置目录（默认 `~/.pi/agent`）
- `GUH_NO_AUTO_SERVE=1`：禁止 `guh` 自动拉起底层桥守护进程

---

## 开发与验证

```bash
npm run typecheck
npm run build
npm test
```
