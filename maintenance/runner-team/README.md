# runner-team 维护记录

## 版本

- **0.1.0（2026-12-18）**：按[确认单](brief-2026-12-18.md)重写草稿。变成参考角色库、按需挑选；通用角色加 `rt-` 前缀跨项目复用，槽位用 `--as` 改回短名，项目细节进 crew 共同约定；模型钉在槽位上；"接手已有团队"压成短节。另加主流模型参考页（使用者要求，标明仅供参考）。

## 文件

- 技能：[SKILL.md](../../runner-team/SKILL.md)、[roles.md](../../runner-team/references/roles.md)、[templates.md](../../runner-team/references/templates.md)、[pitfalls.md](../../runner-team/references/pitfalls.md)、[models.md](../../runner-team/references/models.md)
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

## 待办

1. 真实项目里跑完一次"确认 → 实施一项 → 停下汇报"，验证实施阶段的关口。
2. 验证改后的 coordinator 提示词确实会等齐所有人的"已就绪"。
3. 临时审查 `mission add-role ... rt-reviewer --handle reviewer` 还没实跑；`rt-reviewer` 角色尚未在 Runner 建，第一次真实使用时按技能建。
4. 槽位改运行时后，角色里的运行时专属参数是否会出问题，未验证。
