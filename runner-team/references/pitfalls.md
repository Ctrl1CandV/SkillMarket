# Runner 的坑（按 0.22.1 实测）

## 搭队和配置

- **不写 `--model` 就跟着命令行工具的默认走，会悄悄变。** 每个槽位都写明运行时、模型、强度。`--model ""` 是清空。
- **角色是全局的，建好后不能改名。** 改提示词会影响别的项目以后的新会话。
- **角色按运行时建。** 换运行时就另建一个，免得参数冲突；`crew add` 里的 `--runtime` 写角色自己的那个。自带的 `reviewer` 模板能写文件，别拿来当独立审查者。
- **只改文件不生效。** 约定要 `runner crew update <crew> --conventions-file`，提示词要 `runner role update`，模型要 `runner crew set`；都只对之后新开的会话有效。
- **同一个角色开多个槽位会认错身份**，前提是提示词里写死了短名。提示词不写短名，派活时写清给谁。
- 任务里的会话都跳过权限确认，不会弹窗；建角色时的 `--permission` 只影响单独聊天，可以不写。不要把不可信的目录当工作目录。

## 任务和成员

- **`mission add-role` 和 `remove-role` 只有使用者能跑。** 所以常用的角色一开始就放进 crew，少让他动手。
- **移除过的短名，在同一个任务里不能再用。** 只能换新名字，如 `reviewer-2`。想要一个全新的会话，用 `session restart`，不用移除再加。
- **统筹者自己能跑**（已实测）：`runner session restart / stop / resume`、`runner crew update / set / export`、`runner role create / update`。`session restart` 在 Claude、Antigravity、Codex 的会话上都成功过。
- `runner session list` 只列单独聊天。成员的会话 ID 在 `runner mission show <任务> --json` 的 `sessions` 里。
- **成员卡在长回合里要急停**：`runner session stop <会话 ID>`，发消息说清新方向，再 `runner session resume <会话 ID>`，对话还在。
- **Claude 会话被转进后台后，`resume` 会报崩溃。** 先 `claude agents --json --all` 找到它，`claude stop <短 ID>`，再 `runner session resume`。这时别用 `session restart`，会丢掉整段对话。
- 不带 `--to` 的消息会唤醒所有人，每个人都要重读一遍上下文。

## 和使用者之间

- `runner ask` 退出码 0 只表示问题发出去了，答案从收件箱来。使用者在终端直接回答也算数，但侧栏的提问不会自动消掉，请他点掉。
- 任务通知可能是关着的，提醒他留意侧栏的“需要回答”。
- 订阅额度命令行看不到，请他看侧栏。
- 在 Runner 聊天里开任务会自动关联这个聊天，交接时要 `runner mission unlink`。
- 任务外面用 `runner msg post --mission <任务> --to <短名>` 发的消息，会显示成使用者本人说的。没有他的明确要求不要用。

## Windows 和命令行

- PowerShell 里的 `python` 可能是应用商店的占位程序，退出码 9009。给使用者的命令写 Python 的绝对路径。
- PowerShell 里 `@文件` 要加引号，否则报错。以带引号的程序路径开头的命令，前面加 `&`。
- `pi -p` 会先读完标准输入，输入没关就一直等。Bash 里结尾加 `< /dev/null`，PowerShell 里开头加 `$null |`。
- 双引号里的反引号会被命令行吃掉。长内容写进文件，消息里给路径；`--task-file` 写绝对路径。
- 多行命令粘贴到终端可能乱序。给使用者的只给一行。
- 不是 Git 仓库就不能用 `--worktree`。
