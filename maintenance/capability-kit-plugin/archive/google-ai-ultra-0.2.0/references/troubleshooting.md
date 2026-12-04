# 排障：按现象查

这些问题都在原生 Windows 10 上实际遇到过并已解决。先按现象找到对应条目，再动手。

## 1. 官方 `install.ps1` 报 `New-Guid` 或 `Expand-Archive` 错误

**现象**：`iwr … install.ps1 | iex` 报“无法将 New-Guid 项识别为 cmdlet”；手动 `Expand-Archive` 报“找不到 ExtractToDirectory 方法的重载”。

**原因**：机器上的 Windows PowerShell 和 .NET 版本较旧，安装脚本依赖的命令和方法不存在。

**处理**：不要去修官方脚本，改用本技能的 `scripts/install_gemini_api.py`。它下载 release 压缩包，用 `checksums.txt` 校验，用 Python 解压，再把安装目录加到用户 PATH。装完后，当前终端的 PATH 不会刷新，这一轮要写完整路径（脚本最后会打印出来）。

## 2. Colab 每次都要求重新登录

**现象**：已经在浏览器里授权成功，下一条 `colab` 命令仍然打印授权链接；`colab.log` 里能看到 `POST /token 200`，但下一个进程又 `Generated new state`。

**原因**：CLI 把 OAuth token 存进系统 keyring。Windows 凭据管理器单条上限 2560 字节（UTF-16 约 1280 字符），而 Colab 的 token JSON 约 2.5–3 KB，写入必然失败。CLI 只在 stderr 打一行警告，很容易漏看。

**处理**：通过本技能的 `scripts/colab.ps1` 调用 colab。它把 keyring 后端设为 `keyrings.alt.Windows.EncryptedKeyring`，token 存到当前用户的 DPAPI 加密文件里，没有长度限制。之后用 `doctor.py` 确认 `colab login token stored` 为 OK。

**自查**：判断是否登录成功，标准是 keyring 里能读到 token：`doctor.py` 显示 `scopes=6, refresh_token=True`。只看到浏览器提示“授权成功”不算数。

## 3. `Scope has changed from … to …`

**现象**：登录后报 `failed to fetch compute-unit info: Scope has changed from "…colaboratory …drive.file …cloud-platform…" to "…userinfo.email …userinfo.profile openid"`。

**原因**：Google 授权页对敏感权限是逐项勾选的。用户没勾 Colab、Drive、Cloud 这几项，只拿到 3 个基础 scope，换 token 时校验失败，token 也没有保存。

**处理**：让用户到 <https://myaccount.google.com/permissions> 移除这个应用的授权，再重新登录，在授权页**勾选全部权限**。完成后 `doctor.py` 应显示 6 个 scope。

## 4. `API_KEY_INVALID`，但 key 明明是对的

先检查本地变量，再怀疑服务端：

- **`.env` 前缀没剥掉**：文件里写的是 `KEY=AQ...`，读取时把整行当成 key，实际发出去的是 `KEY=AQ...`。用 `doctor.py --env-file <路径>` 看长度、前缀和变量名，按 SKILL.md 的写法读取。
- **key 放错变量**：放进 `GEMINI_ACCESS_TOKEN` 会被当作 Bearer token 发送，返回误导性的 `401 API_KEY_SERVICE_BLOCKED`。API key 只放 `GEMINI_API_KEY`。
- **用了 `GOOGLE_API_KEY`**：gemini-api 不读这个变量。

曾经有一次把前缀问题误判成“音频模型没权限”。只要遇到 key 相关报错，先跑 doctor。

## 5. 以为 key 已经配好了

`gemini-api models`（不带子命令）输出的是**内置的离线模型目录**，不联网，也不需要 key，所以不能用来测认证。要确认认证，用 `gemini-api whoami`（`--api-key` 一行显示来源，不是 `unset`），或者 `gemini-api models get <模型名>` 做一次真实请求。

## 6. 结算相关报错（退出码 1）

- 没在 AI Studio 领取赠金，或者没绑定 Cloud 结算：在 <https://aistudio.google.com> 左侧栏按提示完成。
- 没有预付：Gemini API 走 Cloud 结算时，**至少要预付 $5 并保持有余额**，才会扣用赠金。
- 用的不是订阅主账号：赠金只给主订阅人，家庭成员不能共享。

以上都要用户本人在网页上操作。

## 7. `colab run` 没等 VM 起来就失败

`colab run` 的默认 `--timeout` 是 30 秒（30 秒没有输出就判失败），而 VM 预热可能超过 30 秒。一律写 `--timeout 240`，长任务按需再调大。

## 8. `colab sessions` 里有一条清不掉的 `[?]` 记录

后端可能残留一条本地没有记录的幽灵会话（`[?]` 状态，`colab stop` 报 `Session not found`），`colab usage` 里 `Active assignments` 会多算 1。实测没有看到计费变化，可以等它自行过期。如果余额明显在掉，让用户去 Colab 网页端手动释放。

## 9. 原生 Windows 上还没验证过的 colab 命令

已验证：`version`、`usage`、`sessions`、`run`（CPU、T4）。

未验证：`ssh`、`repl`、`drivemount`、`auth`、`edit`。其中 `repl`、`auth`、`drivemount` 和不带 `-- CMD` 的 `ssh` 本来就需要真人终端，Agent 不要调用。要在 VM 上执行 shell 命令，用 `echo '!nvidia-smi' | colab exec -s <name>`。如果原生 Windows 实在跑不通，可以退到 WSL：在 WSL 里 `uv tool install google-colab-cli`，然后用 `wsl -d <发行版> -- bash -lc "cd '/mnt/d/…' && colab …"` 调用。
