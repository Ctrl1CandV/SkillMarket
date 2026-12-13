# 配置、模型和产物存储

表中的项目目录指用户当前工作的目录，不是技能安装目录。跨技能说明指插件 `skills/` 下对应的技能。

| 东西 | 默认位置 | 能不能改位置 | 里面有没有秘密 | 怎么看状态（不显示内容） | 怎么清理或撤销 |
|---|---|---|---|---|---|
| Gemini API key | `gemini-api configure` 优先写系统钥匙串；CLI 也识别 `~/.config/gemini-api/config.yaml`。插件的 `gemini_env.py` 默认读用户级 `~/.config/gemini-api/.env`（明文） | [可指定其他文件或编号](gemini-setup.md#34-key-放哪) | 有 | `inventory.py --only gemini`；指定项目文件加 `--env-file .env`，选编号加 `--key-index 2` | `gemini-api configure --clear api-key` 只清 CLI 保存的 key；另由用户删除文件中相应赋值、清除环境变量。泄露时在 AI Studio 撤销或轮换 |
| `gemini-api` 程序 | Windows `%LOCALAPPDATA%\Programs\gemini-api`，安装器默认加入用户 PATH；macOS/Linux `~/.local/bin` | `--dest` 改目录，`--no-path` 不改 PATH | 程序文件不存 key | `inventory.py --only gemini` | 删除相应程序；若安装器曾添加专用 PATH 项，由用户移除该项 |
| meshcraft 程序（`hullyeah` / `bonedry` / `sculta-3d`） | 原生 `hullyeah` 与 `bonedry` 默认在 Windows `%LOCALAPPDATA%\Programs\meshcraft`（安装器默认加入用户 PATH）、macOS/Linux `~/.local/bin`；`sculta-3d` 经 `npx` 运行在 npm 缓存，或由 `npm i -g` 装到全局 npm 目录 | `--dest` 改目录，`--no-path` 不改 PATH | 不存任何凭据或网络账号 | `inventory.py --only meshcraft` 或 `install_meshcraft.py --check` | 删除对应可执行文件与用户 PATH 项；`sculta-3d` 按需清理 npm 缓存或 `npm uninstall -g sculta-3d` |
| Colab 登录 token | 原生 Windows 包装器用当前用户 DPAPI 文件；盘点检查 `%LOCALAPPDATA%\Python Keyring\wincrypto_pass.cfg`（未核实本机该文件的实际落盘）；其他系统走官方系统钥匙串，记录位置未核实 | 包装器未提供改路径参数 | 有，Windows 文件受当前用户加密，可能还存其他条目 | `inventory.py --only colab` 看 scope 数量及是否有刷新 token；不显示 token | 用户在 [Google 账号授权管理](https://myaccount.google.com/permissions) 撤销 Colab 授权；若清理本地，按钥匙串条目清，不整文件删除其他凭据 |
| Colab CLI | Windows 由 `uvx` 运行 `google-colab-cli==0.8.1`，工具包在 uv 缓存（`uv cache dir` 可查）；macOS/Linux 可经 `uv tool install` 安装 | Windows 可用 `UV_CACHE_DIR` 调整 uv 缓存，`COLAB_CLI_VERSION` 更换固定版本 | CLI 包不存登录 token | `inventory.py --only colab` 查 `uvx`；包装器 `version` 查实际运行版本，缓存不足时可能联网 | 用户用 `uv cache clean google-colab-cli` 清缓存；经 `uv tool install` 安装的用 `uv tool uninstall google-colab-cli` |
| GPT 订阅登录 | 官方 Codex 自己的认证存储，文件位置随客户端后端而定，未核实；本插件不读取或修改。官方图片副本在 Codex 主目录 `generated_images/<线程>/`，会话另有历史 | `CODEX_HOME` 可改变客户端主目录；本插件不改认证存储 | 登录存储有凭据；历史和图片可能含隐私 | `codex login status` 或 `inventory.py --only gpt`；图像副本位置看任务回执 | 用户用官方 `codex logout`；客户端内的历史和图片副本由用户另行清理 |
| imagecraft 绑定配置 | Windows `%LOCALAPPDATA%\imagecraft\config.json`；其他系统 `$XDG_STATE_HOME/imagecraft/config.json` 或 `~/.local/state/imagecraft/config.json` | `IMAGECRAFT_HOME` 或技能的 `--config` | 不存登录，含机器名、本机路径和端点 | `inventory.py --only imagecraft` 检查默认路径或 `IMAGECRAFT_HOME` | 删除不用的绑定配置或重新 `configure`；不影响 ComfyUI 或模型 |
| 生图模型权重 | 所绑定 `ComfyUI/models/` 下的 `diffusion_models/`、`text_encoders/`、`vae/` | 绑定时可用 `--models-root`，也可沿用 ComfyUI 的额外模型路径映射 | 通常是权重而非凭据；自训权重可能含私有信息 | `imagecraft.py models plan` 查模型，不显示登录内容 | 先确认其他工作流不再共用，再删不用的权重 |
| docvision 运行环境 | Windows `%LOCALAPPDATA%\docvision\envs\`；其他系统 `$XDG_DATA_HOME/docvision/envs/` 或 `~/.local/share/docvision/envs/`。配置在 Windows `%APPDATA%\docvision\config.json`，其他系统 `$XDG_CONFIG_HOME/docvision/config.json` 或 `~/.config/docvision/config.json` | 可显式绑定既有环境，`DOCVISION_CONFIG` 改配置位置 | 环境不要求保存凭据；配置可能含本机路径 | `inventory.py --only docvision`；实际绑定看 `docvision.py doctor --json` | 先切换离开旧环境、核对回滚需要，再移除独立环境 |
| docvision OCR 模型 | 用户数据目录下的 `docvision/models/`；安装分代在 `installations/<ID>/`，旧引擎可能还用自己的路径 | `DOCVISION_MODELS` 或 `setup --models-dir`；配置可固定活动引擎模型目录 | 通常是权重而非凭据 | `inventory.py --only docvision` 查目录，`docvision.py doctor --json` 查活动路径 | 确认不用作当前推理或回滚后删除未使用的模型目录 |
| PaddleOCR token | 用户数据目录 `docvision/credentials.env`，Windows `%LOCALAPPDATA%\docvision\credentials.env`；其他系统 `$XDG_DATA_HOME/docvision/credentials.env` 或 `~/.local/share/docvision/credentials.env`。旧版本写在技能的 `.credentials.env` | `DOCVISION_CREDENTIALS` 可指定私有凭据文件的绝对路径；解析顺序见 `docvision` 的远程接口说明 | 有，旧文件也不要共享 | `inventory.py --only docvision` 只查文件；用户可用 `docvision.py credentials show` 看设置状态 | `docvision.py credentials remove`；需撤销 token 时在签发平台处理 |
| imagecraft 产物 | 项目 `.imagecraft/`（包括 briefs、jobs、scratch、evidence） | 可显式指定 `--output` | 可能含私有参考图和提示词 | 看目录、任务回执和验收记录 | 导出要保留的图后删除项目工作目录；Codex 副本单独清 |
| meshcraft 产物 | 项目 `.meshcraft/`（`.sculta`/`.bd` 脚本、`.glb`/`.step`/`.stl`/`.3mf`/`.svg` 与质检 PNG） | 命令行 `--out` 可改 | 可能含私有产品尺寸与结构设计 | 打开 4 视图 PNG、黏土图或 8 帧接触表核对，检查 `--critique` 告警 | 保留交付的 `.glb`/图纸后删除项目 `.meshcraft/`，不影响用户级程序 |
| Gemini 媒体产物 | 项目 `.gemini-out/`（本插件约定） | CLI 的 `--out` | 可能含私有图、音视频、转写 | 看文件、大小，媒体用 `ffprobe`；有能力时打开复核 | 确认交付后删除对应文件；云端上传文件不是本地副本 |
| docvision 产物 | 项目 `docvision-out/`，含页图、中间件和精读记录 | `--output` 可改 | 可能含文档原文 | `docvision.py verify` 查结构，再对原图核对 | 保留必要证据后删输出目录，不影响用户级模型和环境 |
| gpu-borrow 产物 | 日志重定向和下载目标由用户指定，建议项目 `colab-out/`；远端默认工作目录 `/content` | 修改本地目标或脚本的远端路径 | 可能含脚本输出、数据和模型 | 本地查退出结果、日志、文件大小和校验值；会话看 `colab sessions` | 下载要保留的结果后停机，清理项目副本前先确认交付 |

生图绑定、模型和 GPT 说明见 `imagecraft` 的 [deployment.md](../../imagecraft/references/deployment.md) 与 [cloud-fallback.md](../../imagecraft/references/cloud-fallback.md)。OCR 说明见 `docvision` 的 [local-setup.md](../../docvision/references/local-setup.md) 与 [remote-apis.md](../../docvision/references/remote-apis.md)。video-craft 自带的本机语音模型见 video-craft 的 `references/voice.md`。

换电脑或重装时，在新系统重新登录 Codex、Colab，重新录入 Gemini key 和 PaddleOCR token，不搬旧机器的加密凭据。可以拷贝模型权重和已获准迁移的产物；运行环境按新系统重建，绑定配置按新路径重新生成。

分享技能目录或项目目录前排除 `.env`、`.credentials.env`、`credentials.env`、认证和本机绑定文件，以及没有授权共享的缓存、提示词、页图、参考图和产物。也要检查 Git 历史、压缩包和外部客户端副本；删本地文件不能撤销已经披露的 key。
