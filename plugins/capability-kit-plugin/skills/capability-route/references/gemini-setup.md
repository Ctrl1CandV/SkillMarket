# Gemini API：检查、安装和配置

`<skill>` 指 `capability-route` 的 `SKILL.md` 所在目录。命令从用户项目目录运行。两个检查及读取脚本最低需要 Python 3.7（盘点用 `stdout.reconfigure`）；安装脚本在 Windows 最低为 3.9（ZIP 路径检查用 `Path.is_relative_to`），macOS/Linux 需要支持 `tarfile` 的 `data` 过滤器，通常是 Python 3.12 或带该功能回移的版本。Windows 的 `python` 如果只打开微软商店，用 `where.exe python` 找真实解释器，填入完整路径。

## 1. 先检查，不联网

```text
python -I "<skill>/scripts/inventory.py" --only gemini
python -I "<skill>/scripts/inventory.py" --only gemini --env-file .env
```

第二条只在用户明确选了项目文件时用。`cli` 和 `credential` 为 `OK` 表示程序可执行且有本地 key 来源。若使用项目文件，`env_file` 为 `OK` 表示可经下面的读取脚本传给 CLI。两种检查均不验证服务端或账单。不要用 `gemini-api models` 测认证，它不带子命令时只打印离线目录。

## 2. 缺程序再安装（会联网）

先说明安装目标，用户同意后运行：

```text
python -I "<skill>/scripts/install_gemini_api.py"
python -I "<skill>/scripts/install_gemini_api.py" --version v0.5.1
```

安装器从官方 GitHub release 下载指定平台的压缩包和 `checksums.txt`。校验通过后才解压；校验文件下载失败或未发布时默认停止。如果用户另行同意承担未校验下载的风险，可显式加 `--allow-unverified`。文件在但没有对应条目、条目不唯一或校验不匹配时仍会停止。

Windows 默认安装到 `%LOCALAPPDATA%\Programs\gemini-api` 并加入用户 PATH；`--dest` 可改目录，`--no-path` 可跳过 PATH 修改。旧终端不会刷新 PATH，本轮可用安装器打印的完整路径。macOS/Linux 默认写 `~/.local/bin`，也可由用户选用官方安装脚本。旧版 Windows PowerShell 的官方安装器可能报 `New-Guid` 或 `Expand-Archive` 错误，此时用上述 Python 安装器。只写 SDK 代码时，可从官方文档查 CLI 和 SDK 参数，无需为此另装全局技能。

## 3. 用户本人领取赠金并配置 key

1. 用户打开 [Google AI Studio](https://aistudio.google.com)，这一步会联网。Google AI Pro 和 Ultra 主订阅都有每月 Google Cloud 赠金，额度不同。若使用赠金，按页面提示领取、绑定结算，预付要求以结算页为准；历史记录为至少 $5。详见 [pricing.md](pricing.md)。
2. 用户在 AI Studio 创建 API key。不要把 key 发进聊天，也不要让助手替用户操作账单。
3. 推荐在自己的终端运行 `gemini-api configure`，按提示录入 key。这是本机配置，CLI 在系统钥匙串可用时用它保存密钥。也可把 key 放在自己项目的 `.env` 里，将此文件加入项目的 `.gitignore`。文件中写 `GEMINI_API_KEY=<key>`；不要写到 `GOOGLE_API_KEY` 或 `GEMINI_ACCESS_TOKEN`。
4. 重跑盘点。使用项目文件时，下面是 Git Bash 和 PowerShell 通用的读取命令；将最后的参数换成已获准的 CLI 调用。命令只给子进程设置变量，不输出 key，不把 key 放进命令行参数。

```text
python -I "<skill>/scripts/gemini_env.py" .env -- generate "示例预览" --dry-run -o json
```

读取脚本与盘点共用同一解析器。文件用 UTF-8（允许 BOM），接受 LF 或 Windows CRLF。允许行首、等号两侧及值外围有空白；允许可选的 `export `。值可不加引号，也可用一对单引号或双引号；引号内的空白属于值，API key 不能含空白。整行注释和其他变量会被忽略；不执行内容，不展开变量，不解释不配对的引号或行尾注释。不接受同名变量的多次赋值、错误变量名或单独一串 key。

`--dry-run` 只预览请求，不联网、不计费，但预览可能含明文提示词或媒体编码，不要贴到共享日志。普通 API 调用会联网，可能上传数据和扣额度。出错见 [gemini-troubleshooting.md](gemini-troubleshooting.md)。
