# 任务 05b：能力补位插件——docvision 与 imagecraft 的修订

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：
  - `plugins/capability-kit-plugin/skills/docvision/`
  - `plugins/capability-kit-plugin/skills/imagecraft/`
  - `maintenance/capability-kit-plugin/docvision/`、`maintenance/capability-kit-plugin/imagecraft/`（只改测试和待办，不改历史评测记录）
- 只读：`plugins/capability-kit-plugin/skills/capability-route/`、`clipgen/`、`soundgen/`、`gpu-borrow/`（另一份任务 05a 同时在写）；`maintenance/capability-kit-plugin/archive/google-ai-ultra-0.2.0/`（旧 Google 技能的存档，里面有 Gemini 出图和分析的命令）。
- 绝对不要读取、打印、复制或移动 `plugins/capability-kit-plugin/skills/docvision/.credentials.env`。它是真实凭据。测试一律用临时目录里的假文件。
- 临时目录：`<会话临时目录>/p2/capkit-b`
- 报告：`maintenance/capability-kit-plugin/reports/build-b-2026-12-03.md`

## 背景

`docvision` 和 `imagecraft` 原来是仓库根目录下的两个独立技能，刚被挪进新插件 `capability-kit`（能力补位）。这个插件的用途是：当前模型或本机做不到某件事时，借助外部订阅、API 和本机开源模型补上。用户要求每个技能把两件事讲清楚：什么情况下用什么方案；每个方案怎么操作，东西（API key、模型、登录、产物）存在哪。

插件里有一个总览技能 `capability-route`（05a 在写），它提供：

- `references/gemini-setup.md`：Gemini 通道的安装、API key 放置和体检。
- `references/pricing.md`：Gemini 各项的价格。
- `references/storage.md`：所有通道的 key、登录、模型、产物存放位置总表。
- `scripts/inventory.py`：只读盘点本机有哪些通道可用。

你在两个技能里引用它们时这样写：“`capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 `references/gemini-setup.md`”，不要重复它的内容。

行号来自早先的审计，以文件实际内容为准。这轮是修订，不重写技能，不改识别和出图的主流程。

## 一、先修测试路径

目录挪动后，`maintenance/capability-kit-plugin/docvision/evals/` 和 `maintenance/capability-kit-plugin/imagecraft/tests/` 里的测试找不到技能脚本了。先把路径改到新位置，跑通现有全部测试，把基线结果（通过数、失败数）记进报告，再做下面的改动。docvision 的测试里如果有用例会读取技能目录下的真实 `.credentials.env`，改成用临时文件。

## 二、docvision（版本改为 0.6.0）

1. 凭据文件的默认位置。现在默认写在技能目录里的 `.credentials.env`（`scripts/dv/util.py` 约 74–86 行、`scripts/dv/credentials.py` 约 309–316 行）。作为插件分发后，技能目录在插件缓存里，更新时会被替换，按目录拷贝还会把凭据带走。改成：
   - 默认位置是用户数据目录下的 `credentials.env`，和模型、环境在同一个根目录（Windows 是 `%LOCALAPPDATA%\docvision\credentials.env`，其他系统沿用 `util.py` 里已有的数据目录规则）。`credentials set` 写到这里。
   - 读取顺序：`--env-file`，`DOCVISION_ENV_FILE`，`DOCVISION_CREDENTIALS`，用户数据目录，技能目录里的旧文件，当前目录的 `.env`。
   - 读到的是技能目录里的旧文件时，向 stderr 输出一行提示，建议运行迁移命令，不影响本次使用。
   - 新增 `credentials migrate`：把技能目录里的旧文件移到新位置，保留它的机器与用户绑定和私有权限；新位置已有文件时拒绝并说明；全程不输出文件内容。`--dry-run` 只说明会做什么。
   - `credentials show`、`credentials remove`、`doctor` 相应更新，`show` 要显示当前生效的是哪个位置（只显示路径和有无，不显示值）。
   - 更新 `.gitignore` 里的注释、`SKILL.md` 和 `references/remote-apis.md`。
   - 测试：默认写入新位置；各读取来源的先后；旧文件的提示；迁移成功、目标已存在、旧文件不存在三种情况；任何输出里都没有密钥内容。
2. `scripts/dv/read.py` 约 239 行：同一页不同区块的裁图会互相覆盖。让文件名能区分区块（块 ID 或区域坐标的短哈希），加一个回归用例。
3. `references/troubleshooting.md` 约 60、115–116、140 行残留着已经删除的云端路线的说法。对照现在代码里实际存在的 provider 清理。
4. 增加 Gemini 作为一条可选路线，只写文档，不接进代码：在 `references/remote-apis.md` 加一节。适用情况是当前模型不能看图，或者想对图表、架构图的解释要第二份意见。做法是先用 `refine --provider packet` 切出页图或区块图，用户同意上传后运行 `gemini-api analyze -i <图> "<问题>"`（命令写法以存档里的旧 `SKILL.md` 和本机 `gemini-api analyze --help` 为准）。结果和其他来源一样是待核对的候选，不因为来自云端就采信。注明这条路线按 CLI 帮助接入，没有做过和本地 OCR 的对照评测。不要实际调用（会花钱并上传）。
5. `SKILL.md` 调整，目标不超过 130 行：
   - 开头“适合谁，先选什么路线”改成一张“情况与方案”表：情况（数字版 PDF 筛读；扫描件或截图批量识别；论文里的公式和表格；图表与架构图；本机结果有疑点；当前模型不能看图）、用什么、要准备什么、内容会不会离开本机。
   - “首次使用必须先问远程 API”一节现在很长（约 49–64 行）。正文留下必须遵守的要点：首次要问一次、配置密钥和允许上传是两回事、密钥不进聊天、每次上传仍要显式参数；其余细节（解析顺序、多账号、绑定规则）移到 `references/remote-apis.md`。
   - 加一小节“东西存在哪”：运行环境、模型、凭据、输出目录、临时文件各在哪，怎么清理；末尾指向 `capability-route` 的 `references/storage.md`。
   - `description` 里补一句不能看图的宿主可以借 Gemini 分析。其余触发条件不变。
6. `references/evaluation.md` 开头注明这份评测对应的版本，之后的版本没有重新评测。

不做：删“死代码”、改识别引擎、改输出格式。

## 三、imagecraft（版本改为 0.4.0）

1. 把 Gemini 接成第三条云端出图通道。
   - 新增 `scripts/cloud_gemini.py`，只用标准库，行为向 `scripts/cloud_codex.py` 看齐但简单得多：读 `--prompt-file`，要求 `--approve-cloud`，输出目录必须是新的；调用本机的 `gemini-api image`（可执行文件路径可用 `--gemini-api` 或环境变量指定）；支持 `--aspect-ratio`、`--image-size`、可重复的 `--reference`（对应 `-i`）；把图片存为任务目录里的图片文件并写 `job.json`，字段沿用现有任务回执的风格（通道、提交时间、提示词的 SHA-256、输出文件的尺寸、字节数和 SHA-256、CLI 版本、CLI 返回的模型名，拿不到的写“未提供”）；`--dry-run` 透传给 CLI 的请求预览，不花钱；CLI 的退出码 1、2、3 分别转成清楚的说明，认证失败时指向 `capability-route` 的 `references/gemini-setup.md`。不读取、不打印 API key。
   - 新增 `references/gemini-route.md`：什么时候用（没有合适的显卡也没有 GPT 订阅；要照片感的素材；要按参考图改图）；要准备什么（指向 `gemini-setup.md`）；命令；价格指向 `capability-route` 的 `references/pricing.md`；上传授权；实测到什么程度（文生图在旧技能里实测过，按参考图改图和 2K、4K 没有实测，依据 `maintenance/retired/google-ai-ultra/README.md`）；拿到图后同样要打开看。
   - 测试：仿照 `maintenance/capability-kit-plugin/imagecraft/tests/fake_codex.py` 写一个假的 `gemini-api`，覆盖成功、三种退出码、输出目录已存在、缺少授权参数、`--dry-run`。不调用真实服务。
2. `SKILL.md` 调整，目标不超过 140 行：
   - “先选路径”的表改成从条件出发：第一列是情况（内容必须逐字精确或以后要反复改；无字素材和风格探索、本机显卡够；少量中文标题、本机显卡够；文字多的成品和结构图、有 GPT 订阅；没有显卡也没有 GPT 订阅、或要照片感和参考图改图、有 Gemini key），后面是用哪条路、代价。
   - “首次使用：先判断这台机器”一节（约 35–65 行）把显存分档表、ComfyUI 绑定步骤和权重说明移到 `references/deployment.md`，正文留下判断顺序和“各通道都用不了时先停下来说清楚”那一段（那段把“两条通道”改成包含 Gemini 的说法）。
   - “工作区约定”后面加一小节“东西存在哪”：绑定配置、模型权重、GPT 订阅登录和它自己留的图片副本、Gemini key、项目内的 `.imagecraft/`，各一行；末尾指向 `capability-route` 的 `references/storage.md`。
   - “按需阅读”表加上 Gemini 一行。`description` 把通道说成三条。
3. `references/routing.md`：把 Gemini 加进分工说明，写明它没有和另外两条路在同一组题目上对比过。
4. `references/deployment.md`：写明权重目前只能从 huggingface.co 下载，网络到不了时需要用户自己准备代理或手动放置同哈希文件；说明手动放置后怎么让脚本认出来（看 `download_models.py` 的实际逻辑）。
5. 小修：
   - `scripts/ic/cli.py` 约 148 行的帮助文字过期，对照现有子命令和参数改正。
   - 版本号写死在五处（`cloud_codex.py`、`download_models.py` 两处、`ic/client.py`、`ic/__init__.py`）。统一从 `ic/__init__.py` 取。
   - `cloud_codex.py`：检测到的 Codex CLI 版本不是文档里实测过的版本时，在回执里记下并向 stderr 输出一行提醒，不阻止运行。实测版本号放在一个常量里。
   - `SKILL.md` 约 89 行说“任何结果不明都先查原任务，不新开目录重交”，而预检失败（还没有向服务端提交）时任务目录实际已经不能再用。看代码确认实际行为，然后把文档写准确：预检失败没有提交任何东西，可以换新目录重试；已经提交过的才必须查原任务。
6. 更新 `maintenance/capability-kit-plugin/imagecraft/README.md` 或待办：记下这轮改了什么，Gemini 通道还没有真实出图验证。

不做：改 ComfyUI 工作流和模型清单；真实出图；联网下载权重。

## 四、验证

- 两个技能的全部测试通过，报告里写修订前后的通过数。
- `docvision.py doctor --json` 在本机跑一次，确认不报错，把输出里与凭据位置有关的部分贴进报告（只有路径和有无）。不要运行会读取真实凭据内容的命令，不要运行 `credentials migrate`（迁移真实凭据由用户自己决定）。
- `imagecraft.py --help`、各子命令 `--help`、`cloud_gemini.py --help` 正常；`cloud_gemini.py ... --dry-run` 用假的 `gemini-api` 验证。
- 两个技能的 Markdown 相对链接都指向存在的文件。指向 `capability-route` 的引用，如果目标文件还没被 05a 写出来，在报告里列出。
- 两个技能目录里不出现 `google-ai-ultra`。

## 五、报告

`maintenance/capability-kit-plugin/reports/build-b-2026-12-03.md`：逐项状态和验证；测试基线与结果；`SKILL.md` 改动前后的行数和移走内容的去向；凭据位置改动对已有安装的影响和用户需要做的一步；没做或拿不准的地方。
