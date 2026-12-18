# Runner 的坑（按 0.22.1 实测）

- **不传 `--model` 就是继承。** Runner 里存成 `model: null`，实际用的是该 CLI 自己的默认设置，设置一变模型就跟着变，事后说不清当时跑的是哪个。每个槽位都要显式写明。
- **`--model ""` 是清空**，不是“保持不变”。改一个字段时，只传那一个参数。
- **角色是全局的，handle 不能改名。** 一个项目的专属提示词占了 `coordinator` 这种名字，别的项目就用不了。通用角色用 `rt-` 前缀，槽位用 `crew add --as` 改回短名。handle 长 1–32 个字符。
- **自带的 `coder` / `reviewer` 模板不是只读的。** `reviewer` 带 `--sandbox workspace-write`，不要拿来当独立审查。
- **mission 会话以“跳过权限确认”运行。** 不会弹窗请示，安全边界只能靠提示词和共同约定守。不要把不可信的目录设成 mission 的工作目录。
- **`mission add-role` / `remove-role` 只有使用者能用。** 成员不能自己加人，coordinator 只能把命令交给使用者。
- **在 Runner 聊天里启动 mission 会自动链接这个聊天。** 之后“需要你 / 失败 / 结束”都会回报到那里，交接时要 `mission unlink`。`--no-report` 仍然是链接，不能代替 unlink。
- **改角色或模型只对新会话生效。** 运行中的槽位要重启（丢掉该槽位的对话），或者等下一个 mission。
- **导出不保留全部启动参数。** `role export` / `crew export` 看不到 permission 和 args，重建以 README 里的命令为准。
- **任务通知默认可能是关的。** 使用者要看侧栏的“需要回答”，或者在设置里打开任务通知。
- **不是 git 仓库就没有 worktree。** 不要加 `--worktree`；建仓库和提交规则由使用者定。
- **额度是共用的。** 同一订阅下的多个槽位共用 5 小时和周额度。开 mission 前请使用者看一眼侧栏用量，给快耗尽的通道定好备用（例如 Codex 不够时，审查改用 pi）。
- **coordinator 可能抢跑。** 实跑中出现过 coordinator 没等齐成员的"已就绪"就提交方案。提示词里要写明"缺谁就结束本轮等它"；搭建者核对 feed 时，确认就绪消息早于方案。
- **角色存的是运行时专属参数。** 角色建在 claude-code 上，会带 `--permission-mode acceptEdits` 这类参数；槽位改成别的运行时后能不能正常启动没验证过。要换运行时就另建角色，启动后看 `mission show` 里有没有崩溃。
- **等待不要轮询。** 成员等消息时结束本轮，Runner 会推 `[inbox]`。搭建者核对一次 feed 就走，不开看门循环。
