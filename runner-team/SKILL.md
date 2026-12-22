---
name: runner-team
description: 用 Runner 为一个项目初始化多模型 AI 团队：项目没理清先用 dev-kickoff 问清，按能并行的工作线从参考角色库挑核心主干建精简 crew（临时与辅助槽位按批挂载），显式钉死运行时、模型与思考强度。按批推进，复盘与生命周期解耦：默认原地续跑不断手感，按需单槽刷新或整队换班；支持按需选配开发者直连的跨模型结对顾问与周期深度复盘。交接后解除关联，团队独立运行。用于“用 Runner 组一个团队”“让 Claude、Codex、Gemini、pi 分工做这个项目”“搭 crew 开 mission”“先搭好团队，不要启动”“升级已有的 Runner 团队”等请求；只接手已有团队时只读盘点并汇报。日常收发消息、跟进单个 mission 用 runner 技能。
metadata:
  version: "0.4.0"
---

# Runner 团队初始化

你负责把项目的 Runner 团队搭起来并交接给使用者。交接后团队独立运行：使用者在 Runner 里直接指挥 coordinator，你不监控、不发指令、不改团队的共享文件。

命令细节以本机 `runner help agents` 和各子命令 `--help` 为准（本技能按 Runner 0.22.1 核对）。先读 [Runner 的坑](references/pitfalls.md)。

## 七条底线

1. **模型显式钉死。** 每个槽位都用 `--runtime --model --effort` 写明，不留空继承 CLI 默认。建完用 `runner crew show <crew> --json` 核对，写进 `runner/README.md`。
2. **按批推进，复盘与重启解耦。** 团队刚成立或刚重组时**先初始化汇报、不开工**，等使用者下正式开工命令。之后批内连续做，批末开一次决策窗口并做小复盘；**默认原地续跑**（不断手感），仅在单槽上下文退化时单槽刷新，在改共同约定/多角色提示词/队形重组/大阶段清零时整队换班。每 2–3 批、换阶段、连续 2 批无进展或叫停时，团队内部先消化做深度复盘。没批准的批次不开工。
3. **少打扰，攒成决策窗口。** 不卡进度的事记进待决清单；只在批次结束、阶段关口或整批卡住时开窗。红线、前提失效，以及批中大幅扩批/未验叠楼/难度倒挂的风险谏言，当场沟通。不带 `--to` 的消息会广播唤醒全部空闲槽位，须克制使用。
4. **能不派就不派，分段交件不发收条。** 几条命令能做完的自己做；派出去的活要独立成块，按编号子任务或每轮出图分段交件并结束回合，防止长回合无法中断。绝不发“收到”“先待命”等收条。
5. **红线写进文字。** mission 会话以“跳过权限确认”运行，不会弹窗。红线：推送、花钱、改写历史、删除使用者数据（含分支、仓库外和没入库的文件），碰到当场问；常设授权外的提交和下载安装也要批准。批准记录在案。
6. **文件为准、单一写者、不硬绕不自封。** 共享文件只由 coordinator 改；成员遇到上游/共享模块硬缺口时**严禁本地畸形硬绕**，必须上报。交件前置最大差距与风险，禁止 AI 自封主观过关；探索类批末也要轻量审基线、数字和许可。
7. **团队独立。** 交接时 `runner mission unlink`，之后不再管。不代替使用者确认、拍板或批准。

## 技能协作

本技能只管搭队、边界和推进机制；其余交给对应技能。原则：**装了就用，没装照确认单做**；提示词里只写技能名，不复述正文。

| 环节 | 用什么 |
|---|---|
| 项目没理清（硬前置） | dev-kickoff（见第 0 步） |
| 搭队、操作 Runner、周期运转 | runner（命令细节）、本技能角色库/模板/[长期运转](references/lifecycle.md) |
| 提交、分支、推送规则 | git-governance |
| 决策窗口、短进展、汇报 | readable-reply |
| 自检、独立验收与排错熔断 | dev-acceptance（独立审查只交 Runner 里的 reviewer）、diagnose（连修 2 轮不过切排错换路） |
| 谁碰到就谁用 | skill-search（查社区技能与现成方案）、docvision（读 PDF/扫描件）、capability-route（缺看图/生图/GPU） |

各角色关联技能见 [角色库](references/roles.md) 总表。搭队前核对目标运行时实际装了哪些技能，确认装了再写进共同约定。

## 第 0 步：先盘点 Runner，再把项目理清

先做 Runner 只读盘点：该项目已有 crew 或运行中的 mission，按文末“接手已有团队”处理，不再往下走。crew 搭好但没启动的：使用者说可以启动才照项目 `START.md` 做；要升级走 [长期运转](references/lifecycle.md) 第四节；都没说就只读汇报。

- **硬前置**：项目没有经使用者确认的确认单，或范围与验收未定，先用 `dev-kickoff` 问清。搭队要问的事并进 kickoff 最后一圈（见第 1 步），结论写入确认单「团队与协作」。确认后回到第 2 步搭队，自己不动手实现。已有确认单时读它与 `AGENTS.md`/`CLAUDE.md`、`README.md`、状态文档、审批记录及已有 `runner/`，只补问团队的事。
- 只读盘点：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

- 订阅用量显示在 Runner 侧栏，命令行看不到；第 1 步请使用者告知，不要自己估。

## 第 1 步：一轮问完搭队的事

从 [角色库](references/roles.md) 按需挑角色。**人数看有几条不重叠且能同时推进的工作线**，并守住**持久主干极简原则**：

- **持久 crew（2–4 人）**：只放跨多批常驻核心槽位——`coordinator` + 主力工作线（加第二个开发者须改动范围不重叠且各有一批活）。
- **单批按需挂载（不进持久 crew）**：`reviewer`（每批一次）、`verifier`（批量验证/批准后下载核哈希）、`researcher`（纯只读调研，单批并行数受 coordinator 核对带宽约束，一般 ≤ 1–2 个）。因 `add-role`/`remove-role` 仅限使用者执行（`person only`），首次初始化、常规跨批轮换与整队换班均在窗口给出单行命令或换班脚本交使用者执行，批末卸载。
- **`assistant` 按需选配**：需求明确、靠客观单测验收的纯工程项目**不设**；高探索、视觉审美或复杂设计线才配跨模型家族 `assistant`，且允许开发者直连对碰。
- **`secretary`**：只服务使用者，由他随时临时加入，不进 crew。

把下面 6 项攒成**一轮**问完，每项附推荐，使用者回“全部按推荐”就能过：

1. 槽位表（注明“持久 crew”还是“单批挂载”）：

| 槽位 | 归属（持久/单批） | 角色（handle） | 运行时 | 模型 | 强度 | 关联技能 | 为什么要它 / 额度影响 |
|---|---|---|---|---|---|---|---|

2. 共享文件、审批记录、证据、审查报告、待决清单（默认 `runner/pending.md`）路径；是否需要长周期经验手册（`docs/craft/`、`runner/ops-notes.md`，轻量项目默认不建）。
3. 是否含视觉、造型、UI、视频或主观体验交付物（决定是否勾入 [templates.md](references/templates.md) 的 4 条主观体验可选附加包）。
4. 提交与推送规则（项目已有照项目的；没有按 `git-governance` 推荐）。
5. **常设授权**：可不再逐次请示的事（写明范围与有效期，红线不能进）。每个决策窗口列出本批用过哪些。
6. 现在启动还是搭好先不启动；当前订阅用量；独立审查主通道与备用通道（备用换运行时须另建如 `rt-reviewer-pi`）。

- 默认推荐：统筹 Claude Opus，独立审查 Codex 的 GPT，审查者/顾问与主力开发者**跨模型家族**。按任务与额度调整并写理由；pi 等低价角色模型列可选项请使用者定。可选模型名以 Runner 界面或运行时列表（如 `pi --list-models`）为准，[模型参考](references/models.md) 仅供起点。晚点定不影响的事进待决清单。

## 第 2 步：在 Runner 建角色库和精简 crew

**角色是全局的，跨项目复用。** 通用角色用 `rt-` 前缀，提示词不写项目内容、**不写死具体槽位 handle**。已存在就和角色库核对：一致则复用；不一致在第 1 步问使用者能否 `role update`（影响其他项目之后的新会话），不更新就用项目前缀另建（如 `myapp-coordinator`），**不要拿旧提示词配新模板**。

```sh
runner role show rt-coordinator --json   # 不存在再建
runner role create rt-coordinator --name "统筹者" --runtime claude-code --permission accept_edits --prompt-file <提示词文件>
```

- 提示词从角色库复制正文存进项目 `runner/roles/<handle>.md` 再传入；项目专属角色同样放这里。
- 按实际运行时建角色（如换运行时另建 `rt-developer-codex`），免得运行时专属参数冲突。主、备审查角色（`--permission default`）和选用的 `rt-verifier` / `rt-researcher` / `rt-secretary` 一并建好，否则 `add-role` 报错。`--permission` 只影响单独聊天，mission 内均跳过权限确认。

**crew 每个项目一个**，只加持久主干槽位（先按第 3 步写好共同约定）：

```sh
runner crew create <crew> --conventions-file runner/crew-conventions.md
runner crew add <crew> rt-coordinator --as coordinator --runtime claude-code --model <model> --effort <effort>
runner crew add <crew> rt-developer   --as developer   --runtime claude-code --model <model> --effort <effort>
```

- 核对：`runner crew show <crew> --json` 里每个槽位 `slot_handle` 为短名，`runtime_override`、`model_override`、`effort_override` 均非空（`--model ""` 是清空，勿误用）。

## 第 3 步：写项目侧文件

放项目 `runner/` 下，已存在则更新不覆盖无关内容。模板见 [templates.md](references/templates.md)。

- `runner/crew-conventions.md`：照模板写全（纯工程项目保持精简，含视觉/主观体验交付物时勾入 4 条可选附加包；未选配 `assistant` 时删掉顾问条款）。引用的 `references/lifecycle.md`、`templates.md`、`scripts/team_stats.py` 写绝对路径并确认 coordinator 可读。
- **首轮全口径上下文 ≤ 35 KB**：项目公用必读 + `runner/crew-conventions.md` + `runner/missions/<批次>.md` 合计 **≤ 30 KB**，单份活任务文件 **≤ 4 KB**（顶部覆写当前态 + 底部单行 commit 索引）。用 `python -I <技能路径>/scripts/team_stats.py --startup-files ...` 实测；超了就归档裁剪。
- `runner/pending.md`：写入第 1 步推迟的事。
- 目录：`runner/review-tasks/`、`runner/windows/`、`runner/tasks/`（及 `runner/tasks/archive/`）、`runner/shifts/`、`runner/handoffs/`；仅选配 `assistant` 才建 `runner/advice/`。
- `runner/missions/<批次>.md`：首轮目标定死“只初始化汇报，不开工”。
- `runner/README.md`：持久与单批槽位表、完整重建命令、审查/辅助/secretary 的 `add-role`/`remove-role` 命令。非 git 仓库不用 `--worktree`。

## 第 4 步：启动 mission，到初始化汇报就交接

**使用者说先不启动**：不开 mission，按 [长期运转](references/lifecycle.md) 第三节写 `runner/START.md`，告知启动话术后结束。

```sh
runner mission start --crew <crew> --title "<阶段：批次>" --goal-file runner/missions/<批次>.md --project <project> --json
```

- 未注册项目用 `--cwd <项目路径>` 代替 `--project`（要注册并进第 1 步问）。
- 核对：`runner mission show <id> --json` 会话数与持久槽位数一致、无崩溃、无异常 warnings。
- 等到初始化汇报：不在 Runner 聊天里时用 `runner mission wait <id> --timeout 10m --json` 阻塞等一次（返回码 10 为需要使用者，其余查 `mission show` 报给使用者）；在 Runner 聊天里等 `[runner]` 回报。查一次 `runner mission feed <id> --types message --limit 20 --json`：全员已回“已就绪”且早于初始化汇报、无人开工、`needs_you`。不轮询、不替使用者回答。
- 交接：`runner mission unlink <id>`，用 `mission show` 确认 `linked_chat` 为 `null`，然后结束。

## 第 5 步：告诉使用者怎么用

用外行话简短交代：

- 在 Runner「项目」或「任务」里看动态、成员、终端与改动；指挥团队在动态底部写 `@coordinator ...`（勿从角色页另开无上下文聊天）。
- 节奏：现在停在初始化汇报，若有单批挂载的首任 `reviewer` 一并执行窗口里的挂载命令，再选“确认并正式开工”才开工（选“先待命”就一直等）。之后批末开一次决策窗口（全文在 `runner/windows/`）：**常规跨批优先原地续跑**（不断主力手感；无需增删临时槽位时直接点选项原地开下批；需轮换 `reviewer` 或增删辅助槽位时，粘贴窗口 2 行挂载命令后再点确认）；只有改了约定/提示词/队形或换大阶段时，才执行单 OS 换班脚本切新任务。红线问题会当场问。
- 在终端直接回答了问题后，Runner 侧栏的提问状态灯不会自动消掉，顺手点掉或用 `runner mission answer` 收口即可。遇到槽位长回合卡住急停，可用 `runner session stop` 物理刹停。
- 每推进 2–3 批或换阶段/撞墙时，团队会先在内部消化做一次深度复盘，只给你 ≤ 1 页的进化方案。不急的事都在 `runner/pending.md`。留意侧栏“需要回答”（通知默认可能关闭）。
- 想要只回答自己的助手，粘贴 `runner/README.md` 里的 `secretary` 命令，到它的终端里问和看。

## 接手已有团队

只读核对 `runner mission show <id> --json`、`runner mission feed <id> --types message --limit 20 --json` 与状态文档，汇报阶段、槽位状态、待答问题与空模型/降级槽位。不重建、不开第二个 mission、不重启槽位、不改共享文件、不给团队发消息。

使用者明确要求**升级**团队时，按 [长期运转](references/lifecycle.md) 第四节做：先列差异请他定，更新好默认不启动，等他说可以再切换。

## 交付前检查

- [ ] 已有确认单（无则先跑 `dev-kickoff`）；搭队问题一轮问完。
- [ ] 持久 crew 仅 2–4 个核心槽位，临时/辅助角色走单批挂载；`assistant` 仅按需选配；角色提示词无写死 handle；关联技能在对应运行时已装。
- [ ] `crew show --json`：短名且三个 `*_override` 非空；写入 `runner/README.md`。
- [ ] 共同约定照模板写全，技能脚本路径绝对可读；全口径首轮上下文 ≤ 35 KB（任务文件 ≤ 4 KB）。
- [ ] 主备审查及选用辅助角色已存在；未代替使用者确认任何事。
- [ ] 不启动时未开 mission 且写好 `runner/START.md`；启动时停在初始化汇报、已 `unlink`（`linked_chat: null`）、已交代用法且不留守监控。
- [ ] 未动其他项目 crew/mission，无密钥或个人信息写入文件。
