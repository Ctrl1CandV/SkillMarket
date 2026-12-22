# runner-team 维护记录

## 版本

- **0.4.0（2026-12-22）**：按[确认单](brief-2026-12-22.md)，基于 Atelier3D 第 0 阶段至批次 4 全周期一手证据、2025–2026 多智能体论文/工程指引、Carbon 两轮方案审查与使用者两项架构拍板完成大更新。复盘与生命周期彻底解耦（L0 原地续跑 / L1 单槽 `session restart` 刷新 / L2 单 OS 换班脚本，双轨批末快检 + 2–3 批内部消化深度复盘 + 5 项条件清扫 + 按需 `已证实/待证实` 手艺手册排毒）；`rt-assistant` 重设为按需选配、开发者直连的跨模型结对协作者（`<顾问handle>` 参数化、1 问 1 答禁回礼、只回实际发信人不重复报统筹者、worktree 绝对路径、日常不写 `advice/`）；持久 crew 精简至 2–4 核心槽位、保持 10 个 `rt-*` 兼容名并补跨边界 3 条硬停止线、coordinator 扩批谏言/禁伪约束/探索前置 2 原则、探索轻量必审、`【审查降级】` 回切追踪与 4 条主观/视觉可选附加包；重写公共尾注为分段 End Turn + 风险前置三要素 + 物理刹车 + 广播税控制；`team_stats.py` 升级三档 `--strict-startup` 预算门控（30/4/35 KB）、单人独忙占比、僵尸槽位、长忙段全闭合、跨批在岗过滤、悬空 `pending_asks` 与 Windows 路径回退。经 GPT-6.3-Astra 3+1 轮独立只读审查闭环；只改技能，未动 Runner 实时对象与各项目。
- **0.3.0（2026-12-20）**：按[确认单](brief-2026-12-20.md)，依据 Atelier3D 的实际运行数据更新。一批一个 mission、批末换班（使用者只批准一次）、接班核对、派活门槛和不发收条、按工作线定人数（默认不带 verifier）、assistant 改成顾问、新增只服务使用者的 `rt-secretary`、批末四问复盘、开工必读约 30 KB 上限、探索 / 产品分类、“搭好但不启动”和“升级已有团队”，新增 `references/lifecycle.md` 和 `scripts/team_stats.py`，重写模型页。只改技能：Runner 里的角色、crew、mission 和各项目都没动，由使用者通知各团队自行优化。没有实跑。
- **0.2.0（2026-12-18）**：按[确认单 b](brief-2026-12-18-b.md)加入技能协作和减少人类介入。项目没理清时 dev-kickoff 是硬前置，搭队问题并进同一轮；新增“阶段/角色 → 技能”表，每个角色写明该用的技能；推进改成按批（批内连续、批末开决策窗口），加待决清单、常设授权；审查按批，加删命令并进决策窗口。没有重新实跑。Runner 里的 rt-coordinator、rt-developer、rt-verifier 已同步为新提示词。
- **0.1.0（2026-12-18）**：按[确认单](brief-2026-12-18.md)重写草稿。变成参考角色库、按需挑选；通用角色加 `rt-` 前缀跨项目复用，槽位用 `--as` 改回短名，项目细节进 crew 共同约定；模型钉在槽位上；"接手已有团队"压成短节。另加主流模型参考页（使用者要求，标明仅供参考）。

## 文件

- 技能：[SKILL.md](../../runner-team/SKILL.md)、[roles.md](../../runner-team/references/roles.md)、[templates.md](../../runner-team/references/templates.md)、[pitfalls.md](../../runner-team/references/pitfalls.md)、[models.md](../../runner-team/references/models.md)、[lifecycle.md](../../runner-team/references/lifecycle.md)、[team_stats.py](../../runner-team/scripts/team_stats.py)
- 来源：[Atelier3D 首轮复盘](lessons-2026-12-18-atelier3d.md)、[草稿版角色模板](role-prompts-draft-0.1.0.md)（只作历史）

## 2026-12-18 样例实跑（到确认关口）

- 环境：Runner 0.22.1。临时项目 `tally`（scratchpad，3 个文档，非 git，未注册 Runner 项目，用 `--cwd`）。
- crew `rt-trial` 三个槽位：`coordinator`=rt-coordinator/claude-code/sonnet/low，`developer`=rt-developer/claude-code/haiku/low，`verifier`=rt-verifier/pi/deepseek-flash/low。`crew show` 中三个 `*_override` 都不为空，`slot_handle` 都是短名。
- 槽位核对的输出没有单独保存；`wait1.json` 里 sessions 的 runtime/model/effort 与上面一致，可作旁证。
- 结果：mission 启动后约 30 秒进入 `needs_you`。verifier 和 developer 用短名 `coordinator` 收发消息正常，都只读、报了"已就绪"、没改文件（前后 sha256 一致）；coordinator 用 `runner ask` 发出「基础任务分配方案」（只推荐 T1，写了停止条件和需要批准的事），没有给成员派过活。`linked_chat` 从启动起就是 `null`（从 Claude Code 终端启动，不是 Runner 聊天）。
- 问题：coordinator 在 developer 报"已就绪"之前 2 秒就提交了方案，没有等齐所有人。已在 coordinator 提示词和 mission 模板里加上"缺谁就结束本轮等它"，并写进 pitfalls。改后的提示词没有重跑验证。
- 清理：unlink → stop → archive mission `01MA4KJMKTW225681KQYK1CYV4`，删除 crew `rt-trial`；`rt-coordinator`、`rt-developer`、`rt-verifier` 留作角色库（rt-coordinator 已更新为新提示词）。
- Atelier3D 的角色和 crew 前后 JSON 一致。它的 mission 在实跑期间多了一个 `independent-reviewer` 会话，查 feed 是使用者在 12:56:47 自己加的（Codex），与实跑无关。
- 搭建者用 `runner mission wait <id> --timeout 8m` 等到关口，返回码 10（needs you），和帮助里写的一致；耗时约 30 秒。

## 独立审查（2026-12-18，未参与开发的子代理）

- A1–A8 通过（A3 只有旁证）。阻塞 1 条：模板要用 `rt-reviewer`，搭队步骤却没让建它，已补。建议 7 条已改：等待关口的方法（`mission wait`，返回码 10）、coordinator 是否兼做开发由共同约定写明、未注册项目用 `--cwd`、换运行时就另建角色、额度请使用者看侧栏、示例前缀改成 `myapp-`、models.md 去掉两处过度断言；另更正了 A6 的记录。

## 独立审查（0.2.0，2026-12-18，未参与开发的子代理）

- B1、B2、B4、B5、B6 通过，B3 轻度不通过（表里缺 tester、verifier 两行），已补。阻塞 1 条：第一批的审查任务文件与“批准前谁都不改文件”冲突，已改为放行 coordinator 在 `runner/` 下写方案、审查任务和待决清单。建议 9 条已改：命令用绝对路径；独立审查只用 Runner 里的 reviewer、批内复审最多 2 轮；搭队时一起建备用审查角色；单项碰到停止条件就挂起，整批卡住才开窗；红线里的“删除”限定为使用者数据，提交归常设授权或决策窗口；审查者以“开始审查”消息为准，开工前先确认它在成员里；第 0 步先做 Runner 盘点，kickoff 确认后回到搭队；常设授权写明范围和有效期，窗口里列出本批用过哪些；窗口写进文件，用 `ask --choices`。

## 0.3.0 的依据和取舍

- 来源是 Atelier3D 仓库里的 `docs/team/2026-12-20-runner-team技能更新交接.md`。它附的数据脚本重跑后数字一致。
- 与交接不同的地方：
  - 换班不让使用者批准两次，批准随启动命令一起给；
  - 接班核对只考 coordinator，只在第一次换班和换阶段做，由新 coordinator 对答案文件自查，不设“10 题对 9 题”的门槛；
  - 顾问可以接必须用它那家模型能力的整块活；
  - 模型页不抄跑分，Sonnet 5.5 的说法按官方提示指南改成“默认 `high`，写得清楚的任务可从 `medium` 试起”；
  - 不写“采纳率低于两成就换模型”。
- 使用者 2026-12-20 补充：团队刚成立时，全员明白职责之后，统筹者先做一轮汇报，经使用者确认并下正式命令再开工。已写进底线第 2 条、coordinator 提示词、共同约定、第一个 mission 的模板和决策窗口；顾问也要发“已就绪”（覆盖第一轮审查后“顾问不用等”的改法），成员崩溃或额度用完时写进汇报，不空等。升级重组后的团队同样先汇报。这处是审查之后加的，我自己通读核对，没有再送独立审查。
- 交接短单和复盘没有各建一个文件：短单并进下一批的 mission 目标，复盘并进决策窗口，少让成员多读文件。
- `team_stats.py` 由交接附的 `团队数据.py` 改写：时段可以不填，用本机时区，读取失败时给出原因。对 Atelier3D 的 mission 运行，两个时段的忙闲、并行度和消息数与原脚本一致；对已归档的 mission 也能用。

## 独立审查（0.3.0，2026-12-20，未参与开发的子代理，两轮）

- 第一轮：D1、D8、D10 不通过，其余通过。阻塞 5 条，已改：
  - 换班后没人落实使用者批准的合并和决定 → 目标文件加「先落实上个窗口」；
  - 只改约定文件不生效 → 换班命令加 `crew update`；
  - 统筹者可能一直等顾问的“已就绪” → 写明不用等；
  - 第 0 步会擅自启动搭好的团队 → 使用者说可以才启动；
  - 旧提示词配新模板会冲突 → 不更新就另建项目前缀的角色。
- 第二轮：5 条都已解决，D8、D10 通过。新增阻塞 1 条（D1）：“报错就恢复旧任务”可能让新旧两个 mission 同时跑。改成前一行失败后面就不执行，并分两种情况写恢复办法。这处修改没有再请审查者看，用假的 `runner` 命令实测了 5 种情况（都成功，以及四条命令分别失败），失败后都不再往下执行。
- 统计脚本按建议改了：停止或重新拉起时结束上一段“忙”；超过 30 分钟没有状态更新的忙段单独提示；参数写错有明确报错。合成的“忙时停掉、10 小时后恢复”从误算 620 分钟变成 20 分钟。

## 独立审查（0.4.0，2026-12-22，GPT-6.3-Astra 外部只读审查，3 轮 + 使用者授权 1 轮定向复核）

- **审查命令**：`codex exec -m gpt-6.3-astra -s read-only --ephemeral`，基线 `dev` `c88032a`；设计阶段另由独立子代理（Carbon）完成 2 轮方案审查。
- **第 1 轮（10 项：1 P0 + 6 P1 + 3 P2）**：检出 Bash 换班脚本第 6 步内嵌 Python f-string 语法错误（P0）、启动预算未阻断停旧开新（P1）、快照异常时补救命令为空（P1）、L0 选项文案不匹配与 `add-role` `person only` 冲突及初始化缺首任 reviewer 挂载（P1）、公共尾注无条件写“立即提交”且差距未前置（P1）、`team_stats.py` 漏报停机/流末尾长忙段（P1）、顾问点对点回复与公共汇报规则冲突（P1）、倒序缓存负跨度（P2）、跨批僵尸误报（P2）、提示词写死目标 handle（P2）。全部修复并完成 PowerShell/Git Bash 12 组 + `team_stats.py` 10 组回归。
- **第 2 轮（关闭 6 项，新检出 4 项：1 P1 + 3 P2）**：检出双平台全量验活漏报预期名单外异常槽位（P1）、卸载后延迟 `stopped` 重开在岗区间（P2）、非字符串 `ts` 抛 `AttributeError`（P2）、`templates.md` 顾问 handle 未完全参数化（P2）。全部修复并扩充至 14 组换班 + 12 组统计回归。
- **第 3 轮（关闭 3 项，仅余 1 项 P2）**：`E1–E9`、`E11–E12` 及 `E13` 可观察范围全部通过，`SKILL.md` 实测 15,091 B（14.74 KB）、`links 12 bad 0`；检出 `team_stats.py` 的 `busy_intervals()` 未与 `slot_presence_intervals()` 共享 `removed` 过滤，合成卸载后延迟 `busy` 会产生虚假忙时与长忙告警。按 `dev-acceptance` 3 轮熔断交使用者拍板。
- **第 4 轮（使用者授权选项 A 定向复核 `E10`）**：补齐 `busy_intervals()` 的 `removed` 过滤并增加 2 组回归；独立复核验证卸载期活跃 0、重入岗无新 `busy` 为 0m、重入岗后新 `busy` 准确计入 5.0m，且未破坏任何既有回归；最终意见“E10 通过，P2-1 关闭，可以提交”。

## 待办

- （0.4.0）真实项目里验证：L0 原地续跑跨批覆盖旧 `Mission goal` 的遵循度；mission 内 coordinator 自调 `mission rename`、`session restart`、`session stop` 是否被 Runner 拒绝；开发者直连结对 `assistant` 的实际触发率与降噪效果；单 OS 换班脚本在真实 Runner（及原生 Linux/macOS）上实跑；真实 Runner 是否会在 `role_removed` 后发出延迟 `session_status`。
- （0.3.0）真实项目里验证：新 coordinator 只靠文件能否接住；`stop + resume` 对 Codex / Antigravity / pi 是否同样换 CLI 版本、以及恢复后是否带上新提示词或模型（Claude Code 空闲会话 `stop + resume` 已于 2026-12-20 实测可切版本并保留对话）。
- （0.3.0）`rt-secretary` 与新版 `rt-assistant` 提示词在 Runner 实跑验证。
0. （0.2.0）在真实项目里验证：决策窗口的格式与频率、常设授权是否被越界使用。
1. 真实项目里跑完一次"确认 → 实施一项 → 停下汇报"，验证实施阶段的关口。
2. 验证改后的 coordinator 提示词确实会等齐所有人的"已就绪"。
3. 槽位改运行时后，角色里的运行时专属参数是否会出问题，未验证。
