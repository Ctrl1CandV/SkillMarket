# Colab 排障

- 浏览器已授权、CLI 仍每次要求登录：Windows 凭据管理器单条约有 2560 字节上限，Colab token 可能超过它。用 [首次登录](../SKILL.md#用之前安装-uv-与首次登录) 的包装命令，再跑 `inventory.py --only colab`，不要复制 token。
- `Scope has changed` 或盘点显示权限不足：用户在 [Google 授权管理](https://myaccount.google.com/permissions) 移除应用授权，再运行 `usage`，逐项勾选 Colab、Drive、Cloud 等权限。完成后看是否有 6 个 scope 和刷新 token。
- `run` 预热时超时：加 `--timeout 240`；长任务无输出时间更长时按需调整，并安排总体时长和停止条件。
- `sessions` 有 `[?]` 残留，`stop` 报 `Session not found`：可能是后端残留。如果余额在掉，请用户在 Colab 网页检查并释放对应实例；不要反复开新会话测试。
- 原生 Windows 的 `ssh`、`repl`、`drivemount`、`auth`、`edit` 未做端到端验收。原生路径实在不可用时，可由用户在 WSL 安装官方 CLI，重新登录后从项目路径调用；WSL 备选路径未在这里验收。
