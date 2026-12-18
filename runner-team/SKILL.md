---
name: runner-team
description: 用 Runner 为一个项目初始化多模型 AI 团队：项目没理清就先用 dev-kickoff 问清，再按需从参考角色库挑选或自定义角色，显式钉死每个槽位的运行时、模型和思考强度，写共同约定（含每个角色该用的技能、常设授权、待决清单），建 crew、开 mission。团队按"使用者批准一批任务 → 批内连续做 → 批末开一次决策窗口"推进，尽量少打扰使用者；交接后解除关联，团队独立运行。用于“用 Runner 组一个团队”“让 Claude、Codex、Gemini、pi 分工做这个项目”“搭 crew 开 mission”等请求；接手已有 Runner 团队时只读盘点并汇报。日常收发消息、跟进单个 mission 用 runner 技能。
metadata:
  version: "0.2.0"
---

# Runner 团队初始化

你负责把一个项目的 Runner 团队搭起来并交接给使用者。交接后团队独立运行：使用者在 Runner 里直接指挥 coordinator，你不监控、不发指令、不改团队的共享文件。

命令细节以本机 `runner help agents` 和各子命令 `--help` 为准（本技能按 Runner 0.22.1 核对）。先读 [Runner 的坑](references/pitfalls.md)。

## 六条底线

1. **模型显式钉死。** 每个槽位都用 `--runtime --model --effort` 写明，不留空继承 CLI 默认。建完用 `runner crew show <crew> --json` 核对，写进项目的 `runner/README.md`。
2. **按批推进。** mission 第一轮只做到“成员就绪 + 基础任务分配方案（第一批）”，然后停下等使用者。使用者批准的是一整批任务和每项的停止条件；批内一项接一项连续做。某一项碰到停止条件，就挂起这一项记进待决清单，接着做批内不依赖它的项；整批做完或全部卡住才开决策窗口。没批准的批次不开工。
3. **少打扰，攒成决策窗口。** 不卡进度的事记进待决清单，先做别的；只在批次结束、阶段关口或者整批被卡住时，开一次决策窗口，一次性请使用者审结果、拍板、执行要他动手的操作（如加删审查者）。只有两类事当场问：红线，以及需求或范围变化、前提失效。
4. **红线写进文字。** mission 会话以“跳过权限确认”运行，不会弹窗。红线是：推送、花钱、改写历史、删除使用者数据（包括分支、仓库外的文件、没入库的文件）；碰到就当场问。常设授权以外的提交和下载安装也要使用者批准，但不急的话挂起，进决策窗口。批准都要记录在案。
5. **文件为准，单一写者。** 消息只做通知；交接、决定、证据落仓库文件。共享文件只由 coordinator 改；审查类角色只写新报告。
6. **团队独立。** 交接时 `runner mission unlink`，之后不再管。不代替使用者确认、拍板或批准。

## 技能协作

本技能只管搭队和推进规则；其他环节交给对应技能。原则：**装了就用，没装就照确认单做**；不要在提示词里复述那些技能的内容，写明“用某某技能”即可。

| 环节 / 角色 | 用什么 |
|---|---|
| 项目没理清（开工） | dev-kickoff（硬前置，见第 0 步） |
| 搭队（本技能） | runner（命令细节）、本技能的角色库与模板 |
| 提交、分支、推送规则 | git-governance |
| 给使用者的决策窗口、汇报 | readable-reply |
| 操作 Runner（消息、mission） | runner |
| coordinator 批末自检、组织验收 | dev-acceptance 的自测与验收标准，独立审查只交给 Runner 里的 reviewer，不另开子代理；连续两轮修不好用 diagnose |
| developer | tdd、codebase-design、diagnose |
| reviewer | dev-acceptance、code-reviewer |
| tester | tdd |
| verifier | 一般不用技能；按清单跑命令 |
| designer | product-design（跨页面结构）、frontend-craft（页面）、imagecraft（配图） |
| writer | de-ai-flavor |
| researcher | grad-radar、experiment-design、run-provenance |
| assistant | skill-search（找现成技能）、docvision（读 PDF 和扫描件）、capability-route（本机做不到时找外部能力） |
| 本机能力不够（看图、出图、借 GPU） | capability-route |

搭队时把每个槽位实际要用的技能写进共同约定的“成员”一条。不同运行时装的技能可能不同，写之前看一眼该运行时的技能目录，确认装了再写。

## 第 0 步：先盘点 Runner，再把项目理清

先做 Runner 侧的只读盘点（命令见下）：该项目已经有 crew 或运行中的 mission，就按文末“接手已有团队”处理，不再往下走。

- **硬前置**：项目里没有经使用者确认的确认单，或者范围、验收标准还没定，就先用 dev-kickoff 把需求问清。搭队要问的事不单独再问一轮，而是作为 kickoff 的最后一圈合并提问（内容见第 1 步）。结论写进确认单的「团队与协作」一节。kickoff 确认后回到本技能第 2 步搭队，自己不动手实现（实现是团队的事）。项目已有确认单时，读它和 `AGENTS.md`/`CLAUDE.md`、`README.md`、状态文档、任务清单、审批记录、已有的 `runner/`，只补问团队相关的事。
- Runner 侧只读盘点：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 订阅用量（Claude、Codex、Antigravity 的 5 小时和周额度）显示在 Runner 侧栏，命令行看不到，一起放进第 1 步那一轮请使用者告诉你，不要自己估。

## 第 1 步：一轮问完搭队的事

从 [角色库](references/roles.md) 里按项目实际需要挑角色，不凑人数：

- 最小团队常常只要 coordinator + developer，加一个临时独立审查。
- 有页面、文档、研究、大量验证等明显的工作块，再加对应角色；库里没有的就自定义（写法见角色库末尾）。
- 写不出它这周要干什么的角色，就不要加。

把下面这些攒成**一轮**问完，每项都带推荐，使用者回“全部按推荐”就能过。宿主的提问工具一次放不下，就连着调用几次，但要在同一轮里问完：

1. 槽位表：

| 槽位 | 角色（Runner handle） | 运行时 | 模型 | 思考强度 | 用到的技能 | 为什么要它 / 额度影响 |
|---|---|---|---|---|---|---|

2. 共享文件有哪些，审批记录、证据、审查报告、待决清单（默认 `runner/pending.md`）放在哪里。
3. 提交与推送规则（项目已有就照项目的；没有就按 git-governance 给推荐）。
4. **常设授权**：哪些事可以不再逐次请示。每条写明范围和有效期，例如“本阶段内，`package.json` 里列明的依赖可以直接装”“本阶段内，工作分支上可以本地提交”。红线不能放进常设授权。每个决策窗口都要列出本批用过哪些常设授权。
5. 当前订阅用量，以及独立审查的主通道和备用通道。备用通道换了运行时，就要另建对应的审查角色（如 `rt-reviewer-pi`），第 2 步一起建好。

- 模型可选值以 Runner 界面的模型选择器或运行时自己的列表为准（如 `pi --list-models`），不要照抄旧值。各家模型的大致长处见 [模型参考](references/models.md)，**只供参考**。
- 与项目推进无关、晚点定也不影响的事（比如以后要不要加某个角色），不在这一轮问，写进待决清单的初始内容。

## 第 2 步：在 Runner 建角色库和 crew

**角色是全局的，跨项目复用。** 通用角色统一用 `rt-` 前缀，提示词不写项目内容。已存在就直接复用；技能里的提示词比 Runner 里的新时，先问使用者再 `role update`，因为会影响其他项目之后新开的会话（这一项可以并进第 1 步那一轮）。

```sh
runner role show rt-coordinator --json   # 不存在时再建
runner role create rt-coordinator --name "统筹者" --runtime claude-code --permission accept_edits --prompt-file <提示词文件>
```

- 提示词文件从角色库复制代码块正文，保存到项目 `runner/roles/<handle>.md` 再传入。项目专属角色用项目前缀（如 `myapp-designer`），同样放这里。
- 同时确认审查角色已经存在：主通道用 `rt-reviewer`，备用通道换了运行时就用 `rt-reviewer-<运行时>`。不存在就建（`--permission default`）。否则交给使用者的 `add-role` 命令会报错。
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
- 临时独立审查不放进 crew，由使用者在决策窗口里从外部加入（见模板）。

## 第 3 步：写项目侧文件

都放在项目 `runner/` 下；已存在就更新，不覆盖无关内容。模板见 [templates.md](references/templates.md)。

- `runner/crew-conventions.md`：开工必读、成员与各自的技能、共享文件和单一写者、批次推进与停止条件、待决清单与决策窗口、常设授权与只有使用者能批准的事、证据、隐私、Bypass 提示、独立审查流程、团队独立。
- `runner/pending.md`：待决清单，初始写入第 1 步里推迟的事。
- `runner/review-tasks/` 目录：第一轮里 coordinator 要在这里写第一批的审查任务文件（共同约定放行它在 `runner/` 下写方案、审查任务和待决清单）。
- `runner/windows/` 目录：coordinator 的决策窗口全文放这里，`runner ask` 只发一句话加文件路径。
- `runner/missions/<阶段>.md`：mission 目标，第一轮定死为“只准备，不实施”。
- `runner/README.md`：槽位表（短名、角色、运行时、模型、思考强度）、完整重建命令、审查加/删命令。导出文件（`runner crew export <crew> -o runner/<crew>.crew.toml`）只作备份，重建以 README 里的命令为准。
- 项目有决定记录时，补一条“Runner 团队搭建”；它的索引由 coordinator 之后维护。
- 项目不是 git 仓库时不要用 `--worktree`；提交规则以第 1 步的结论为准。

## 第 4 步：启动 mission，到确认关口就交接

```sh
runner mission start --crew <crew> --title "<阶段：标题>" --goal-file runner/missions/<阶段>.md --project <project> --json
```

- 项目没在 Runner 注册时，用 `--cwd <项目路径>` 代替 `--project`。要注册项目（`runner project create`），并进第 1 步那一轮问。
- 核对：`runner mission show <id> --json` 中会话数与槽位数一致、没有崩溃、没有 warnings。
- 等它走到确认关口：不在 Runner 聊天里时，用 `runner mission wait <id> --timeout 10m --json` 阻塞等一次，返回码 10 表示需要使用者；在 Runner 聊天里时，等 `[runner]` 回报。然后看一次 `runner mission feed <id> --types message --limit 20 --json`：每个成员都回了“已就绪”，而且时间早于 coordinator 的「基础任务分配方案」，mission 处于 `needs_you`。不要轮询。
- 出现“需要回答”是预期行为：那是在等使用者。不要替他回答。
- 交接：`runner mission unlink <id>`，再用 `mission show` 确认 `linked_chat` 为 `null`（在 Runner 聊天里启动的 mission 会自动链接到该聊天）。然后结束，不要留下来等结果。

## 第 5 步：告诉使用者怎么用

用外行话、简短交代：

- 在 Runner 左侧「项目」或「任务」里找到这个 mission，看动态、成员、终端和改动。
- 和团队说话：在任务动态底部写 `@coordinator ...`。不要从“角色”页另开聊天，那是另一个会话，不带任务上下文。
- 节奏：coordinator 现在等他批准第一批任务。之后每批做完，coordinator 会开一次决策窗口，里面有要他拍板的事（带推荐）、批准时要粘贴执行的命令、供他审阅的结果和下一批的建议，一次处理完就行。红线问题会单独当场问。窗口全文在 `runner/windows/` 下。
- 不急的事都在 `runner/pending.md`，想看随时看，不用回复。
- 任务通知默认可能是关的，留意侧栏的“需要回答”，或者到设置里打开。
- 改了角色或模型，只对新会话生效；正在运行的槽位要重启（会丢掉这个槽位的对话），或者等下一个 mission。

## 接手已有团队

只读：`runner mission show <id> --json`、`runner mission feed <id> --types message --limit 20 --json`、项目状态文档。向使用者汇报阶段、槽位状态、待回答的问题，以及有没有空模型的槽位，攒成一次汇报。不重建、不开第二个 mission、不重启槽位、不改共享文件、不给团队发消息，除非使用者明确要求，并且写清目标和停止条件。如果要补钉模型，先给推荐表，经确认后再用 `crew set`，并说明生效时机。

## 交付前检查

- [ ] 项目有经确认的确认单（没有就先跑了 dev-kickoff）；搭队的问题是一轮问完的。
- [ ] 角色按需挑选，每个常驻槽位都说得出用处、写明了要用的技能，而且那些技能在它的运行时上确实装了。
- [ ] `crew show --json`：每个槽位都是短名，三个 `*_override` 都不为空；也写进了 `runner/README.md`。
- [ ] 共同约定里有：批次推进与停止条件、待决清单与决策窗口、常设授权、只有使用者能批准的事、单一写者、Bypass 提示、团队独立。
- [ ] 主、备审查角色都已存在；mission 第一轮停在「基础任务分配方案」；没有代替使用者确认任何事。
- [ ] 已 unlink，`linked_chat: null`；已向使用者交代操作方法；没有留下来监控。
- [ ] 没改其他项目的 crew 和 mission；没把密钥或个人信息写进文件。
