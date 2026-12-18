---
name: runner-team
description: 用 Runner 搭建、接手并推进多模型常驻团队。先盘点项目文档与 Runner 现有角色/小队/任务，显式选定并记录每个角色的运行时、模型和思考强度，写角色提示词和共同约定，建 crew、开 mission，再交给使用者并从搭建会话脱钩。用于“用 Runner 组一个 AI 团队”“让 Claude、GPT、Gemini 分工推进这个项目”“按 Runner 搭 crew 和 mission”“接手现有 Runner 团队继续推进”等请求。
metadata:
  version: "0.1.0"
---

# Runner 多模型团队搭建与推进

把项目文档里已经写好的角色分工，落成 Runner 里能持续推进的 role / crew / mission。搭建进程负责盘点、定配置、写提示词、建队、验证、交接；搭好后团队由使用者通过 Runner 直接指挥，搭建进程不再常驻。

先读 Runner 自带的 `runner` 技能或运行 `runner help agents`，命令细节以它为准；本技能只管项目团队怎么组、模型怎么定、提示词怎么写、怎么交接和避坑。

## 先记住三条硬教训

1. **每个角色的模型必须显式选定并记录。** `runner role create/update` 不传 `--model` 等于继承该 CLI 的默认设置，Runner 里 `model` 是 `null`。实际跑的是哪个模型会随 CLI 设置改变，事后说不清，想换只能重启槽位。创建前先给使用者一张“角色—运行时—模型—思考强度—理由”的确认表（带推荐），确认后用 `--model`（必要时 `--effort`）钉死，核对 `role list --json` / `crew show --json`，把实际值写进 `runner/README.md` 和决定记录。确实要继承时，也要解析并记下实际值。
2. **Runner 的 mission 以“跳过权限确认”（Bypass）模式启动**， Agent 不会逐步弹窗请示。下载、安装、花钱、提交/推送、改写历史、删除这类红线必须写进角色提示词和 crew 共同约定，由 coordinator 用 `runner ask` 请使用者批准并记录（如 `docs/approvals.md`）；不要把不可信目录放进 mission。
3. **搭建会话和团队要脱钩。** 在 Runner 聊天里启动 mission 会自动把该聊天设为 `linked_chat`，之后“需要你 / 失败 / 结束”会回报到那里。交接完成后运行 `runner mission unlink <mission>`，确认 `linked_chat: null`，告诉使用者到 Runner 应用里看任务。搭建进程不是团队的常驻成员。

动手前先读 [首轮复盘](references/lessons.md)；角色提示词、共同约定、mission 目标和审查任务模板见 [角色与模板](references/role-prompts.md)。

## 第 0 步：盘点，不假设空白

项目侧：读 `AGENTS.md`、`README.md`、`docs/STATUS.md`、`docs/team/README.md`、`docs/team/roles.md`、当前阶段确认单（`docs/briefs/`）、任务清单（`docs/tasks/`）、`docs/approvals.md`、`docs/decisions/`、`docs/pitfalls.md`；已有 `runner/` 目录（README、角色提示词、crew 约定、mission 目标、review-tasks）。项目文档里的角色卡和约定优先复用，不要另造一套平行规则。

Runner 侧（只读）：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 看已有 handle、runtime、model、effort 和正在运行的 mission；默认模板 `coder` / `reviewer` 通常是可写权限的通用角色，不属于项目团队，不要直接混用。
- 看 Runner 侧栏（或用量状态）的订阅额度：Claude Code、Codex、Antigravity 的 5 小时 / 周用量。额度接近上限（例如 Codex 周额度 99%）时，提前定好独立审查的备用通道。
- 已有小队/运行中的 mission 时不要重建、不要开重复 mission；核对模型与槽位是否需要更新，再接手推进。已启动的槽位改模型只对以后新建的会话生效。

## 第 1 步：定角色、运行时和模型（先请使用者确认）

默认常驻四人，按项目实际角色卡调整：

| 槽位 / 角色 | 运行时 | 模型 | 定位 |
|---|---|---|---|
| `coordinator` | `claude-code` | 显式选（例：`opus`） | 统筹兼主开发，使用者唯一直接对话对象；派活、日常把关、维护共享文件 |
| `developer` | `claude-code` | 显式选（例：`opus` 或 `sonnet`） | 按任务卡实现、自测、留证据，不改共享文件 |
| `assistant` | `antigravity` | 显式选 Gemini 模型与 effort | 调研盘点、第二视角、视觉评审、素材；只写新报告 |
| `verifier` | `pi` | `deepseek/deepseek-flash` | 简单验证和快速一次性执行；不接正式功能 |
| `independent-reviewer`（临时） | 优先 `codex`；额度耗尽时 `pi` + `deepseek/deepseek-flash` | 用 codex 也要显式选或记下实际默认 | 只读独立验收，不在常驻 crew；验完移除 |

- 模型值以当前 Runner 版本的模型列表为准（Runner 界面模型选择器，或运行时自己的 `pi --list-models` 等；2026-12-18 的实测值：Claude Code 有 `opus` / `sonnet` / `haiku` / `fable`，Antigravity 有 `gemini-4-neon` / `gemini-4-carbon` / `gemini-4-hydrogen` 等，Pi 为 `deepseek/deepseek-flash`）。Claude Code 的默认值读 `~/.claude/settings.json`；Antigravity 的默认读它自己的 settings（当时是 `Gemini 4 Hydrogen (Low)`）。**不要依赖默认，要钉死。**
- 把选择做成一张简表给使用者确认：角色、运行时、模型、思考强度、理由和对订阅额度的影响；先给推荐方案，附一句理由，允许他改；一次最多 4 个问题。确认结果写进决定记录。
- 订阅额度是共享的：两个 claude-code 槽位共用 Claude 额度；assistant 和审查备用共享 Gemini / DeepSeek 通道；codex 审查用 ChatGPT 额度。

## 第 2 步：写项目侧文本（可复现、可重建）

在项目 `runner/` 下写；已存在则更新，不覆盖无关内容：

- `runner/roles/<handle>.md`：五个角色的系统提示词（模板见参考文件）。每份包含：开工必读文档顺序、职责、边界红线、Runner 消息礼仪（收到 `[inbox]` 先 `runner msg read`、不轮询、完成时 `runner msg post` 结果与证据）、共享文件只读、使用者沟通要求（外行话 + 推荐答案、详细信息、readable-reply）。
- `runner/crew-conventions.md`：全队共同约定——文件为准；消息只做通知，交接/决定/验收落文件；共享文件只有 coordinator 改；仅使用者能批准下载、安装、花钱、提交/推送；证据目录与大小限制；隐私；Bypass 提示；临时独立审查流程。
- `runner/README.md`：角色表（handle、显示名、运行时、**具体模型和 effort**）、crew 槽位、完整重建命令（`runner role create ... --model ... --prompt-file ...`）、临时加/删审查者命令、导出备份命令、注意事项（Bypass、person-only、worktree 前提）。
- `docs/decisions/NNNN-Runner团队搭建.md`：记录角色、模型、独立审查方案、风险；`docs/decisions/README.md` 索引由主开发（coordinator）补，搭建进程不改共享索引。
- 若项目尚无 git：先按项目规则初始化并确认提交/推送规则；没有 git 仓库时 mission 用不了 worktree，先在主工作区顺序做。

导出备份：`runner crew export <crew> -o runner/<crew>.crew.toml`、`runner role export independent-reviewer -o runner/roles/independent-reviewer.role.toml`。注意导出文件可能不保留 permission/args 等启动参数，**重建以 README 里的命令为准**，导出只作备份。

## 第 3 步：在 Runner 建角色和 crew，并核对

```sh
runner role create coordinator --name "统筹者" --runtime claude-code --model <model> --permission accept_edits --prompt-file runner/roles/coordinator.md
runner role create developer --name "开发者" --runtime claude-code --model <model> --permission accept_edits --prompt-file runner/roles/developer.md
runner role create assistant --name "协助者" --runtime antigravity --model <model> --effort <effort> --permission default --prompt-file runner/roles/assistant.md
runner role create verifier --name "快速验证者" --runtime pi --model deepseek/deepseek-flash --permission accept_edits --prompt-file runner/roles/verifier.md
runner role create independent-reviewer --name "独立审查" --runtime codex --model <model-or-omit> --permission default --prompt-file runner/roles/independent-reviewer.md
runner crew create <crew> --conventions-file runner/crew-conventions.md
runner crew add <crew> coordinator    # 依次再加 developer、assistant、verifier
```

- 已有角色用 `runner role update` 补/改模型和提示词；已有 crew 用 `runner crew set <crew> <handle> --model <model>` 设槽位覆盖。`--model ""` 会清空成继承，别误用。
- 核对：`runner role list --json` 里每个项目角色的 `model` 非空（或有意识继承且已记录）；`runner crew show <crew> --json` 看槽位和覆盖；`runner role export` / `runner crew export` 到仓库备份。
- handle 长度 1–32（超过直接报错），用短小写名，避开默认的 `coder` / `reviewer`；重名会失败。`mission add-role` 时 `--runtime` / `--model` 可以覆盖角色本身（备用审查就是用这个）。

## 第 4 步：写 mission 目标并启动

目标文件（如 `runner/missions/<阶段>.md`）必须写清：

- 阶段目标与依据文件（确认单、任务清单）；
- 第一轮规则：**coordinator 读文档并按任务清单推进；其他成员第一轮只读开工必读文档，然后向 coordinator 发一条“已就绪”（读了什么、有什么阻塞、未改任何文件），等 coordinator 的正式任务；禁止自行改文件。** Coordinator 收到汇报后逐一分派，不一次性把所有任务丢出去；
- 起步顺序与依赖；不要越阶段；审批与证据要求；共享文件归属；临时独立审查流程。

启动：

```sh
runner mission start --crew <crew> --title "<阶段：标题>" --goal-file runner/missions/<阶段>.md --project <project> --json
```

- 没有 git 仓库时不要加 `--worktree`；不要用 `--no-report` 代替脱钩。
- 验证：`runner mission show <id> --json` 看 `live_session_count`、`crashed_session_count: 0`、`warnings: []`、每个 session 的 runtime/model；稍后 `runner mission feed <id> --types message --limit 20 --json` 看“已就绪”和 coordinator 派活。不要开轮询或看门循环，等一小会儿看一眼即可。
- **交接脱钩**：若在 Runner 聊天里启动，mission 的 `linked_chat` 会指向该聊天。运行 `runner mission unlink <id>`，再用 `runner mission show <id> --json` 确认 `linked_chat` 为 `null`；告诉使用者 mission ID、已解除关联、以后在 Runner 应用左侧「项目 / 任务」里看，需要他时看“需要回答”标记。

## 第 5 步：教使用者怎么在 Runner 里操作

用外行话给一份简短说明（中文界面文案）：

- 左侧「项目」→ 项目名，或「任务」→ mission 标题；里面看动态、成员槽位、终端、文件和改动。
- 和 coordinator 说话：在任务动态底部输入框写 `@coordinator ...` 发送；不要另外从“角色”页面开聊天（那是另一个会话，不共享任务上下文）。
- 统筹者用 `runner ask` 提问时，出现「需要回答 / 向你提问」：点选项或写回答。Runner 的任务系统通知默认可能是关的，提醒看侧栏或到设置里打开任务通知。
- 下载、安装、花钱、提交规则、建远程仓库/推送、改写历史：只由使用者批准，coordinator 记录到 `docs/approvals.md`；任务里的代理以 Bypass 运行，不会逐步弹窗，别等弹窗。
- 临时加独立审查者：coordinator 会准备 `runner/review-tasks/<任务>.md` 并请使用者从外部加。命令（或界面「添加角色 / 添加槽位」选 independent-reviewer 并填工作内容）：
  `runner mission add-role <mission前缀> independent-reviewer --task-file "…\runner\review-tasks\<任务>.md"`
  额度不够时加 `--runtime pi --model deepseek/deepseek-flash`；审完 `runner mission remove-role <mission前缀> independent-reviewer`。
- 停止 / 恢复 / 重新启动槽位：停止会中断当前轮；重启槽位会丢该槽位对话；改角色/模型只对新建会话生效，运行中的 mission 要重启对应槽位或等下一个 mission。
- 模型与额度：Runner 侧栏看 Claude Code / Codex / Antigravity 用量；提醒临界值和重置时间。

## 第 6 步：接手已有团队（模式 B）

如果项目已经有 Runner 角色、crew 和运行中的 mission：

1. 先 `runner mission show <id> --json` 和 `runner mission feed <id> --types message --limit 20 --json`，看阶段、各槽位状态、待回答的问题和最近交接；再看 `docs/STATUS.md`。
2. 不重建、不开第二个 mission、不重启槽位，除非使用者要求。把现状用 readable-reply 汇报给使用者，并告诉他现在能做什么（回答问题、批准、看进度）。
3. 若发现 `model: null` 的继承角色（首轮搭建留下的常见问题）：先解析当前实际模型并告诉使用者，给出推荐模型表，经他确认后用 `runner role update` / `runner crew set` 固定；说明运行中的 mission 要等下一个 mission 或重启槽位才生效（重启丢对话）。
4. 若使用者让你继续推进：只通过 Runner 给 coordinator 发消息或回答其提问，不直接改团队正在维护的共享文件（`docs/tasks/`、`docs/STATUS.md`、`docs/experience/`、`docs/decisions/README.md`、`docs/approvals.md`、`docs/costs.md`）。
5. 若你只是搭建/交接进程：完成第 4 步的 `unlink`，说明团队已独立，后续由使用者直接与 coordinator 在 Runner 里交互。

## 第 7 步：交付前检查

- [ ] 每个角色 runtime、model、effort 都已显式选定并在 Runner 里核对，写进 `runner/README.md` 与决定记录；没有意外的 `model: null`。
- [ ] 已看订阅用量并定了独立审查的默认/备用（如 Codex 额度不足 → Pi + DeepSeek Flash）。
- [ ] 角色提示词引用项目自己的文档与门槛；共享文件单一写者；只读角色只写新报告。
- [ ] mission 第一轮非 coordinator 只读待命、不并发写；git 未建时没开 worktree。
- [ ] 已向使用者说明批准、提问、加/删审查者、看用量在 Runner 里怎么操作。
- [ ] 已 `runner mission unlink <id>` 并确认 `linked_chat: null`；搭建进程退出后团队仍能独立运行。
- [ ] 没有代替使用者批准任何下载/安装/花费；没有把密钥或个人信息写进仓库或联网。

## 参考

- [首轮复盘：2026-12-18 Atelier3D 搭建记录](references/lessons.md)
- [角色提示词、crew 约定、mission 目标与审查任务模板](references/role-prompts.md)
