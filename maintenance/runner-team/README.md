# runner-team 维护记录

## 版本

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

## 待办

- （0.3.0）真实项目里验证：新 coordinator 只靠文件能否接住；一批一个 mission 的开工阅读花费是否划算；换班命令整段粘贴是否顺利；停止再恢复后是否真的换了 CLI 版本、会不会带上新提示词；mission 里的 coordinator 能不能自己开下一个 mission。
- （0.3.0）`rt-assistant`、`rt-secretary` 还没在 Runner 建过，提示词没实跑。
0. （0.2.0）在真实项目里验证：批次推进、决策窗口的格式与频率、审查者先空闲再开工、常设授权是否被越界使用。
1. 真实项目里跑完一次"确认 → 实施一项 → 停下汇报"，验证实施阶段的关口。
2. 验证改后的 coordinator 提示词确实会等齐所有人的"已就绪"。
3. 临时审查 `mission add-role ... rt-reviewer --handle reviewer` 还没实跑；`rt-reviewer` 角色尚未在 Runner 建，第一次真实使用时按技能建。
4. 槽位改运行时后，角色里的运行时专属参数是否会出问题，未验证。
