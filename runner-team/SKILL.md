---
name: runner-team
description: 用 Runner 搭建并接手多模型常驻团队的受控流程。全新 Agent 先理解或搭好项目，再用本技能：盘点 Runner 现状，显式选定并记录每个角色的运行时、模型和思考强度，写角色提示词与共同约定，建 crew、开 mission；mission 只做成员就绪和基础任务分配，然后停下向使用者汇报，等使用者确认任务目标和停止条件后才实施，逐项或分批汇报确认，不自动推进。交接后团队独立，只对使用者负责。用于“用 Runner 组一个 AI 团队”“让 Claude、GPT、Gemini 分工推进这个项目”“按 Runner 搭 crew 和 mission”“接手现有 Runner 团队”等请求。
metadata:
  version: "0.1.0"
---

# Runner 多模型团队搭建与推进（受控流程）

你是一个全新的 Agent：先自己搭好或读懂项目（需求、确认单、团队文档、任务清单等），再用本技能搭建开发团队。你只负责把团队和环境搭起来并交接；**团队之后独立运行，由使用者通过 Runner 直接指挥 coordinator，不受你管控。**

先读 Runner 自带的 `runner` 技能或运行 `runner help agents`，命令细节以它为准。动手前先读 [首轮复盘](references/lessons.md)；角色提示词、共同约定、mission 目标、确认请求格式和停止条件模板见 [角色与模板](references/role-prompts.md)。

## 核心原则（每一条都来自教训）

1. **模型必须显式选定并记录。** `runner role create/update` 不传 `--model` 等于继承该 CLI 的默认设置，Runner 里是 `model: null`。实际模型会随 CLI 设置改变，事后说不清，想换只能重启槽位。创建前先给使用者一张“角色—运行时—模型—思考强度—理由/额度影响”的确认表（带推荐），确认后用 `--model`（必要时 `--effort`）固定，核对 `role list --json` / `crew show --json`，把实际值写进 `runner/README.md` 和决定记录。确实要继承时，也要解析并记录实际值。
2. **慢下来，先汇报，等使用者确认。** 这是硬要求：搭好团队后先把**基础任务分配方案**（任务、目标、范围、验收、停止条件）交给使用者确认，不要直接往下推进；确认后才正式分派并实施。之后推进任务和开发的大部分时候，也先向使用者汇报任务目标、范围、停止条件和验收方式，得到确认后再实施；每完成一项或触发停止条件立即停下汇报，等下一步确认。只有使用者明确批准过的任务/批次才能在写明的目标和停止条件内连续执行，不能自动开下一张任务卡。速度太快不可控。
3. **团队是独立的，不归搭建 Agent 管。** 交接后运行 `runner mission unlink <id>`，确认 `linked_chat: null`，然后退出：不监控、不轮询、不给团队发指令、不改团队的共享文件。团队只对使用者负责。在 Runner 聊天里启动 mission 会自动链接该聊天，必须主动解除。
4. **mission 默认 Bypass 权限。** 代理不会逐步弹窗请示；下载、安装、花钱、提交/推送、改写历史、删除等红线必须写进角色提示词和共同约定，经使用者同意并记录（如 `docs/approvals.md`）。不要把不可信目录放进 mission。
5. **文件为准、单一写者、只读审查。** 消息只做通知和协商，交接、决定、验收、证据必须落仓库文件；共享文件只由 coordinator 改；调研/审查/评审只写新报告；临时独立审查者由使用者从外部加入、验完移除。

## 第 0 步：理解项目、盘点 Runner（不假设空白）

前提：如果项目还没成形（需求、确认单、团队角色卡、任务清单），先按项目自己的方法（如 dev-kickoff）把项目准备好；已有文档则先读懂。

项目侧读：`AGENTS.md`、`README.md`、`docs/STATUS.md`、`docs/team/README.md`、`docs/team/roles.md`、当前阶段确认单（`docs/briefs/`）、任务清单（`docs/tasks/`）、`docs/approvals.md`、`docs/decisions/`、`docs/pitfalls.md`、已有 `runner/` 文件。

Runner 侧（只读）：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 看已有 handle、runtime、model、effort 和运行中的 mission；默认模板 `coder` / `reviewer` 通常是可写权限的通用角色，不属于项目团队。
- 看 Runner 侧栏（或用量状态）的订阅额度：Claude Code、Codex、Antigravity 的 5 小时 / 周用量；快耗尽时提前定好审查备用通道。
- 已有小队或运行中的 mission 时不要重建、不要开重复 mission；按第 6 步“接手已有团队”处理。

## 第 1 步：定角色、运行时和模型（先请使用者确认）

默认常驻四人，按项目角色卡调整：

| 槽位 / 角色 | 运行时 | 模型 | 定位 |
|---|---|---|---|
| `coordinator` | `claude-code` | 显式选（例：`opus`） | 统筹兼主开发，使用者唯一直接对话对象；派活、日常把关、维护共享文件 |
| `developer` | `claude-code` | 显式选（例：`opus` 或 `sonnet`） | 按任务卡实现、自测、留证据，不改共享文件 |
| `assistant` | `antigravity` | 显式选 Gemini 模型与 effort | 调研盘点、第二视角、视觉评审、素材；只写新报告 |
| `verifier` | `pi` | `deepseek/deepseek-flash` | 简单验证和快速一次性执行；不接正式功能 |
| `independent-reviewer`（临时） | 优先 `codex`；额度耗尽用 `pi` + `deepseek/deepseek-flash` | 用 codex 也要显式选或记下实际值 | 只读独立验收，不在常驻 crew；验完移除 |

- 模型值以当前 Runner 版本的模型列表为准（Runner 界面模型选择器，或运行时自己的 `pi --list-models` 等）。2026-12-18 实测：Claude Code 有 `opus` / `sonnet` / `haiku` / `fable`；Antigravity 有 `gemini-4-neon` / `gemini-4-carbon` / `gemini-4-hydrogen` 等；Pi 是 `deepseek/deepseek-flash`。Claude Code 的默认值读 `~/.claude/settings.json`；Antigravity 的默认读它自己的 settings（当时是 `Gemini 4 Hydrogen (Low)`）。**不要依赖默认，要钉死。**
- 把选择做成一张简表给使用者确认：角色、运行时、模型、思考强度、理由和对订阅额度的影响；先给推荐方案，附一句理由，允许他改；一次最多 4 个问题。确认结果写进决定记录。
- 订阅额度共享：两个 claude-code 槽位共用 Claude 额度；assistant 和备用审查共用 Gemini / DeepSeek 通道；codex 审查用 ChatGPT 额度。若 Codex 周额度接近上限，独立审查默认走 Pi 备用。
- 使用者的决定请求偏好：给全信息、按 readable-reply 写（先结论、附推荐、细节给文件路径）。写进 coordinator 提示词和团队约定。

## 第 2 步：写项目侧文本（可复现、可重建）

在项目 `runner/` 下写；已存在则更新，不覆盖无关内容：

- `runner/roles/<handle>.md`：五个角色的系统提示词（模板见参考文件）。每份包含：开工必读、职责、边界红线、Runner 消息礼仪（收到 `[inbox]` 先 `runner msg read`、不轮询、完成时 `runner msg post` 结果与证据）、共享文件只读、向 coordinator 汇报后停下等待。coordinator 的提示词必须写清“先汇报、等使用者确认任务目标和停止条件后再实施，不自动推进”。
- `runner/crew-conventions.md`：全队共同约定——文件为准；消息只做通知；共享文件只有 coordinator 改；仅使用者能批准；证据目录与大小限制；隐私；Bypass 提示；临时独立审查流程；**推进节奏与确认关口**（见模板）。
- `runner/README.md`：角色表（handle、显示名、运行时、**具体模型和 effort**）、crew 槽位、完整重建命令（`runner role create ... --model ... --prompt-file ...`）、临时加/删审查者命令、导出备份命令、注意事项。
- `docs/decisions/NNNN-Runner团队搭建.md`：记录角色、模型、独立审查方案、受控推进规则和风险；`docs/decisions/README.md` 索引由主开发（coordinator）补，搭建进程不改共享索引。
- 若项目尚无 git：先按项目规则初始化并确认提交/推送规则；没有 git 时 mission 用不了 worktree。
- 导出备份：`runner crew export <crew> -o runner/<crew>.crew.toml`、`runner role export independent-reviewer -o runner/roles/independent-reviewer.role.toml`。导出可能不保留 permission/args，**重建以 README 里的命令为准**。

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
- 核对：`runner role list --json` 里每个项目角色的 `model` 非空（或有意识继承且已记录）；`runner crew show <crew> --json` 看槽位与覆盖；导出备份到仓库。
- handle 长度 1–32（超过会报错），用短小写名，避开默认的 `coder` / `reviewer`，重名会失败。`mission add-role` 的 `--runtime` / `--model` 可覆盖角色本身（备用审查就用这个）。

## 第 4 步：写 mission 目标、启动，只到“基础任务分配”就停

mission 目标（如 `runner/missions/<阶段>.md`）必须把第一阶段定死在准备和分配基础任务：

1. coordinator 按“开工必读”读文档，核对 STATUS、确认单、任务清单、approvals。
2. developer、assistant、verifier 第一轮**只读**开工必读和角色相关资料，向 coordinator 发一条“已就绪”（读了什么、有什么阻塞、未改任何文件），等待，**禁止修改文件**。
3. coordinator 收齐就绪后，整理一份「基础任务分配方案」发给使用者并等待确认，内容包括：
   - 建议先做的基础任务（通常 1–3 项，来自当前阶段任务清单）；
   - 每项的任务目标、改动范围、产出、验收标准；
   - 每项的停止条件；
   - 顺序与回报点；
   - 需要使用者批准或知道的事项。
4. **在得到使用者明确确认之前，coordinator 不得分派实施任务，任何成员不得修改项目文件或开始开工。** coordinator 用 `runner ask` 或清晰消息向使用者报告，然后停止本轮等待答复。
5. 使用者确认后，只在确认过的任务/批次范围内实施；每项开始前把**任务目标 + 停止条件**写进派活消息或任务文件；完成一项或触发停止条件立即停下汇报（结果、证据、未决事项、下一步建议），等使用者确认下一步。**不得自动进入下一张任务卡或下一批。**

**停止条件必须同时写清“什么算完成”和“什么情况必须停”**：至少包括验收标准、改动范围边界、轮次或时间上限（如同一问题返工最多 2 轮、单任务最多 N 轮或 N 小时，按项目实际定）、以及遇到以下情况立即停并找使用者——需要下载/安装/花钱、提交规则/推送/改写历史、需求或范围变更、审美/点选/拍板、证据不足或前提失效、同一问题连续两轮未解决。不要写“尽量多做”这类没有上限的条件。

启动：

```sh
runner mission start --crew <crew> --title "<阶段：标题>" --goal-file runner/missions/<阶段>.md --project <project> --json
```

- 没有 git 仓库时不要加 `--worktree`；不要用 `--no-report` 代替脱钩。
- 验证：`runner mission show <id> --json` 看 `live_session_count`、`crashed_session_count: 0`、`warnings: []`、各 session 的 runtime/model；稍后 `runner mission feed <id> --types message --limit 20 --json` 看“已就绪”和 coordinator 的基础任务方案。只看一小会儿，不要开轮询或看门循环。
- 启动后若出现“需要回答/提问”，那是 coordinator 在等使用者确认基础任务方案——这是预期行为。**不要代替使用者确认，不要替团队往下推进。**
- **交接脱钩**：`runner mission unlink <id>`；再用 `runner mission show <id> --json` 确认 `linked_chat` 为 `null`。告诉使用者 mission ID、已解除关联、以后在 Runner 应用左侧「项目 / 任务」里看，需要他确认时看“需要回答”标记。**交接完成即结束**：不要留下来等使用者的确认结果，不要监控团队；之后由使用者与 coordinator 直接交互。

## 第 5 步：教使用者怎么在 Runner 里操作

用外行话给一份简短说明（中文界面文案）：

- 左侧「项目」→ 项目名，或「任务」→ mission 标题；里面看动态、成员槽位、终端、文件和改动。
- 和 coordinator 说话：在任务动态底部输入框写 `@coordinator ...` 发送；不要另外从“角色”页面开聊天（那是另一个会话，不共享任务上下文）。
- **确认关口**：任务刚启动时，coordinator 会发「基础任务分配方案」并等你确认；你回复同意、修改或暂不开始，它才会继续。之后每项任务完成或到停止条件，它会停下汇报并等下一步确认。出现「需要回答 / 向你提问」就点选项或写回答。Runner 的任务系统通知默认可能是关的，提醒看侧栏或到设置里打开任务通知。
- 下载、安装、花钱、提交规则、建远程仓库/推送、改写历史：只由使用者批准，coordinator 记进 `docs/approvals.md`；任务里的代理以 Bypass 运行，不会逐步弹窗，别等弹窗。
- 临时加独立审查者：coordinator 准备 `runner/review-tasks/<任务>.md` 后请使用者从外部加；命令（或界面「添加角色 / 添加槽位」选 independent-reviewer 并填工作内容）：
  `runner mission add-role <mission前缀> independent-reviewer --task-file "…\runner\review-tasks\<任务>.md"`
  额度不够时加 `--runtime pi --model deepseek/deepseek-flash`；审完 `runner mission remove-role <mission前缀> independent-reviewer`。审查者只读，报告写 `docs/reviews/`；审完由使用者决定下一步，不自动合并。
- 停止 / 恢复 / 重新启动槽位：停止会中断当前轮；重启槽位会丢该槽位对话；改角色/模型只对新建会话生效，运行中的 mission 要重启对应槽位或等下一个 mission。
- 模型与额度：Runner 侧栏看 Claude Code / Codex / Antigravity 用量。

## 第 6 步：接手已有团队（模式 B）

1. 先 `runner mission show <id> --json` 和 `runner mission feed <id> --types message --limit 20 --json`，看阶段、槽位状态、待回答问题、最近交接；再看 `docs/STATUS.md`。
2. **不重建、不开第二个 mission、不重启槽位、不改共享文件，除非使用者明确要求。** 团队是独立的，不是你的下属；你只向使用者汇报现状和能做什么。
3. 若发现 `model: null` 的继承角色：解析当前实际模型并告诉使用者，给推荐模型表，经他确认后再用 `runner role update` / `crew set` 固定；说明运行中的 mission 要等下一个 mission 或重启槽位才生效（重启丢对话），是否现在改由使用者定。
4. 使用者让你协助推进时：优先把意见发给使用者，由他在 Runner 里回答 coordinator；未经他指示不直接操作任务。他让你介入时，也只在任务目标和停止条件明确、经他确认的范围内动作，做完汇报并停。
5. 如果这个 mission 是你刚启动的且尚未脱钩：按第 4 步 `unlink` 并确认；之后的独立运行不再需要你盯。

## 第 7 步：交付前检查

- [ ] 全新 Agent 已先理解或搭好项目；盘点过 Runner 现状；没有重建已有团队。
- [ ] 每个角色 runtime、model、effort 都显式选定、经使用者确认、在 Runner 里核对，并写进 `runner/README.md` 与决定记录；没有意外的 `model: null`。
- [ ] 已看订阅用量并定好独立审查默认/备用（如 Codex 额度不足 → Pi + DeepSeek Flash）。
- [ ] 角色提示词和共同约定含“先汇报等确认、任务目标与停止条件、逐项汇报停下、不自动推进”；只读角色只写新报告；共享文件单一写者。
- [ ] mission 目标把第一阶段定在“成员就绪 + 基础任务分配方案 + 等使用者确认”；未确认前不得实施；每项任务有停止条件。
- [ ] 启动验证通过；没有轮询或看门。
- [ ] 已 `runner mission unlink <id>` 且 `linked_chat: null`；已告诉使用者怎么在 Runner 里操作与确认；团队独立运行，不再受搭建进程管控。
- [ ] 没有代替使用者批准任何下载、安装或花费；没写密钥或个人信息。

## 参考

- [首轮复盘与补充教训](references/lessons.md)
- [角色提示词、共同约定、mission 目标、确认格式与停止条件模板](references/role-prompts.md)
