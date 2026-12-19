---
name: runner-team
description: 用 Runner 为一个项目初始化多模型 AI 团队：项目没理清就先用 dev-kickoff 问清，再按能并行的工作线从参考角色库挑选或自定义角色，显式钉死每个槽位的运行时、模型和思考强度，写共同约定，建 crew、开 mission。团队一批一个 mission：使用者批准一批，批内连续做，批末复盘并开一次决策窗口，再换新会话接班。交接后解除关联，团队独立运行。用于“用 Runner 组一个团队”“让 Claude、Codex、Gemini、pi 分工做这个项目”“搭 crew 开 mission”“先搭好团队，不要启动”“升级已有的 Runner 团队”等请求；只是接手已有团队时，只读盘点并汇报。日常收发消息、跟进单个 mission 用 runner 技能。
metadata:
  version: "0.3.0"
---

# Runner 团队初始化

你负责把一个项目的 Runner 团队搭起来并交接给使用者。交接后团队独立运行：使用者在 Runner 里直接指挥 coordinator，你不监控、不发指令、不改团队的共享文件。

命令细节以本机 `runner help agents` 和各子命令 `--help` 为准（本技能按 Runner 0.22.1 核对）。先读 [Runner 的坑](references/pitfalls.md)。

## 七条底线

1. **模型显式钉死。** 每个槽位都用 `--runtime --model --effort` 写明，不留空继承 CLI 默认。建完用 `runner crew show <crew> --json` 核对，写进项目的 `runner/README.md`。
2. **按批推进，一批一个 mission。** **团队刚成立时先汇报，不开工**：全员讲清职责后，coordinator 做初始化汇报（含第一批方案），等使用者确认并下正式开工命令。使用者批准的是一整批任务和每项的停止条件，批内连续做。某一项碰到停止条件就挂起，接着做不依赖它的项；整批做完或全部卡住才开窗口。批末换新会话接下一批，同一批不让使用者批准两次。没批准的批次不开工。
3. **少打扰，攒成决策窗口。** 不卡进度的事记进待决清单；只在批次结束、阶段关口或整批被卡住时开窗，一次请使用者审结果、拍板、执行要他动手的命令。只有红线，以及需求或范围变化、前提失效，才当场问。
4. **能不派就不派，不发收条。** 每条消息都会唤醒一个会话重读上下文。几条命令能做完的自己做；派出去的活要独立成块，一个槽位一批一份任务文件。
5. **红线写进文字。** mission 会话以“跳过权限确认”运行，不会弹窗。红线是：推送、花钱、改写历史、删除使用者数据（包括分支、仓库外的文件、没入库的文件）；碰到就当场问。常设授权以外的提交和下载安装也要使用者批准，不急就进决策窗口。批准都要记录在案。
6. **文件为准，单一写者。** 消息只做通知；交接、决定、证据落仓库文件。共享文件只由 coordinator 改；审查者和顾问只写自己的报告。
7. **团队独立。** 交接时 `runner mission unlink`，之后不再管。不代替使用者确认、拍板或批准。

## 技能协作

本技能只管搭队和推进规则；其他环节交给对应技能。原则：**装了就用，没装就照确认单做**；提示词里只写“用某某技能”，不复述内容。

| 环节 / 角色 | 用什么 |
|---|---|
| 项目没理清（开工） | dev-kickoff（硬前置，见第 0 步） |
| 搭队、操作 Runner | runner（命令细节）、本技能的角色库与模板 |
| 提交、分支、推送规则 | git-governance |
| 给使用者的决策窗口、汇报 | readable-reply |
| 批末换班、复盘、升级团队 | [长期运转](references/lifecycle.md) |
| coordinator 批末自检、组织验收 | dev-acceptance 的自测与验收标准，独立审查只交给 Runner 里的 reviewer，不另开子代理；连续两轮修不好用 diagnose |
| developer | tdd、codebase-design、diagnose |
| reviewer | dev-acceptance、code-reviewer |
| tester | tdd |
| designer | product-design（跨页面结构）、frontend-craft（页面）、imagecraft（配图） |
| writer | de-ai-flavor |
| researcher | grad-radar、experiment-design、run-provenance |
| assistant（顾问）、secretary、verifier | 一般不用技能 |
| 谁碰到就谁用 | skill-search（找现成技能）、docvision（读 PDF 和扫描件）、capability-route（本机看不了图、出不了图、缺 GPU） |

搭队时把每个槽位要用的技能写进共同约定的“成员”一条。不同运行时装的技能不同，先看该运行时的技能目录，确认装了再写。

## 第 0 步：先盘点 Runner，再把项目理清

先做 Runner 侧的只读盘点（命令见下）：该项目已经有 crew 或运行中的 mission，就按文末“接手已有团队”处理，不再往下走。crew 搭好但没启动的：使用者说了可以启动，才照项目里的启动说明做；要升级走[长期运转](references/lifecycle.md)第四节；都没说就只读汇报。

- **硬前置**：项目里没有经使用者确认的确认单，或者范围、验收标准还没定，就先用 dev-kickoff 把需求问清。搭队要问的事并进 kickoff 的最后一圈（内容见第 1 步），不单独再问一轮。结论写进确认单的「团队与协作」。确认后回到第 2 步搭队，自己不动手实现。项目已有确认单时，读它和 `AGENTS.md`/`CLAUDE.md`、`README.md`、状态文档、任务清单、审批记录、已有的 `runner/`，只补问团队相关的事。
- Runner 侧只读盘点：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 订阅用量（Claude、Codex、Antigravity 的 5 小时和周额度）显示在 Runner 侧栏，命令行看不到，在第 1 步那一轮请使用者告诉你，不要自己估。

## 第 1 步：一轮问完搭队的事

从 [角色库](references/roles.md) 里按项目实际需要挑角色。**人数看有几条工作线能同时推进**，不看有多少种活：

- 起步队形：coordinator + developer，加一个临时独立审查；想要第二视角就加 assistant（顾问）。
- 加第二个开发者，要两条线改动范围不重叠，而且各有一批排好的任务。
- verifier 默认不带：跑命令核对由 coordinator 自己做，验证量大到能单独成块才加。
- 有页面、文档、研究等明显的工作块，再加对应角色；库里没有的就自定义。写不出它这一批要干什么的角色，就不要加。
- secretary 只服务使用者，由他随时加入，不放进 crew。

把下面这些攒成**一轮**问完，每项都带推荐，使用者回“全部按推荐”就能过。提问工具一次放不下，就连着调用几次：

1. 槽位表：

| 槽位 | 角色（Runner handle） | 运行时 | 模型 | 思考强度 | 用到的技能 | 为什么要它 / 额度影响 |
|---|---|---|---|---|---|---|

2. 共享文件有哪些，审批记录、证据、审查报告、待决清单（默认 `runner/pending.md`）放在哪里。
3. 提交与推送规则（项目已有就照项目的；没有就按 git-governance 给推荐）。
4. **常设授权**：哪些事可以不再逐次请示。每条写明范围和有效期，例如“本阶段内，工作分支上可以本地提交”。红线不能放进常设授权。每个决策窗口都要列出本批用过哪些常设授权。
5. 现在启动，还是搭好先不启动；当前订阅用量，以及独立审查的主通道和备用通道。备用通道换了运行时，就要另建对应的审查角色（如 `rt-reviewer-pi`），第 2 步一起建好。

- 默认推荐：统筹用 Claude Opus，独立审查用 Codex 的 GPT。**按项目的任务和额度调整**，改了就写明理由。pi 上的打杂角色用哪个模型由使用者按价格等因素选，列出可选项请他定，不替他填。
- 模型可选值以 Runner 界面的模型选择器或运行时自己的列表为准（如 `pi --list-models`），不要照抄旧值。各家长处和选档位见 [模型参考](references/models.md)，**只供参考**。
- 晚点定也不影响的事不在这一轮问，写进待决清单。

## 第 2 步：在 Runner 建角色库和 crew

**角色是全局的，跨项目复用。** 通用角色统一用 `rt-` 前缀，提示词不写项目内容。已存在就和角色库对一遍：一样就复用；不一样，在第 1 步那一轮问使用者能不能 `role update`（会影响其他项目之后新开的会话）。不更新就用项目前缀另建一份（如 `myapp-coordinator`），**不要拿旧提示词配新模板**。

```sh
runner role show rt-coordinator --json   # 不存在时再建
runner role create rt-coordinator --name "统筹者" --runtime claude-code --permission accept_edits --prompt-file <提示词文件>
```

- 提示词文件从角色库复制代码块正文，保存到项目 `runner/roles/<handle>.md` 再传入。项目专属角色用项目前缀（如 `myapp-designer`），同样放这里。
- 使用者想要自己的助手时，把 `rt-secretary` 也建好，加入命令写进 `runner/README.md`。
- 同时确认审查角色已经存在：主通道用 `rt-reviewer`，备用通道换了运行时就用 `rt-reviewer-<运行时>`。不存在就建（`--permission default`）。否则 `add-role` 会报错。
- 角色按槽位**实际要用的运行时**建。角色会存下该运行时专属的启动参数（例如 claude-code 的 `--permission-mode acceptEdits`），槽位上改了运行时可能对不上。同一个角色要跑在另一个运行时，就另建一个 `rt-<角色>-<运行时>`（如 `rt-developer-codex`）。
- `--permission` 只影响在 Runner 聊天里单独使用这个角色；mission 里一律以“跳过权限确认”运行。

**crew 每个项目一个**，项目细节都放在共同约定里（先按第 3 步写好它）：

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

- `runner/crew-conventions.md`：照模板写全。里面引用本技能 `references/lifecycle.md` 和 `scripts/team_stats.py` 的地方写绝对路径，并确认 coordinator 的运行时读得到。
- **开工必读合计控制在 30 KB 左右**（用 `wc -c` 量）。每次换班每个成员都要重读；超了就拆出归档，或者只列要读的章节。
- `runner/pending.md`：待决清单，初始写入第 1 步里推迟的事。
- 目录 `runner/review-tasks/`（审查任务）、`runner/windows/`（决策窗口全文）、`runner/tasks/`（每个槽位的任务文件）、`runner/handoffs/`（接班核对），有顾问再加 `runner/advice/`。
- `runner/missions/<批次>.md`：第一批的 mission 目标，第一轮定死为“只初始化和汇报，不开工”。之后每批由 coordinator 在批末写。
- `runner/README.md`：槽位表（短名、角色、运行时、模型、思考强度）、完整重建命令、审查加/删命令。重建以这里的命令为准，`crew export` 只作备份。
- 项目不是 git 仓库时不要用 `--worktree`；提交规则以第 1 步的结论为准。

## 第 4 步：启动 mission，到确认关口就交接

**使用者说先不启动**：不开 mission，按 [长期运转](references/lifecycle.md) 第三节写 `runner/START.md`，告诉他说哪句话就能启动，然后结束。

```sh
runner mission start --crew <crew> --title "<阶段：批次>" --goal-file runner/missions/<批次>.md --project <project> --json
```

- 项目没在 Runner 注册时，用 `--cwd <项目路径>` 代替 `--project`。要注册项目（`runner project create`），并进第 1 步那一轮问。
- 核对：`runner mission show <id> --json` 中会话数与槽位数一致、没有崩溃、没有 warnings。
- 等它走到确认关口：不在 Runner 聊天里时，用 `runner mission wait <id> --timeout 10m --json` 阻塞等一次，返回码 10 表示需要使用者，别的返回码就看 `mission show` 是谁卡住，告诉使用者；在 Runner 聊天里时，等 `[runner]` 回报。然后看一次 `runner mission feed <id> --types message --limit 20 --json`：每个成员都回了“已就绪”并讲了自己的职责，时间早于 coordinator 的初始化汇报，没有人开始干活，mission 处于 `needs_you`。不要轮询。
- 出现“需要回答”是在等使用者，不要替他回答。
- 交接：`runner mission unlink <id>`，再用 `mission show` 确认 `linked_chat` 为 `null`。然后结束，不要留下来等结果。

## 第 5 步：告诉使用者怎么用

用外行话、简短交代：

- 在 Runner 左侧「项目」或「任务」里找到这个 mission，看动态、成员、终端和改动。
- 和团队说话：在任务动态底部写 `@coordinator ...`。不要从“角色”页另开聊天，那个会话不带任务上下文。
- 节奏：coordinator 已经交了初始化汇报，现在等他。选“确认并正式开工”才会开工；选“先待命”就一直等，以后发一句“@coordinator 正式开工”。之后每批做完开一次决策窗口（全文在 `runner/windows/`），含要他拍板的事、结果、复盘和下一批方案。同意就粘贴里面那段命令：它会停掉旧任务、开出新任务接着做，不用再批准一次。之后到新任务里说话。红线问题会单独当场问。
- 不急的事都在 `runner/pending.md`，不用回复。
- 任务通知可能是关的，留意侧栏的“需要回答”。
- 升级了 CLI，下一次换班自然用上；改了约定、提示词或模型，要先更新到 Runner 里，再换班。
- 想要一个只回答自己的助手，粘贴 `runner/README.md` 里的 secretary 命令，到它的终端里问和看。换班后要重新加。

## 接手已有团队

只读：`runner mission show <id> --json`、`runner mission feed <id> --types message --limit 20 --json`、项目状态文档。向使用者汇报阶段、槽位状态、待回答的问题，以及有没有空模型的槽位。不重建、不开第二个 mission、不重启槽位、不改共享文件、不给团队发消息。

使用者明确要求**升级**团队（补钉模型、换新提示词和约定、换会话）时，按 [长期运转](references/lifecycle.md) 第四节做：先列差异请他定，搭好后默认不启动，等他说可以再换班。

## 交付前检查

- [ ] 项目有经确认的确认单（没有就先跑了 dev-kickoff）；搭队的问题是一轮问完的。
- [ ] 人数对得上能同时推进的工作线，每个常驻槽位都说得出这一批干什么；写明的技能在它的运行时上确实装了。
- [ ] `crew show --json`：每个槽位都是短名，三个 `*_override` 都不为空；也写进了 `runner/README.md`。
- [ ] 共同约定照模板写全，技能路径是读得到的绝对路径；开工必读合计约 30 KB 以内。
- [ ] 主、备审查角色都已存在；没有代替使用者确认任何事。
- [ ] 不启动时：没有开 mission，`runner/START.md` 写好了。启动时：停在初始化汇报，没有开工，已 unlink，`linked_chat: null`；已向使用者交代操作方法；没有留下来监控。
- [ ] 没改其他项目的 crew 和 mission；没把密钥或个人信息写进文件。
