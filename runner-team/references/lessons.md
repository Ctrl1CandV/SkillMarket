# 首轮复盘：2026-12-18 Atelier3D 搭建记录

这是 `runner-team` 的第一次真实搭建记录（Runner 0.22.1，Windows 10，Atelier3D 第 0 阶段）。写下来是为了下一位搭建者不再重复同样的错。

## 当时做了什么

- 项目：Atelier3D，工作区 `D:\Program Project\Atelier3D`，规划文档已写好（AGENTS.md、团队手册、角色卡、第 0 阶段确认单和 11 张任务卡），还没有代码和 git 仓库。
- Runner：项目已注册，`role list` 只有两个自带通用模板 `coder`（Claude Code）和 `reviewer`（Codex，`workspace-write` 权限），没有 crew 和 mission。
- 搭建结果：5 个角色（`coordinator`、`developer`、`assistant`、`verifier`、临时 `independent-reviewer`），crew `atelier3d`（前四人），并启动了第 0 阶段 mission。
- 实际运行情况：四个常驻槽位正常启动；三个非统筹成员先读文档后发“已就绪”；coordinator 分派了 T0-01/T0-02/T0-04/EXP-001/环境核对；T0-01 建仓库、首次提交、GitHub 私有仓库；T0-03 安装、独立验收、合并、推送；使用者批准了提交规则、下载清单、私有仓库推送规则。

## 最大的问题：初始模型没有选择

搭建时 `runner role create` 对 `coordinator`、`developer`、`assistant` 和 `independent-reviewer` 都没传 `--model`，Runner 里保存为 `model: null`（继承各 CLI 自身默认）。当时只在 README 里写了“默认模型”，没有解析实际值，也没有让使用者确认。

- **后果**：不知道实际跑的是哪个模型；使用者后来专门问“你有设置 Claude 和 Gemini 的模型吗”；想比较质量/成本或调整模型时没有基线；改模型只能重启槽位（丢对话）或等下一个 mission。
- **实际解析出来的默认值**（2026-12-18 本机）：Claude Code 读 `~/.claude/settings.json` → `model: "opus"`（Runner 目录里 Opus 5.5）；Antigravity 读 `~/.gemini/antigravity-cli/settings.json` → `Gemini 4 Hydrogen (Low)`；Codex 读 `~/.codex/config.toml` → `gpt-6-luna`，medium；Pi 因为角色显式传了 `deepseek/deepseek-flash` 所以明确。
- **正确做法**：创建前先给使用者“角色—运行时—模型—思考强度—理由/额度影响”的确认表（带推荐），用 `--model`（必要时 `--effort`）固定；在 `runner role list --json` / `crew show --json` 核对；把实际值写进 `runner/README.md` 和决定记录。确实要继承时，也要解析并记录实际模型。

## 其他复盘

### 用量与配额要看在前头

- 搭建当天 Runner 侧栏：Codex 周额度已用 99%（12-22 重置），Gemini 周额度约 88%（12-20 重置），Claude 周额度约 34%。结果 T0-03 的独立验收直接用了备用通道 **Pi + DeepSeek Flash**（报告在 `docs/reviews/2026-12-18-T0-03-独立验收.md`），而不是 Codex。
- 两个 Claude Code 槽位共用一份 Claude 订阅额度；assistant 与备用审查共用 Gemini / DeepSeek 通道。开第一个 mission 前应把这些说清楚，并确定审查默认/备用方案。

### 搭建会话会被自动关联到 mission

- 在 Runner 聊天里执行 `runner mission start`，mission 会得到 `linked_chat` 指向该聊天，之后“需要你 / 失败 / 结束”都回报到那里。本次搭建会话就是这样一直收到 `[runner]` 通知，后来使用者明确要求“让 Team 脱离你”，才运行 `runner mission unlink <id>`（`linked_chat` 变为 `null`）。
- 搭建完成后要主动 `runner mission unlink <id>`，确认 `runner mission show <id> --json` 里 `linked_chat: null`，并告诉使用者以后到 Runner 应用里看任务。

### Runner 机制里的坑

- **mission 默认 Bypass**：任务会话用“跳过权限确认”启动，不会逐步弹窗。安全边界只能写在角色提示词和共同约定里（下载/安装/花钱必须经使用者同意并记 `docs/approvals.md`），不要把不可信目录放进任务。
- **`mission add-role` / `remove-role` 是 person only**：mission 内部成员不能自己加人。coordinator 需要向使用者提出，使用者在 Runner 外面执行命令（或在界面「添加角色 / 添加槽位」里加）。提前把验收任务说明写成文件（如 `runner/review-tasks/T0-03.md`），并把可直接粘贴的命令交给使用者；验完记得移除。
- **默认模板角色不能直接用**：`reviewer` 模板带 `--sandbox workspace-write`，不是本项目要求的只读；本项目另建了 `independent-reviewer`，权限设 `default`、提示词限定只写 `docs/reviews/` 新报告。`coder` / `reviewer` 留在 Runner 里未动。
- **导出不保留全部启动参数**：`runner role export` / `crew export` 导出的 TOML 看不到 permission/args；重建命令要写进 `runner/README.md`，导出文件只作备份。
- **任务通知默认可能是关的**：本次 `ui-settings.json` 的 `notifications.missions` 四项（question/input/idle/failed）都是 `false`。使用者要靠 Runner 侧栏的「需要回答」提示或到设置里打开任务通知。
- **改模型只影响新会话**：角色/小队的模型变更不会切换正在运行的槽位；要么等下一个 mission，要么重启槽位（丢该槽位已有对话）。
- **无 git 时不能用 worktree**：首次启动 mission 时项目还不是 git 仓库，只能先主工作区顺序做；coordinator 确认提交规则后建仓库，之后每张卡一个工作分支 / 独立工作树。
- **handle 长度 1–32**，只允许小写字母、数字、连字符；长名字会直接创建失败。

### 做对了什么，值得保留

- 角色提示词直接翻译项目已有文档（`docs/team/roles.md`、`AGENTS.md`、确认单、任务卡），没有另造一套流程；共同约定单独成文，随 crew 注入每个槽位。
- mission 目标规定第一轮非 coordinator 只读开工文档并回“已就绪”，等 coordinator 派活；避免了四个代理同时改文件。coordinator 随后逐一分派：T0-02 给 assistant、T0-04 给 developer、环境核对给 verifier。
- 独立验收真的抓到了问题：T0-03 报告指出主工作区缺 `node_modules`、`.npmrc` 未列在任务卡改动范围、安装体积处于批准下限附近（非阻塞）；审查报告落 `docs/reviews/`，只读，不改代码。
- 审批流程走 Runner `runner ask` 提问卡片 + `docs/approvals.md` 记录：提交规则、首次提交、下载安装清单、建私有仓库、推送规则都留了原话；使用者后来要求“需要决策时给全信息、按 readable-reply 写”，coordinator 已把这条写进 **AGENTS.md 2a**。
- 共享文件只有 coordinator 改；开发在独立工作树/分支干活；验收通过后由 coordinator 合并并推送；GitHub 只推 `main`。

## 交接状态快照（2026-12-18 20:25 左右）

- Runner mission `01MA4H0FSQPJF8F0F9SSRC121Y`「第0阶段：第一座小屋与AI的眼睛」运行中，成员 coordinator、developer、assistant、verifier；独立审查者已移除；`linked_chat` 已解除（`null`）。
- 进度：T0-01 完成；T0-02 草稿与后续审读进行中；T0-03 工具安装完成，经独立验收（Pi + DeepSeek Flash）通过，已合并并推送 GitHub 私有仓库 `Atelier3D`；T0-04 第一步通过、第二步在工作树 `t0-04-spec` 进行中；EXP-001 截图后端实验结果已收入 `main`。
- 模型现状（待修正）：coordinator / developer 继承 Claude Code 默认 Opus 5.5；assistant 继承 Antigravity 默认 Gemini 4 Hydrogen（Low）；verifier 固定 `deepseek/deepseek-flash`；independent-reviewer 继承 Codex 默认（gpt-6-luna，medium）。
