# Gemini API：检查、安装和配置

`<skill>` 指 `capability-route` 的 `SKILL.md` 所在目录。命令从用户项目目录运行。两个检查及读取脚本最低需要 Python 3.7（盘点用 `stdout.reconfigure`）；安装脚本在 Windows 最低为 3.9（ZIP 路径检查用 `Path.is_relative_to`），macOS/Linux 需要支持 `tarfile` 的 `data` 过滤器，通常是 Python 3.12 或带该功能回移的版本。Windows 的 `python` 如果只打开微软商店，用 `where.exe python` 找真实解释器，填入完整路径。

## 1. 先检查，不联网

```text
python -I "<skill>/scripts/inventory.py" --only gemini
python -I "<skill>/scripts/inventory.py" --only gemini --env-file .env
```

第一条默认检查用户级文件。第二条只在用户明确选了项目文件时用。`cli` 应为 `OK`。直接用 CLI 看 `credential`；通过插件加载文件则看 `env_file`，此时 `credential` 为 `MISS` 也可以用。两种检查均不验证服务端或账单。不要用 `gemini-api models` 测认证，它不带子命令时只打印离线目录。

## 2. 缺程序再安装（会联网）

先说明安装目标，用户同意后运行：

```text
python -I "<skill>/scripts/install_gemini_api.py"
python -I "<skill>/scripts/install_gemini_api.py" --version v0.5.1
```

安装器从官方 GitHub release 下载指定平台的压缩包和 `checksums.txt`。校验通过后才解压；校验文件下载失败或未发布时默认停止。如果用户另行同意承担未校验下载的风险，可显式加 `--allow-unverified`。文件在但没有对应条目、条目不唯一或校验不匹配时仍会停止。

Windows 默认安装到 `%LOCALAPPDATA%\Programs\gemini-api` 并加入用户 PATH；`--dest` 可改目录，`--no-path` 可跳过 PATH 修改。旧终端不会刷新 PATH，本轮可用安装器打印的完整路径。macOS/Linux 默认写 `~/.local/bin`，也可由用户选用官方安装脚本。旧版 Windows PowerShell 的官方安装器可能报 `New-Guid` 或 `Expand-Archive` 错误，此时用上述 Python 安装器。只写 SDK 代码时，可从官方文档查 CLI 和 SDK 参数，无需为此另装全局技能。

## 3. 用户本人领取赠金并配置 key

下面的操作由用户本人在浏览器或自己的终端完成。领取、结算和创建 key 需要联网，文件导入和盘点不联网。助手只负责讲清楚在哪、点什么；不要让用户把 key 发进聊天，助手也不替用户操作账单。规则核对于 2026-12-06，来源是 [Google Developer Program 权益说明](https://developers.google.com/profile/help/benefits)、[Gemini API key 文档](https://ai.google.dev/gemini-api/docs/api-key) 和 [Gemini API 结算文档](https://ai.google.dev/gemini-api/docs/billing)。

### 3.1 领订阅赠金（不用赠金、直接自费的跳过）

| 订阅 | 每月 Google Cloud 赠金 |
|---|---|
| Google AI Pro | $10 |
| Google AI Ultra 5x | $40 |
| Google AI Ultra 20x | $100 |

1. 用订阅的主账号打开 [Google Developer Program 权益页](https://me.developers.google.com/benefits)。还没加入的账号会看到“构建未来”和 **加入计划**（Join the program）按钮，先点它加入 Google 开发者计划，加入后才出现赠金卡片；加入之前的月份不补发。家庭组成员不能共享这项权益。
2. 在 Google Cloud 赠金卡片上选一个 Cloud 结算账号（没有就按提示新建并绑定付款方式），勾选 **Always use this billing account**，以后每月的赠金自动进这个账号。不勾就得每月回来手动领。页面给的是促销码而不是下拉框时，到 [Cloud 兑换页](https://console.cloud.google.com/billing/redeem) 粘贴兑换。
3. 赠金按首次领取日每月发一次（不是自然月初），每笔 12 个月后过期。领取状态和已入账的赠金都在权益页看。

### 3.2 让 AI Studio 的项目用上这个结算账号

1. 打开 [AI Studio 的项目页](https://aistudio.google.com/projects)。列表只显示已导入的项目，看不到已有的 Google Cloud 项目时，先点右上角 **导入项目**（Import projects）。在要用的项目那一行，**结算层级**（Billing Tier）一列有设置结算的按钮（英文界面为 **Set up billing**，中文界面免费层级的项目可能显示为 **付款金额为必填项**，**状态** 列显示 **需要采取行动**），点它关联上一步的结算账号。
2. 新账号默认是预付（Prepay），按页面要求先充值，最低 $5。预付账号要先有充值才能用促销赠金；用的时候先扣赠金、再扣充值。预付余额归零时，这个结算账号下的所有 key 都会报错，直到再充值。
3. 余额、赠金和账单看 [AI Studio 结算页](https://aistudio.google.com/billing)（中文界面标题“Gemini API 结算”，上面有“符合条件的 GCP 赠金”），各 key 的用量看 [用量页](https://aistudio.google.com/usage)（可按“所有 API 密钥”筛到单个 key）。速率限制和支出分别在侧栏的 [速率限制](https://aistudio.google.com/rate-limit) 与 [支出](https://aistudio.google.com/spend) 页。

### 3.3 创建 key

在 [AI Studio 的 API Keys 页](https://aistudio.google.com/api-keys)（旧地址 `/apikey` 会跳到这里）点 **创建 API 密钥**（Create API key），选上一步关联了结算的项目。2026-05-28 起新建的都是授权 key（绑定一个服务账号）。没加限制的旧式标准 key 会被服务端拒绝，以前建的 key 报 401 时在这里重新建一个。

### 3.4 key 放哪

任选一种，推荐按表中顺序：

| 放法 | 怎么做 | 适合 |
|---|---|---|
| 系统钥匙串 | 用户在自己的终端运行 `gemini-api configure`，按提示粘贴 key | 本机长期用 CLI，推荐 |
| 用户环境变量 `GEMINI_API_KEY` | Windows：开始菜单搜“编辑账户的环境变量”，在用户变量里新建 `GEMINI_API_KEY`；macOS/Linux：在 `~/.zshrc` 或 `~/.bashrc` 末尾加 `export GEMINI_API_KEY=<key>`。新开的终端才生效 | 既用 CLI，也用官方 SDK 写代码 |
| 用户级 `.env` | Windows 为 `%USERPROFILE%\.config\gemini-api\.env`，macOS/Linux 为 `~/.config/gemini-api/.env` | 同一系统用户的所有项目共用，支持多个 key |
| 项目 `.env` | 加进项目的 `.gitignore`，用下面的读取脚本显式指定 | 项目单独用，不自动搜索 |

**跨项目共用**：只需在用户级文件里配置一次。文件为明文，放在仅自己可读写的目录，不同步到仓库。Windows 检查目录的安全权限；macOS/Linux 已有文件若允许其他人访问，导入前先执行 `chmod 600 ~/.config/gemini-api/.env`。单个 key 用 `GEMINI_API_KEY`，多个按 `GEMINI_API_KEY1`、`GEMINI_API_KEY2`、`GEMINI_API_KEY3` 命名，每行 `变量名=值`。编号为不带前导零的正整数。不指定时优先用无编号项，否则取最小编号。显式指定的编号不存在就停止，不换号、不重试。

已有项目文件时，用户本人在该项目目录执行一次：

```text
python -I "<skill>/scripts/gemini_env.py" --import-from .env
```

只追加缺少的 Gemini key，不迁移其他变量，不改源文件。同名同值跳过，同名不同值或格式校验失败则不写入，请自行检查。原来的无编号默认项会保留。导入后在任意项目重跑盘点即可，不用向助手粘贴文件内容。

- CLI 只读 `GEMINI_API_KEY`，忽略 `GOOGLE_API_KEY`。官方 SDK 两个都读，两个同时存在时 `GOOGLE_API_KEY` 优先，所以不要再设一个值不同的 `GOOGLE_API_KEY`。key 也不要放进 `GEMINI_ACCESS_TOKEN`。
- 不要用 `setx` 或直接在命令行里写 key，它会留在命令历史里。用上面的设置界面或编辑器。
- 远端代码（例如 Colab 上的脚本）需要 key 时先问用户；能在本机调用就不要把 key 发到远端。

### 3.5 确认

官方 CLI 本身不读这个 `.env`。用文件时，将示例中的 `gemini-api` 换成下面的读取脚本。它只给 CLI 子进程设置选中的 `GEMINI_API_KEY`，不修改父进程，不把值写进命令行。下面依次为全局默认、检查并使用全局 2 号、显式指定项目文件：

```text
python -I "<skill>/scripts/gemini_env.py" -- generate "示例预览" --dry-run -o json
python -I "<skill>/scripts/inventory.py" --only gemini --key-index 2
python -I "<skill>/scripts/gemini_env.py" --key-index 2 -- generate "示例预览" --dry-run -o json
python -I "<skill>/scripts/gemini_env.py" .env -- generate "示例预览" --dry-run -o json
```

读取脚本与盘点共用同一解析器。文件用 UTF-8（允许 BOM），接受 LF 或 Windows CRLF。允许行首、等号两侧及值外围有空白；允许可选的 `export `。值可不加引号，也可用一对单引号或双引号；引号内的空白属于值，API key 不能含空白。整行注释和其他变量会被忽略；不执行内容，不展开变量，不解释不配对的引号或行尾注释。不接受同名变量的多次赋值、错误变量名或单独一串 key。

`--dry-run` 只预览请求，不联网、不计费，但预览可能含明文提示词或媒体编码，不要贴到共享日志。普通 API 调用会联网，可能上传数据和扣额度。出错见 [gemini-troubleshooting.md](gemini-troubleshooting.md)。
