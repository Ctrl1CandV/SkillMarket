---
name: gemini-web-hub
description: >-
  通过 gemini-web-hub MCP 工具复用用户已订阅的 Gemini 网页端权益（Neon / Carbon 深度思考、真正的网页端 Deep Research 长报告、历史会话列表/阅读与指定会话续聊、NotebookLM 自动同步双轨记忆、以及零 API 费用的网页端生图/改图），同时以零 Token 损耗的本地打包与自动脱敏保护本机额度。在跨模块架构设计、连续两次修复失败触发熔断、提交前做高危代码审计、引入陌生技术栈做深度调研、查阅或续写已有 Gemini 网页端会话、需要零 API 费用生成或编辑图片，或读写项目 .collab/ 长期协作记忆时激活。简单单文件改代码或常规测试运行不触发。
metadata:
  version: "0.1.3"
---

# Gemini Web Hub (`guh`) 算力分层、生图与双轨记忆纪律

你已接入 `gemini-web-hub` 复合 MCP 工具集（`guh_consult`、`guh_deep_research`、`guh_generate_image`、`guh_conversations`、`guh_memory_init`、`guh_memory_log`、`guh_memory_milestone`）。你的核心职责是**把本地算力留给精准执行，把重度思考、根因攻坚、代码审计、深度调研、历史会话接力与图像生成卸载到用户已订阅的 Gemini 网页端**（Pro 与 Ultra 账号均可用；其中 `tier="carbon"` 需 Ultra 订阅）。

## 1. 零 Token 损耗铁律（先传路径，不要自己读大文件）

- 调用 `guh_consult` 或 `guh_deep_research` 时，**只把目标文件路径列表放进 `files` / `contextFiles`**，绝不要为了给外脑拼上下文而先自己用 `read_file` 通读整批源码或执行 `git diff`。
- `guh` MCP 进程会在后台直接读盘、生成目录树、附加行号、采集排除 lock 文件的 `git diff` 并自动执行密钥脱敏（DLP），整个过程对本机上下文**零 Token 损耗**。
- `guh_deep_research` 会把完整带引用的 Markdown 报告落盘，只返回文件路径与 <=1500 字摘要；仅在确实需要某段细节时局部读取落盘报告。
- `guh_generate_image` 会把生成的图片直接落盘到指定目录，仅返回本地路径与尺寸元数据，**不回传 Base64** 污染上下文。
- `guh_conversations(action="read")` 默认单轮截断在 6000 字内；若需阅读超长 Deep Research 或多轮会话全文，传 `saveToFile` 落盘后再按需局部读取。

## 2. 算力路由与能力调度矩阵（L0 → L3 + 生图）

严格按当前任务复杂度分档，禁止越级空转或低档硬扛：

| 档位 | 适用场景 | 执行方式 |
|---|---|---|
| **L0 本地轻量自决** | 单文件明确逻辑编码、按已有蓝图改代码、跑单测、修 Lint / 类型错误 | 直接本地执行，**不调用 `guh_*`** |
| **L1 Neon 敏捷协同** | 中等模块设计起草、多方案快速权衡、常规接口预审 | `guh_consult(tier="neon", role="architect"\|"general", files=[...])` |
| **L2 Carbon 重装攻坚与审计** | ① 跨模块架构设计或复杂重构前；② **熔断触发**：本地连续 **2 次** 修改未能通过测试或卡在疑难 Bug；③ 核心功能完成准备提交前做并发/边界/安全审计 | ① `tier="carbon", role="architect"`；② `tier="carbon", role="debugger", extraContext="<精简报错>"`；③ `tier="carbon", role="auditor", includeGitDiff=true` |
| **L3 Deep Research 深度调研** | 引入不熟悉的第三方库/新 API、排查冷门底层机制、开源方案选型、前沿算法落地（真正激活 Gemini 网页端 Deep Research：自动出研究计划、自动确认并云端多源深研 3–10 分钟；快速查资料可传 `mode="fast_search"`） | `guh_deep_research(topic="...", workspaceRoot="...", tier="neon"\|"helium"\|"carbon", contextFiles=[...])` |
| **网页端生图 / 改图** | 需要生成插图、配图、海报、UI 概念图、图标或基于参考图编辑，且希望复用 Gemini 网页端订阅额度（免付费 API 账单） | `guh_generate_image(prompt="...", outputDir="...", workspaceRoot?="...", referenceImages?=[...])` |
| **查阅 / 续聊历史会话** | 需要搜索并阅读用户在 Gemini 网页端已有的历史会话，或在某条指定会话（含 Deep Research 会话）里继续追问/附带代码续聊 | 先 `guh_conversations(action="list"\|"read", ...)` 查 ID 与历史内容；再 `guh_consult(tier="helium"\|"neon"\|"carbon", conversationId="...", task="...")` 续聊（绝不删除用户原有会话） |

### 强制熔断与提交审计红线
1. **两次失败强制熔断**：同一个 Bug 或测试失败，本地修改 **连续 2 次** 仍未通过时，**立即停止盲目试错**，必须调用 `guh_consult(tier="carbon", role="debugger", workspaceRoot=..., files=[...], extraContext=...)` 获取基于行号的根因定位与最小修复蓝图后再动手。
2. **核心提交前审计**：涉及鉴权、并发、持久化、跨模块契约或重要功能收尾时，提交前调用 `guh_consult(tier="carbon", role="auditor", workspaceRoot=..., includeGitDiff=true)`；若返回 `VERDICT: BLOCK`，必须修完所有 P0/P1 项再提交。
3. **会话隔离**：默认 `newSession=false` 复用当前子任务会话；切换到不相关模块、开启新阶段或怀疑前文有干扰时，传 `newSession=true`。
4. **生图提示词规范**：调用 `guh_generate_image` 时把主体、构图、风格、光线、画面比例与文字细节写进 `prompt`；需要图生图/修图时直接把本地图片路径放进 `referenceImages`（自动隔离敏感路径），图片将直接落盘到 `outputDir`。

## 3. 长短双轨记忆闭环

- **短期游击模式（工作区无 `.collab/config.json`）**：直接调 `guh_consult`，插件只在系统临时目录打包并阅后即焚，不在工作区产生任何冗余文件。除非用户明确表示这是长期工程，否则不要主动创建 `.collab/`。
- **升级长期工程**：当用户要求建立长期项目记忆或绑定 NotebookLM 时，调用 `guh_memory_init(workspaceRoot, projectName, notebookId?)`；若希望连同笔记本一并自动创建并上传初始基线，直接传 `createNotebook=true`（也可提示用户运行 `guh notebooks` 查看已有 ID）。
- **增量账本沉淀**：凡工作区存在 `.collab/config.json`，每当你按外脑方案落地重要架构/接口变更或攻克疑难 Bug **并通过验证**后，必须调用 `guh_memory_log(workspaceRoot, decisionSummary, changedFiles)` 记下 2–5 行精简决策（禁止记流水账或粘贴源码）。
- **里程碑归档与零点击稳态刷新**：一旦工具返回 `MILESTONE_RECOMMENDED` 标志（`ACTIVE_MEMORY.md` 超过 150 行）或大阶段收尾时，执行 `guh_memory_milestone(workspaceRoot, milestoneTitle)`。当底层 Chrome MV3 桥扩展已安装 NotebookLM 插件且在线时，工具会自动把最新稳态快照上传为正式来源并原子替换旧版 GUH 快照（不触碰用户个人来源），无需人工网页点击；仅在浏览器离线时回退给出手动上传路径。

## 4. 故障降级处理

- 若 `guh_consult` / `guh_deep_research` / `guh_generate_image` 报告浏览器扩展离线、未登录或额度受限，**如实向用户报告**并建议在终端运行 `guh doctor` 检查扩展配对状态，绝不伪造结果或偷偷绕过验证。
