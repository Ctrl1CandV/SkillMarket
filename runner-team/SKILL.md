---
name: runner-team
description: 用 Runner 为一个项目初始化多模型 AI 团队：按项目需要从参考角色库挑选或自定义角色，显式钉死每个槽位的运行时、模型和思考强度，写共同约定，建 crew、开 mission；mission 只做到成员就绪和「基础任务分配方案」就停下等使用者确认，交接后解除关联，团队独立运行、只对使用者负责。用于“用 Runner 组一个团队”“让 Claude、Codex、Gemini、pi 分工做这个项目”“搭 crew 开 mission”等请求；接手已有 Runner 团队时只读盘点并汇报。日常收发消息、跟进单个 mission 用 runner 技能。
metadata:
  version: "0.1.0"
---

# Runner 团队初始化

你负责把一个项目的 Runner 团队搭起来并交接给使用者。交接后团队独立运行：使用者在 Runner 里直接指挥 coordinator，你不监控、不发指令、不改团队的共享文件。

命令细节以本机 `runner help agents` 和各子命令 `--help` 为准（本技能按 Runner 0.22.1 核对）。先读 [Runner 的坑](references/pitfalls.md)。

## 五条底线

1. **模型显式钉死。** 每个槽位都用 `--runtime --model --effort` 写明，不留空继承 CLI 默认。先给使用者确认表，建完用 `runner crew show <crew> --json` 核对，写进项目的 `runner/README.md`。
2. **先汇报，等确认。** mission 第一轮只做到“成员就绪 + 基础任务分配方案”，然后停下等使用者。之后每项任务开工前写清目标和停止条件，经使用者确认才做；做完一项或触发停止条件就停下汇报，不自动开下一项。
3. **团队独立。** 交接时 `runner mission unlink`，之后不再管。不代替使用者确认、拍板或批准。
4. **红线写进文字。** mission 会话以“跳过权限确认”运行，不会弹窗。下载、安装、花钱、提交规则、推送、改写历史、删除，都写进共同约定：只有使用者能批准，并记录在案。
5. **文件为准，单一写者。** 消息只做通知；交接、决定、证据落仓库文件。共享文件只由 coordinator 改；审查类角色只写新报告。

## 第 0 步：读项目，盘点 Runner（只读）

- 项目还没成形（需求、确认单、任务清单都没有）时，先按项目自己的方法（如 dev-kickoff）把项目理清，再回来搭队。已有就读：`AGENTS.md`/`CLAUDE.md`、`README.md`、状态文档、确认单、任务清单、审批记录、已有的 `runner/`。
- Runner 侧：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 该项目已有 crew 或运行中的 mission：不重建、不开第二个，按文末“接手已有团队”处理。
- 订阅用量（Claude、Codex、Antigravity 的 5 小时和周额度）显示在 Runner 侧栏，命令行看不到，请使用者看过后告诉你，不要自己估。共用一份订阅的槽位共用额度；快耗尽的通道不要排成主力，审查要定好备用。

## 第 1 步：按需挑角色，定模型，请使用者确认

从 [角色库](references/roles.md) 里按项目实际需要挑，不凑人数：

- 最小团队常常只要 coordinator + developer，加一个临时独立审查。
- 有页面、文档、研究、大量验证等明显的工作块，再加对应角色；库里没有的就自定义（写法见角色库末尾）。
- 每多一个常驻槽位，就多一份消耗和协调成本。写不出它这周要干什么的角色，就不要加。

给使用者一张确认表，带推荐和一句理由，一次最多 4 个问题：

| 槽位 | 角色（Runner handle） | 运行时 | 模型 | 思考强度 | 为什么要它 / 额度影响 |
|---|---|---|---|---|---|

- 模型可选值以 Runner 界面的模型选择器或运行时自己的列表为准（如 `pi --list-models`），不要照抄旧值。
- 各家模型（Claude、Gemini、GPT、DeepSeek、GLM）的大致长处和适合的角色见 [模型参考](references/models.md)。**那只是参考**，最后按本机能用的模型、额度和使用者偏好来定。
- 同时问清：共享文件有哪些、审批记录放哪、证据放哪、提交与推送规则（已有就照项目的）。

## 第 2 步：在 Runner 建角色库和 crew

**角色是全局的，跨项目复用。** 通用角色统一用 `rt-` 前缀，提示词不写项目内容。已存在就直接复用；技能里的提示词比 Runner 里的新时，先问使用者再 `role update`，因为会影响其他项目之后新开的会话。

```sh
runner role show rt-coordinator --json   # 不存在时再建
runner role create rt-coordinator --name "统筹者" --runtime claude-code --permission accept_edits --prompt-file <提示词文件>
```

- 提示词文件从角色库复制代码块正文，保存到项目 `runner/roles/<handle>.md` 再传入。项目专属角色用项目前缀（如 `myapp-designer`），同样放这里。
- 要用临时独立审查（几乎总是要），同时确认 `rt-reviewer` 已经存在，不存在就建（运行时按主用的审查通道，`--permission default`）。否则交给使用者的 `add-role` 命令会报错。
- 角色按槽位**实际要用的运行时**建。角色会存下该运行时专属的启动参数（例如 claude-code 的 `--permission-mode acceptEdits`），槽位上改了运行时可能对不上。同一个角色要跑在另一个运行时，就另建一个 `rt-<角色>-<运行时>`（如 `rt-developer-codex`）。
- `--permission` 只影响在 Runner 聊天里单独使用这个角色；mission 里一律以“跳过权限确认”运行。

**crew 每个项目一个**，项目细节都放在共同约定里：

```sh
runner crew create <crew> --conventions-file runner/crew-conventions.md
runner crew add <crew> rt-coordinator --as coordinator --runtime claude-code --model <model> --effort <effort>
runner crew add <crew> rt-developer   --as developer   --runtime claude-code --model <model> --effort <effort>
```

- `--as` 把槽位改回短名，所有提示词和消息都用短名（`coordinator`、`developer`……）。
- 核对：`runner crew show <crew> --json` 里每个槽位的 `slot_handle` 是短名，`runtime_override`、`model_override`、`effort_override` 都不为空（`rt-*` 角色本身的 `model` 为空是正常的，模型钉在槽位上）。少了就用 `runner crew set <crew> <handle> --model ... --effort ...` 补。注意 `--model ""` 是清空成继承。
- 临时独立审查不放进 crew，验收时由使用者从外部加（见模板）。

## 第 3 步：写项目侧文件

都放在项目 `runner/` 下；已存在就更新，不覆盖无关内容。模板见 [templates.md](references/templates.md)。

- `runner/crew-conventions.md`：开工必读、成员与分工、共享文件和单一写者、确认关口与停止条件、只有使用者能批准的事、证据、隐私、Bypass 提示、独立审查流程、团队独立。
- `runner/missions/<阶段>.md`：mission 目标，第一轮定死为“只准备，不实施”。
- `runner/README.md`：槽位表（短名、角色、运行时、模型、思考强度）、完整重建命令、临时审查加/删命令。导出文件（`runner crew export <crew> -o runner/<crew>.crew.toml`）只作备份，重建以 README 里的命令为准。
- 项目有决定记录时，补一条“Runner 团队搭建”；它的索引由 coordinator 之后维护。
- 项目不是 git 仓库时不要用 `--worktree`；提交规则由使用者定。

## 第 4 步：启动 mission，到确认关口就交接

```sh
runner mission start --crew <crew> --title "<阶段：标题>" --goal-file runner/missions/<阶段>.md --project <project> --json
```

- 项目没在 Runner 注册时，用 `--cwd <项目路径>` 代替 `--project`。要注册项目（`runner project create`），先问使用者。
- 核对：`runner mission show <id> --json` 中会话数与槽位数一致、没有崩溃、没有 warnings。
- 等它走到确认关口：不在 Runner 聊天里时，用 `runner mission wait <id> --timeout 10m --json` 阻塞等一次，返回码 10 表示需要使用者；在 Runner 聊天里时，等 `[runner]` 回报。然后看一次 `runner mission feed <id> --types message --limit 20 --json`：每个成员都回了“已就绪”，而且时间早于 coordinator 的「基础任务分配方案」，mission 处于 `needs_you`。不要轮询。
- 出现“需要回答”是预期行为：那是在等使用者。不要替他回答。
- 交接：`runner mission unlink <id>`，再用 `mission show` 确认 `linked_chat` 为 `null`（在 Runner 聊天里启动的 mission 会自动链接到该聊天）。然后结束，不要留下来等结果。

## 第 5 步：告诉使用者怎么用

用外行话、简短交代：

- 在 Runner 左侧「项目」或「任务」里找到这个 mission，看动态、成员、终端和改动。
- 和团队说话：在任务动态底部写 `@coordinator ...`。不要从“角色”页另开聊天，那是另一个会话，不带任务上下文。
- 现在 coordinator 在等他确认「基础任务分配方案」。回复同意、修改或暂不开始，它才继续；以后每项任务完成或碰到停止条件，它都会停下来等确认。
- 任务通知默认可能是关的，留意侧栏的“需要回答”，或者到设置里打开。
- 要独立验收时，粘贴 coordinator 给的 `mission add-role` 命令，验完 `remove-role`。
- 改了角色或模型，只对新会话生效；正在运行的槽位要重启（会丢掉这个槽位的对话），或者等下一个 mission。

## 接手已有团队

只读：`runner mission show <id> --json`、`runner mission feed <id> --types message --limit 20 --json`、项目状态文档。向使用者汇报阶段、槽位状态、待回答的问题，以及有没有空模型的槽位。不重建、不开第二个 mission、不重启槽位、不改共享文件、不给团队发消息，除非使用者明确要求，并且写清目标和停止条件。如果要补钉模型，先给推荐表，经确认后再用 `crew set`，并说明生效时机。

## 交付前检查

- [ ] 角色按需挑选，每个常驻槽位都说得出用处；使用者确认过槽位表。
- [ ] `crew show --json`：每个槽位都是短名，三个 `*_override` 都不为空；也写进了 `runner/README.md`。
- [ ] 共同约定里有：确认关口、停止条件、只有使用者能批准的事、单一写者、Bypass 提示、团队独立。
- [ ] mission 第一轮停在「基础任务分配方案」；没有代替使用者确认任何事。
- [ ] 已 unlink，`linked_chat: null`；已向使用者交代操作方法；没有留下来监控。
- [ ] 没改其他项目的 crew 和 mission；没把密钥或个人信息写进文件。
