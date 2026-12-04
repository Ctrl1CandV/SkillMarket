# 任务 05a：能力补位插件——总览技能、三个新技能和插件说明

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：
  - `plugins/capability-kit-plugin/README.md`
  - `plugins/capability-kit-plugin/skills/capability-route/`
  - `plugins/capability-kit-plugin/skills/clipgen/`
  - `plugins/capability-kit-plugin/skills/soundgen/`
  - `plugins/capability-kit-plugin/skills/gpu-borrow/`
  - `maintenance/capability-kit-plugin/`
- 只读：`plugins/capability-kit-plugin/skills/docvision/`、`plugins/capability-kit-plugin/skills/imagecraft/`（另一份任务 05b 同时在改这两个目录，你不要动）；`maintenance/capability-kit-plugin/archive/google-ai-ultra-0.2.0/`（旧技能的原样存档，是你的主要素材）；`maintenance/google-ai-ultra/`（旧技能的维护记录，里面有哪些功能实测过）。
- 临时目录：`C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/capkit-a`
- 报告：`maintenance/capability-kit-plugin/reports/build-a-2026-12-03.md`

## 一、这个插件是什么

用户的想法：当前模型或这台机器做不到某件事时（看不了图、出不了图、做不了视频、音乐、语音，或没有显卡），借助外部资源补上——Gemini 订阅赠金、GPT 订阅、本机显卡上的开源模型、OCR 的 API、Colab 的 GPU。用户明确要求把两件事讲清楚：

1. 什么情况下用什么方案。
2. 每个方案的具体流程和操作指引，包括东西存在哪：API key、模型文件、订阅登录、产物。

插件名 `capability-kit`，中文叫“能力补位”。原来的三个独立技能 `docvision`、`imagecraft`、`google-ai-ultra` 并入这个插件。`google-ai-ultra` 这个名字作废（它不是 Ultra 专属，Pro 订阅也能用），内容按能力拆开。

已经定下的结构，名字不要改：

```text
plugins/capability-kit-plugin/
├── README.md
└── skills/
    ├── capability-route/   总览：盘点手上有什么，选方案，Gemini 通道的安装与 key，存储位置      0.1.0
    ├── docvision/          读文档和图（05b 负责）                                              0.6.0
    ├── imagecraft/         生成图片（05b 负责）                                                0.4.0
    ├── clipgen/            用视频生成模型出视频片段                                            0.1.0
    ├── soundgen/           音乐、语音、转写                                                    0.1.0
    └── gpu-borrow/         借 Colab 的 GPU 跑脚本                                              0.1.0
```

我已经把旧技能的文件挪到了新位置，现在的状态：

- `capability-route/scripts/doctor.py`、`capability-route/scripts/install_gemini_api.py`：来自旧技能。
- `capability-route/references/pricing.md`、`capability-route/references/gemini-troubleshooting.md`：来自旧技能。
- `gpu-borrow/scripts/colab.ps1`、`gpu-borrow/scripts/colab_smoke.py`：来自旧技能。
- 旧 `SKILL.md` 只在存档里。五个技能的 `SKILL.md` 都还没有，由你写。

技能之间互相引用时这样写：“`capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 `references/gemini-setup.md`”。脚本路径用 `<skill>/../capability-route/scripts/inventory.py` 这种相对本技能目录的写法，并说明 `<skill>` 指本文件所在目录。

## 二、capability-route

### SKILL.md（不超过 130 行）

`description` 说清：当前模型或本机做不到一件事（读不了图或扫描件、出不了图、做不了视频、音乐、语音、转写，没有显卡跑实验）时，用它盘点手上的外部资源并选方案；用户问“我有 Gemini 或 GPT 订阅能干什么”“key 放哪”“模型存哪”时也用。已经明确要做哪一件事时，直接用对应的技能。

正文按这个顺序：

1. 三步用法：先盘点（跑 `inventory.py`），再对照下表选方案，然后进对应的技能。
2. 情况与方案总表。以下面这张为准，可以调整措辞，方案的先后顺序不要改。写之前对照两个只读技能的 `SKILL.md` 和旧技能存档核对，发现与事实不符就改正并在报告里说明。

   | 要做的事 | 先看什么 | 方案，按先后考虑 | 用哪个技能 |
   |---|---|---|---|
   | 读 PDF、扫描件、截图里的文字、公式、表格 | 是不是数字版 PDF；有没有显卡；内容能不能上传 | 数字版 PDF 直接读文字层，不用模型；扫描件或要版面时用本机 OCR；本机结果有疑点、且用户同意上传时用 PaddleOCR API 复核 | docvision |
   | 看懂图表、架构图 | 当前模型能不能看图 | 能看图：切出原图自己看；不能看图：用户同意上传后交给 Gemini 分析，结果当作待核对的候选 | docvision |
   | 生成图片 | 内容是否必须逐字精确、以后还要不要改；显存多大；有哪种订阅 | 要精确或要反复改：用代码画（HTML、SVG、TikZ）；本机显卡够：本机 ComfyUI；文字多或结构图：GPT 订阅；没有显卡也没有 GPT 订阅、要照片感或按参考图改图：Gemini | imagecraft |
   | 生成视频片段 | 有没有 Gemini key 和赠金 | Gemini 视频模型；本机视频模型目前没有接入 | clipgen |
   | 配乐 | 有没有现成可用的授权音乐 | 有就用现成的；没有再用 Gemini 的音乐模型生成 | soundgen |
   | 旁白、语音 | 语言；有没有显卡；是否已装 video-craft 自带的本机语音 | 中文旁白且本机已装：本机语音；英文、多语种、双人对话或没有显卡：Gemini 语音 | soundgen |
   | 音视频转文字、出字幕 | 内容能不能上传 | Gemini 转写 | soundgen |
   | 要显卡跑脚本、训练、推理 | Colab 计算单元余额；任务多长 | Colab，先用小显卡 | gpu-borrow |

3. 通道一览。一张表，每个通道一行：能补什么、用户要准备什么、配置说明在哪、怎么查状态。通道有五个：Gemini API（Google AI Pro 或 Ultra 订阅的每月 Cloud 赠金）、GPT 订阅（官方 Codex CLI 登录）、本机显卡（ComfyUI 与 OCR 模型）、PaddleOCR API（免费额度的 token）、Colab（计算单元）。Gemini 的配置说明在本技能的 `references/gemini-setup.md`；GPT 订阅在 `imagecraft` 的 `references/cloud-fallback.md`；本机显卡在 `imagecraft` 的 `references/deployment.md` 和 `docvision` 的 `references/local-setup.md`；PaddleOCR 在 `docvision` 的 `references/remote-apis.md`；Colab 在 `gpu-borrow` 的 `SKILL.md`。
4. 所有通道共用的规矩，每条一两句并说明原因：内容离开本机前要用户同意；花钱或消耗额度前先说数量和估算；key 和登录由用户本人完成，Agent 不经手、不复述；只用官方客户端自己的登录，不借用别的产品的登录（旧技能第 7 节的 Antigravity 封号风险和 Flow、Whisk 网页不能自动化，写在这里）；产物放在项目内的专用目录并加进 `.gitignore`；生成后打开产物核对，不能看图听音时如实说明只做了技术检查。
5. 东西存在哪。一张简表（key、登录、模型、产物各在哪），指向 `references/storage.md`。

### references/gemini-setup.md

来自旧 `SKILL.md` 的第 0、1、2 节：体检、安装 `gemini-api`、放置 API key。同时修这几处：

- 写明脚本需要的 Python 最低版本（看脚本实际用到的语法和库来定，不要照抄 3.12）。
- 写明哪一步会联网。
- `.env` 的读取命令和体检脚本识别 `.env` 的规则要一致（引号、空格、`export` 前缀、Windows 换行各怎么处理），在测试里用同一组样例验证。
- 订阅档位：Pro 和 Ultra 都有每月赠金，额度不同。`pricing.md` 现在只有 Ultra 一行，补上 Pro 行；Pro 的额度你无法核实时写“以 AI Studio 的结算页为准”，不要编数字。

### references/storage.md

用户点名要的内容。一张总表加必要的说明，每行一样东西：

| 东西 | 默认位置 | 能不能改位置 | 里面有没有秘密 | 怎么看状态（不显示内容） | 怎么清理或撤销 |
|---|---|---|---|---|---|

至少覆盖下面这些。每一行都要对照代码或文档核实，核实不了的写“未核实”，不要猜路径：

- Gemini API key：系统钥匙串（`gemini-api configure` 写入，Windows 是凭据管理器），或项目 `.env` 里的 `GEMINI_API_KEY`。
- `gemini-api` 程序：Windows 在 `%LOCALAPPDATA%\Programs\gemini-api`，并加进用户 PATH。
- Colab 登录 token：`colab.ps1` 让它存进按用户加密的文件，具体路径看 `doctor.py` 怎么找它。
- Colab CLI：由 uvx 按固定版本运行，缓存在 uv 的缓存目录。
- GPT 订阅登录：在官方 Codex CLI 自己的目录里，本插件不读也不改；生成的图在它的 `generated_images/` 下另有一份。依据是 `imagecraft/references/cloud-fallback.md`。
- imagecraft 的绑定配置：依据 `imagecraft/scripts/ic/common.py` 的 `home()`。
- 生图模型权重：在所绑定的 ComfyUI 的 `models/` 下，依据 `imagecraft/references/deployment.md`。
- docvision 的运行环境和 OCR 模型：依据 `docvision/scripts/dv/util.py` 和 `docvision/references/local-setup.md`。
- PaddleOCR token：05b 正在把默认位置从技能目录改到用户数据目录下的 `docvision/credentials.env`（Windows 是 `%LOCALAPPDATA%\docvision\credentials.env`）。按改后的位置写，并注明旧位置是技能目录里的 `.credentials.env`。
- 各技能的产物目录：`.imagecraft/`、`.gemini-out/`、`docvision-out/`（或用户指定的输出目录）。
- video-craft 自带的本机语音模型：只写一句“见 video-craft 的 `references/voice.md`”。

表后写两小段：换电脑或重装时哪些要重新登录、哪些可以直接拷贝；把技能目录或项目目录分享给别人之前要排除哪些文件。

### scripts/inventory.py

把现有 `doctor.py` 扩成一次盘点所有通道的脚本，完成后删除 `doctor.py`。要求：

- 只用标准库。只读：不安装、不下载、不改任何文件、不联网（如果原 `doctor.py` 有联网的检查，改成默认不做，加 `--online` 才做，并在文档里写明）。
- 不打印任何密钥内容。检查 key 时只报告有或没有、格式是否像一个 key。不读取 Codex CLI 的认证文件和 docvision 的凭据文件内容，只看文件是否存在；Codex 的登录状态用官方命令 `codex login status` 的退出码和输出判断。
- 分组输出，每项 `OK`、`MISS` 或 `INFO`，`MISS` 后面跟一句下一步做什么、看哪份文档：
  - 本机：操作系统、Python、Node、uv、ffmpeg 是否可用；显卡型号和显存（沿用现有脚本的探测办法；探测不到时区分“没有显卡”和“当前环境访问不到”）。
  - Gemini：`gemini-api` 是否安装及版本、凭据是否就绪、`--env-file` 指定的 `.env` 里 key 的格式。
  - Colab：uv 是否可用、登录 token 是否存在及其权限范围数量（沿用现有逻辑）。
  - GPT 订阅：`codex` 是否安装及版本、是否已登录。
  - docvision：入口脚本是否存在、它的环境和模型目录是否存在、PaddleOCR token 文件是否存在。
  - imagecraft：绑定配置是否存在、所绑定的 ComfyUI 目录是否存在。
- 最后输出“现在能做什么”：对照总表的八行，每行给出当前可用的方案和还缺什么。
- `--json` 输出同样的内容，结构稳定，写进文档。`--only gemini,colab` 可以只查部分分组。
- 修掉现有的问题：`doctor.py` 第 32 行附近的解码顺序会把 GBK 输出按 UTF-16 解成乱码，改成先判断 BOM，再试 UTF-8，再试系统代码页；跳过 Windows 应用商店的 Python 占位程序。
- 任何一项探测抛异常都不能让整个脚本失败，该项记为 `INFO` 并说明原因。

### scripts/install_gemini_api.py

第 105–106 行附近：下载不到 `checksums.txt` 时现在只是警告然后照常安装，和文档说的“校验后解压”不符。改成默认停止并说明原因，加 `--allow-unverified` 才继续，文档同步。

## 三、clipgen、soundgen、gpu-borrow

三个技能的 `SKILL.md` 各 50–100 行，结构一致：

1. `description`：做什么、什么时候用、不管什么。
   - clipgen：用视频生成模型出几秒到十几秒的片段素材。整支用代码做的视频用 `video-craft`；不替用户操作 Flow 等网页。
   - soundgen：生成配乐、合成旁白语音、音视频转文字。
   - gpu-borrow：把本地脚本放到 Colab 的 GPU 上跑。
2. 可选方案表：方案、适合什么、要准备什么、花费、实测到什么程度。“实测到什么程度”如实写，依据 `maintenance/google-ai-ultra/README.md` 和旧技能存档；已知没有实测的包括：`-i` 按参考图改图、图生视频、`--async`、2K 和 4K、指定视频时长、A100 和 H100、macOS 和 Linux。目前没有接入的方案（如本机视频模型）写一行“未接入”，不写操作步骤。
3. 用之前：跑 `inventory.py --only <分组>`；Gemini 没配好就看 `capability-route` 的 `references/gemini-setup.md`。
4. 操作步骤和命令：来自旧 `SKILL.md` 第 3、4、5 节的对应部分。命令参数用本机的 `gemini-api <子命令> --help` 核对一遍，不一致的以帮助为准。保留“模型名和参数以 `--help` 为准，不凭记忆写”。
5. 花钱前先问：旧第 6 节里属于本技能的条目，价格指向 `capability-route` 的 `references/pricing.md`。
6. 产物放哪、怎么核对。clipgen 和 soundgen 的产物放项目的 `.gemini-out/`。核对办法：文件存在且大小合理；有 ffprobe 时读出时长、分辨率、是否有音轨；当前模型能看能听就打开检查，不能就如实说明。
7. 存储位置：一两句，指向 `capability-route` 的 `references/storage.md`。

soundgen 的旁白部分：本机语音是 `video-craft` 自带的功能，这里只指路，不重复安装步骤。

gpu-borrow 保留旧第 3 节（首次登录由用户本人完成，要勾选全部权限）和第 5 节的全部规矩（先看余额、带超时、用完必须停机、哪些子命令需要真人终端）。

## 四、插件 README.md（不超过 80 行）

写给第一次看到这个插件的人：它解决什么问题；情况与方案的简表（八行，每行一句）；六个技能和版本；需要用户自己准备的东西（订阅、key、显卡，各是可选的，缺哪样只影响哪几行）；东西存在哪的简表和指向；哪些路线实测过。

## 五、测试与验证

- 新增 `maintenance/capability-kit-plugin/evals/test_inventory.py`（`unittest`，只用标准库）。用临时目录和环境变量造出各种状态，不依赖本机真实配置：没有任何通道、只有 Gemini、`.env` 的各种写法、GBK 和 UTF-16 输出的解码、token 文件存在但损坏、某个探测抛异常。再加 `install_gemini_api.py` 无校验文件时停止的用例（用假的下载函数，不联网）。
- 在本机真实运行一次 `inventory.py` 和 `inventory.py --json`，把输出贴进报告。贴之前自己检查一遍没有密钥、没有用户名以外的隐私；路径里的用户名替换成 `<用户>`。
- 允许运行的真实命令只有不花钱、不上传的：`gemini-api --help`、各子命令的 `--help`、带 `--dry-run` 的请求预览、`codex --version`、`codex login status`。不要生成任何图片、视频、音乐、语音，不要启动 Colab 会话，不要运行 `colab` 的任何会扣计算单元的命令。
- 检查所有 Markdown 的相对链接都指向存在的文件（指向 docvision 和 imagecraft 的链接，目标文件现在就在只读目录里，可以核对；05b 可能新增 `imagecraft/references/gemini-route.md`，引用它时在报告里注明“依赖 05b”）。
- 全插件搜一遍，`google-ai-ultra` 这个名字只允许出现在 `maintenance/` 下。

## 六、报告

`maintenance/capability-kit-plugin/reports/build-a-2026-12-03.md`：每个文件的来源（旧技能的哪一节、新写）；总表里哪些格子你核实过、依据是什么，哪些核实不了；`storage.md` 每一行的依据；脚本改动和测试结果；真实运行的输出；没做或拿不准的地方。同时写一份 `maintenance/capability-kit-plugin/README.md`，十行以内，说明这个目录放什么、旧的维护记录在 `maintenance/google-ai-ultra/`、`maintenance/docvision/`、`maintenance/imagecraft/`。
