# Gemini API 排障

| 现象 | 怎么处理 |
|---|---|
| 旧 Windows PowerShell 的官方安装器报 `New-Guid` 或 `Expand-Archive` | 改用 [Gemini 安装](gemini-setup.md) 中的 Python 安装器。当前终端不会刷新 PATH，先用安装器打印的完整路径。 |
| `API_KEY_INVALID` 或 401 | 跑 `inventory.py --only gemini`。文件凭据看 `env_file`；按需加 `--key-index 2` 或 `--env-file .env`，再用 `gemini_env.py` 加载。直接运行 CLI 不读插件的 `.env`。不要把 key 放进 `GEMINI_ACCESS_TOKEN` 或 `GOOGLE_API_KEY`。2026-05-28 之前建的、没加限制的旧式 key 会被拒绝，请用户在 AI Studio 重新建一个（见 [创建 key](gemini-setup.md#33-创建-key)）。 |
| `gemini-api models` 能执行，但真实请求失败 | 这个命令不带子命令时只列离线目录。盘点的 `credential` 也只表示本机找到来源；服务端拒绝时，请用户检查 key 所属项目和结算。 |
| 结算相关报错或退出码 1 | 让订阅主账号在 [AI Studio](https://aistudio.google.com) 核对领取、绑定、预付和可用余额。家庭共享成员不能代替主账号领取。网络、限流和服务错误也可能返回 1；先查原任务，不立刻重交。 |
| 退出码 2 或 3 | `2` 先看对应命令的 `--help`；`3` 先查本机凭据，再让用户核对服务端的权限与结算。 |

Colab 授权和会话问题见 `gpu-borrow` 技能（同在插件的 `skills/` 目录下）的 [排障说明](../../gpu-borrow/references/troubleshooting.md)。
