# Gemini Web Hub (`guh`) 0.1.3

面向 **Antigravity**、**Claude Code**、**Cursor**、**Pi** 及任意支持 MCP 的编码代理（Agent Harness）的**跨平台 Gemini 网页端能力枢纽**（深度思考 · 深度调研 · NotebookLM 自动双轨记忆 · 网页端生图）。

复用用户已订阅的 **Gemini 网页端权益**（Pro 与 Ultra 账号均适用；其中 Carbon 需 Ultra 订阅），把复杂架构设计、疑难 Bug 根因诊断、提交前严苛审计、Deep Research 深度调研以及**免付费 API 账单的图像生成/参考图编辑**卸载到浏览器端，通过本地直读打包、自动 DLP 脱敏和长短双轨记忆，把本机上下文损耗与 API 开销压到最低。

---

## 核心架构

- **Layer 3 — 统一复合 MCP Server (`src/mcp/`)**：暴露 7 个高语义工具（`guh_consult`、`guh_deep_research`、`guh_generate_image`、`guh_conversations`、`guh_memory_init`、`guh_memory_log`、`guh_memory_milestone`），支持长达 20 分钟（1200s）的异步轮询与 `notifications/progress` 心跳保活。
- **Layer 2 — 本地零损耗打包与双轨记忆引擎 (`src/core/`)**：
  - `packer.ts` + `sanitizer.ts`：MCP 进程本地直读磁盘生成受限深度目录树、带行号源码、排除巨型 lock 文件的 `git diff HEAD`，自动拦截 `.env` / 私钥文件并正则脱敏 API Key、Token、JWT 与数据库连接串密码。
  - `memory.ts`：**短期无痕游击模式**（无 `.collab/config.json` 时仅在系统 `os.tmpdir()` 临时打包并阅后即焚，工作区零残留）与 **长期双轨演进模式**（NotebookLM 稳态基线 + `.collab/ACTIVE_MEMORY.md` 150 行阈值热增量 + `.collab/KNOWLEDGE_BASE.md` 里程碑归档与 `sessionKey` 轮换）。
- **Layer 1 — 真实 Chrome MV3 扩展桥与 NotebookLM 同源自动同步 (`src/transport/` & `bridge-addon/`)**：复用 [`nariahlamb/gemini-app-bridge`](https://github.com/nariahlamb/gemini-app-bridge)（MIT）的本地回环守护进程（`http://127.0.0.1:17321/mcp` + Bearer Token + Chrome MV3 真实登录态），支持 `create_image` 原生落盘生图，并由 `guh bridge-setup` 自动打入零依赖 MV3 NotebookLM 扩展模块（`bridge-addon/guh-notebooklm.js` + `guh-nlm.ts`），实现冷启动自动拉起守护进程与**全程零点击同源上传/原子替换 NotebookLM 稳态快照**，严禁纯 Cookie 裸协议逆向。

> **多模态能力边界说明**：当前底层 `gemini-app-bridge` 原生支持文本深度推理（Neon / Carbon）、Deep Research、NotebookLM 与 **图像生成/编辑（`create_image`）**；视频（Veo）与音乐（Lyria）暂未由底层桥接协议暴露。

---

## 快速安装（任意新电脑 / 多 Harness 通用）

环境要求：**Node.js 20+**（推荐 Node 24+）、**Git**、**Google Chrome 116+**（已登录 Gemini 网页端账号）。

### 1. 构建并全局注册 `guh` CLI

```bash
cd plugins/gemini-web-hub
npm install
npm run build
npm link
guh --version
```

> **从 v0.1.0（`gemini-ultra-harness`）升级的用户**：执行 `npm unlink -g gemini-ultra-harness`（若曾全局链接），再在 `plugins/gemini-web-hub` 中执行 `npm link --force` 与 `guh install --target <宿主>`，安装器会自动备份并清理旧版 `gemini-ultra-harness` MCP 键与技能/规则文件，无需手动清理。

### 2. 一键初始化底层 Chrome MV3 扩展桥

如果本机尚未安装 `gemini-app-bridge`，直接执行：

```bash
guh bridge-setup
```

该命令会自动将 `nariahlamb/gemini-app-bridge` 克隆至 `~/.gemini/bridges/gemini-app-bridge`、安装依赖、**自动打入 GUH 的 Chrome MV3 NotebookLM 同源自动上传扩展模块**、编译，生成本机回环鉴权配置（Windows 位于 `%LOCALAPPDATA%\gemini-app-mcp\bridge.json`）与扩展配对文件 `extension/local-config.json`（默认写入 `accountTier: "ultra"`；Pro 账号可传 `--tier pro` 或 `--tier auto`），并**自动配置系统登录自启**（Windows 启动文件夹无黑框 `.lnk` / macOS LaunchAgent / Linux systemd user，如不需要可传 `--no-autostart`）。已安装过旧版桥的用户可直接运行 `guh bridge-setup --patch-only` 或 `guh autostart install` 无损启用防重启断连。

### 3. 在 Chrome 中加载并配对扩展（一次性）

1. 在已登录 Gemini 的 Chrome 中打开 `chrome://extensions`。
2. 开启右上角 **开发者模式（Developer mode）**。
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择 `guh bridge-setup` 输出的 `extension/` 目录（默认 `~/.gemini/bridges/gemini-app-bridge/extension`）。
4. 打开一次 [https://gemini.google.com/app](https://gemini.google.com/app) 确认登录态正常。
5. 点开 Chrome 右上角的 **Gemini App MCP Bridge** 扩展图标，点击 **「读取本地配置」**，确认账号档位与你的订阅匹配（Ultra 或 Pro）；后续保持 Chrome 运行即可（零标签页静默通信）。

### 4. 一键挂载到目标 Agent Harness

所有安装命令在修改已有配置文件前都会自动生成带时间戳的 `.bak.<timestamp>` 备份，**无损合并**，绝不覆盖你原有的其他 MCP 服务。

```bash
# Antigravity（写入 ~/.gemini/config/mcp_config.json 与 ~/.gemini/config/skills/gemini-web-hub/SKILL.md）
guh install --target antigravity

# Claude Code（无损合并 ~/.claude.json 并写入 ~/.claude/skills/gemini-web-hub/SKILL.md）
guh install --target claude-code

# Cursor（无损合并 ~/.cursor/mcp.json 并写入 ~/.cursor/rules/gemini-web-hub.mdc）
guh install --target cursor

# Pi（无损合并 ~/.pi/agent/mcp.json [exposure: direct] 并写入 ~/.pi/agent/skills/gemini-web-hub/SKILL.md）
guh install --target pi

# 其他任意 MCP 客户端（Windsurf / Cline / Roo Code 等：打印标准 JSON 与通用规则路径）
guh install --target generic

# 一次性全部安装
guh install --target all
```

### 5. 全链路健康自检与快速体验

```bash
# 自检（首次拉起守护进程时可加 --wait-ext 15 等待扩展自动握手）
guh doctor --wait-ext 15

# 可选：列出当前 Google 账号的 NotebookLM ID，用于长期项目绑定
guh notebooks

# 可选：直接通过终端使用 Gemini 网页端生图并落盘
guh image "Minimalist isometric architecture diagram on dark slate" --out ./assets
```

确认 Node、GUH 入口、`gemini-app-bridge` 守护进程、Chrome MV3 扩展连接状态、模型映射以及目标 Harness 配置全部为 `[OK]` 后，重启/重载你的 Harness 即可投入使用。

卸载某个宿主的挂载：

```bash
guh uninstall --target antigravity
```

---

## 日常使用口令速查表

### 对话内自然语言触发（交给 Agent 自动调度）

| 场景 | 档位 / 能力 | 你只需这样说 | 实际调用的 MCP 工具 |
|---|---|---|---|
| 单文件常规开发 / 跑测试 | **L0 本地** | 正常描述需求 | 本地直接完成，不调插件 |
| 中等模块方案权衡 / 预审 | **L1 Neon** | “用 Neon 碰撞一下 `src/auth/` 的接口设计” | `guh_consult(tier="neon", role="architect", files=[...])` |
| 跨模块架构 / 重构蓝图 | **L2 Carbon** | “请 Carbon 审计 `src/core/` 并给出重构蓝图” | `guh_consult(tier="carbon", role="architect", files=[...])` |
| 连续 2 次排错失败熔断 | **L2 Carbon** | 自动触发，或直接说“切 Carbon 查这个报错根因” | `guh_consult(tier="carbon", role="debugger", files=[...], extraContext=...)` |
| 核心代码提交前严苛审计 | **L2 Carbon** | “提交前让 Carbon 审一下当前 diff 的并发和安全风险” | `guh_consult(tier="carbon", role="auditor", includeGitDiff=true)` |
| 陌生库 / 前沿技术深研 | **L3 Deep Research** | “用 Deep Research 调研 Node 24 Streamable HTTP MCP 最佳实践” | `guh_deep_research(topic=..., tier="neon"\|"helium"\|"carbon", mode="deep_research"\|"fast_search", contextFiles=["package.json"])`（默认真正触发网页端 Deep Research 计划确认与云端长报告） |
| 零 API 费用生图 / 改图 | **网页端生图** | “用 Gemini 网页端画一张深色极简架构海报存到 `docs/assets`” | `guh_generate_image(prompt=..., outputDir="docs/assets", referenceImages?=[...])` |
| 读历史会话 / 指定会话续聊 | **会话接力** | “帮我找 Gemini 里讨论架构的那个会话，读一下最后两轮，再在里面继续问 XXX” | `guh_conversations(action="list"\|"read", ...)` → `guh_consult(tier="helium"\|"neon"\|"carbon", conversationId="...", task="...")` |
| 升级为长期协作工程 | **双轨记忆** | “把当前项目升级为 guh 长期记忆并自动创建 NotebookLM 知识库” | `guh_memory_init(..., createNotebook=true)`（或传已有 `notebookId`） |
| 归档里程碑自动刷新知识库 | **双轨记忆** | “执行里程碑归档：Phase 1 存储层完成” | `guh_memory_milestone(...)`（自动上传新快照并原子替换旧版 GUH 快照） |

### 终端 CLI 速查

| 命令 | 说明 |
|---|---|
| `guh doctor [--wait-ext <秒>]` | 全链路诊断（Node / Bridge 守护进程 / 开机自启 / Chrome 扩展 / 模型档位 / Harness 配置），加 `--json` 输出结构化结果 |
| `guh bridge-setup` | 自动克隆、打入 NotebookLM MV3 自动同步模块、构建、配置系统登录自启并初始化 Chrome 扩展配对文件（支持 `--dir` / `--port` / `--auth-user` / `--tier` / `--patch-only` / `--update` / `--no-autostart`） |
| `guh autostart [install\|uninstall\|status]` | 管理底层桥系统登录自启（Windows 无黑框启动项 / macOS LaunchAgent / Linux systemd user），配合 MCP 启动异步预拉起，重启电脑或重启任意 Harness 均免手动重连 |
| `guh install --target <name>` | 一键挂载 MCP Server 与调度技能/规则（`antigravity` / `claude-code` / `cursor` / `pi` / `generic` / `all`），自动迁移旧版 `gemini-ultra-harness` 配置 |
| `guh uninstall --target <name>` | 无损移除目标 Harness 的 MCP 配置与技能/规则文件 |
| `guh image "<prompt>" [--out <dir>] [--ref <imgPath>]` | 复用 Gemini 网页端权益生成或编辑图片并直接落盘（支持多次 `--ref`、`--model`、`--auth-user`、`--json`） |
| `guh chats [list\|read] [idOrUrl]` | 零标签页列出/搜索 Gemini 网页端历史会话，或读取指定会话最近 N 轮（支持 `--query` / `--turns` / `--save <md>` / `--json`） |
| `guh notebooks [list\|create\|sources\|upload\|delete-notebook]` | 管理 NotebookLM 笔记本与正式来源（默认 `list`；支持零点击建本、查看来源、上传并替换旧快照） |
| `guh init [dir] --name <name> [--notebook <id> \| --create-notebook]` | 在工作区初始化 `.collab/` 长期双轨记忆目录（加 `--create-notebook` 自动建本并上传初始基线） |
| `guh milestone [dir] --title "<title>" [--no-sync]` | 归档 `ACTIVE_MEMORY.md` 至 `KNOWLEDGE_BASE.md`、自动上传快照并原子替换旧版 GUH 来源，轮换 `sessionKey` |
| `guh mcp` | 直接以 Stdio 模式启动统一 MCP Server |

---

## 常见问题排查

| 现象 | 原因与处理 |
|---|---|
| 重启电脑后扩展显示连不上 `127.0.0.1:17321` | 运行一次 `guh autostart install` 启用系统登录自启；同时 0.1.2+ 的 MCP Server 启动时也会自动异步预拉起本地桥（跨进程锁防并发冲突），不再等首次调工具才拉起。 |
| `guh doctor` 提示扩展未连接（`disconnected`） | 确认 Chrome 已打开；点开 **Gemini App MCP Bridge** 扩展弹窗点击 **「读取本地配置」** 或 **「重连」**，再跑 `guh doctor --wait-ext 15`。 |
| Ultra 账号选了 `tier="carbon"` 却降级到 `Neon` | 扩展弹窗中 **账号档位** 仍为默认的 `Pro`。运行 `guh bridge-setup --tier ultra` 后在扩展弹窗点 **「读取本地配置」**，确认档位切为 `Ultra`。 |
| 提示 `needs_login` 或 `needs_human_verification` | 回到 Chrome 打开 [https://gemini.google.com/app](https://gemini.google.com/app) 完成 Google 登录或人机校验，并在扩展弹窗点 **「一键更新 Token」**。 |
| 本机端口 `17321` 冲突 | 运行 `guh bridge-setup --port <新端口>` 与 `guh install --target <宿主> --port <新端口>`，再在扩展弹窗点 **「读取本地配置」**。 |
| 挂载 NotebookLM 后提示 `0 个来源` | Gemini 网页端只检索 NotebookLM 的正式 **来源（Sources）**，不检索笔记或「复制的文字」生成的只读笔记。优先使用 `guh_memory_milestone` 自动上传；若手动操作，请点 **「+ 添加来源 → 上传文件」** 上传 `.collab/snapshots/milestone-*.md`，待 `guh notebooks` 显示 `>=1 sources` 即可命中。 |

---

## 环境变量（可选）

- `GUH_BRIDGE_DIR`：自定义 `gemini-app-bridge` 仓库路径（默认 `~/.gemini/bridges/gemini-app-bridge`）
- `GUH_BRIDGE_PORT`：自定义底层桥回环端口（默认 `17321`）
- `GUH_TIMEOUT_MS`：自定义单次外脑请示总超时上限（默认 `1200000`，即 20 分钟）
- `GUH_AGY_CONFIG_DIR`：覆盖 Antigravity 全局配置目录（默认 `~/.gemini/config`）
- `PI_CODING_AGENT_DIR`：覆盖 Pi 全局配置目录（默认 `~/.pi/agent`）
- `GUH_NO_AUTO_SERVE=1`：禁止 `guh` 自动拉起底层桥守护进程
- `GUH_LAZY_BRIDGE=1`：关闭 MCP 启动时的异步预拉起（退回仅在首次调用 `guh_*` 时懒拉起）

---

## 开发与验证

```bash
npm run typecheck
npm run build
npm test
```
