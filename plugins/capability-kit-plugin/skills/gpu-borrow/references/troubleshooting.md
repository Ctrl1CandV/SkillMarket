# Colab 排障

- 助手运行命令时输出 `Enter the authorization code` 和一个登录链接，然后报 `EOF when reading a line` 或 `Aborted`：本机没有存好的登录。停下，请用户在自己的终端按 [首次登录](../SKILL.md#用之前安装-uv-与首次登录) 做，不要反复重试。
- 浏览器已授权、CLI 仍每次要求登录：Windows 凭据管理器单条约有 2560 字节上限，Colab token 可能超过它。用 [首次登录](../SKILL.md#用之前安装-uv-与首次登录) 的包装命令，再跑 `inventory.py --only colab`，不要复制 token。
- `Scope has changed` 或盘点显示权限不足：用户在 [Google 授权管理](https://myaccount.google.com/permissions) 移除应用授权，再运行 `usage`，逐项勾选 Colab、Drive、Cloud 等权限。完成后看是否有 6 个 scope 和刷新 token。
- `new` 或 `run` 带 `--gpu` 返回 400：这个账号当前没有这一档卡的权益或配额，或者资源池暂时没有。换小一档或改 CPU，告诉用户；不要连续申请同一档。A100、H100 在资源紧张时常常分配超时。
- `run` 或 `exec` 在预热、下载权重、编译、渲染时报超时：`--timeout` 是“多久没有输出就判失败”，默认 30 秒。加大或设 `0`，或让脚本定期打印进度；同时自己估总时长和停止条件。
- `colab drivemount` 报 HTTP 400：浏览器里授权的 Google 账号和 CLI 登录的账号不是同一个。挂载 Drive 由用户本人在终端完成。
- 远端装包报缺 `libcudart.so.<版本>` 或 CUDA 不匹配：库的预编译版本和远端 CUDA 对不上。先 `nvidia-smi` 和 `python -c "import torch; print(torch.version.cuda)"` 看版本，再固定到匹配的包版本。
- `sessions` 有 `[?]` 残留，`stop` 报 `Session not found`：可能是后端残留。如果余额在掉，先试 `colab stop -s <端点名>`（0.8.1 起支持按端点停机）；还停不掉，请用户在 Colab 网页的“代码执行程序 → 管理会话”里终止对应实例。不要反复开新会话测试。
- `exec` 报 `Session not found`、404 或 401：后端已经回收了这台机器，本机记录会自动清理。`colab sessions` 核对后重新 `new`，从检查点续跑。
- 内核卡住不返回：`colab restart-kernel -s <名字>` 保留机器只重置内核；还不行就 `stop` 后重开。
- 开机成功、连远端内核时报 `SSLEOFError` 或 `Max retries exceeded`：多半是本机代理。检查 `HTTPS_PROXY`、`HTTP_PROXY` 指向的代理是否可用，换成能用的代理或去掉后重试。机器一般已自动回收，先 `colab sessions` 确认。
- 原生 Windows 的 `ssh`、`repl`、`drivemount`、`edit` 未做端到端验收。原生路径实在不可用时，可由用户在 WSL 安装官方 CLI，重新登录后从项目路径调用；WSL 备选路径未在这里验收。
