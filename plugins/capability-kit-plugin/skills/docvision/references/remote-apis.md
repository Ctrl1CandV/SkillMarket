# 远程接口与可选 Gemini 看图

Docvision 直接调用的云端 provider 是 PaddleOCR 官方 API，用于疑难区域的第二份转写。它可能漏编号或误识符号，采纳前要回看原图。图表和架构图也可借外部 Gemini CLI 解释；它不是 Docvision 的 provider。

价格/额度为 2026-10-28 调研值，随时可能变；`docvision usage` 只是提示，不是账单依据。

## Docvision 上传的两道开关

1. **当前用户的持久同意**（`config.json` 的 `remote.consent`）：初始为 `unset`，询问后记为 `remote` 或 `local-only`。只有 `remote` 可以上传；未回答或拒绝时，即使加 `--allow-remote` 也不能上传。已有选择沿用，不重复询问。
2. **每次调用同意**（`--allow-remote`）：即使安装级已允许，单次上传仍要显式加这个参数。

没有任何路径会在本地失败后自动上传，也不会在失败后切换 provider。额度耗尽或 401 时明确报错、不重试。

`refine --provider auto` 即使具备两道开关也先生成 OCR 精读包；需要第二份转写时显式选 `--provider paddleocr-cloud`。有 jobId 的中断任务用 `jobs resume` 只继续 GET；未知提交不自动重传。完整恢复、迁移和保存校正方法见[长期阅读维护](maintenance.md)。

## 凭据位置

写入默认位置是用户数据目录下的 `credentials.env`。Windows 用 `%LOCALAPPDATA%\docvision\credentials.env`；其他系统用 `$XDG_DATA_HOME/docvision/credentials.env`（默认 `~/.local/share/docvision/credentials.env`）。`DOCVISION_CREDENTIALS` 可把写入位置改到另一个私有绝对路径。

```text
python "{SKILL_DIR}/scripts/docvision.py" credentials set --prompt
python "{SKILL_DIR}/scripts/docvision.py" credentials show
python "{SKILL_DIR}/scripts/docvision.py" credentials remove
```

- `set` 由用户在自己的终端隐藏输入，自动化可用 `--stdin`，不要把密钥放进参数或聊天。只保存不允许上传时加 `--local-only`。`setup --remote` 可在用户改变主意后启用上传；当次仍需要 `--allow-remote`。
- 读取顺序：全局 `--env-file`（放在子命令前）→ `DOCVISION_ENV_FILE` → `DOCVISION_CREDENTIALS` → 用户数据目录的 `credentials.env` → 技能目录旧 `.credentials.env` → 当前目录 `.env`（不递归）。显式参数或 `DOCVISION_ENV_FILE` 指定的文件找不到时会报错。自动选择的文件无效时不会继续读下一份。
- 文件内容按字面解析，不执行命令。进程环境变量优先于文件，包括同一凭据组的别名。`set` 会替换写入文件内的旧别名；还带旧 token 的进程需清除或更新对应变量。
- 自动加载要求凭据绑定到当前机器和系统用户。POSIX 用私有权限，Windows 用当前用户的私有 DACL；不接受符号链接或重解析点。开发测试用临时假文件显式传 `--env-file`。每个系统账号用自己的凭据和授权；身份绑定不能替代系统账号隔离。
- `show` 和 `doctor` 报告所选路径、文件是否存在、实际载入的位置及写入位置，不显示凭据值。`remove` 只删除写入位置的文件并关闭 Docvision 上传，不改其他文件、环境变量或 Gemini 的设置。若要撤销密钥，在签发平台处理。
- 如果写入位置在 Git 工作树中，文件及暂存文件需被忽略。分享技能或项目时不要包含凭据文件，包括还没有迁移的旧文件。

### 从技能目录迁移

读到已绑定的旧文件时会提示迁移，不影响本次使用。在仍能访问旧安装目录时，由用户运行 `credentials migrate --dry-run` 查看源和目标；再运行 `credentials migrate` 移到默认数据目录。迁移保留绑定和私有权限，不输出值；目标已存在时不会覆盖。若旧文件未绑定或旧安装已经被替换，在自己的终端用 `credentials set --prompt` 重新录入。

## PaddleOCR 官方免费额度 API

2026-10-28 核验：[官方首页](https://www.paddleocr.ai/main/index.html)公布免费 API 每日文档解析上限 20,000 页；资格与实际额度以 AI Studio 账号为准，不承诺永久免费。

- provider：`paddleocr-cloud`；密钥名 `PADDLEOCR_ACCESS_TOKEN`，兼容 `DOCVISION_PADDLE_TOKEN`、`PADDLEOCR_API_TOKEN`、`AI_STUDIO_TOKEN`、`PADDLEAPIKEY`。
- HTTP：POST `https://paddleocr.aistudio-app.com/api/v2/ocr/jobs`，Bearer 鉴权；本地 multipart 文件，URL 用 JSON fileUrl；默认模型 PaddleOCR-VL-1.6，可显式覆盖。
- GET `/jobs/{jobId}` 轮询，下载 resultUrl.jsonUrl 的 JSONL，保留逐页 Markdown、图片和可用 bbox。资源下载不携带 API token。
- 本地上传 50 MB、每文件 1000 页；本客户端拒绝可能被服务静默截断的请求。未知页数 PDF URL 必须限定页范围，超过限制先本地拆分。
- 单次提交，不自动重传；选页映射回原页。`refine` 只提交裁图，随精读记录保存原页与 bbox。
- 已用真实 token 验证公式/合并表格与原页定位，覆盖本地初稿→裁块→云端精读→缓存复用；云端与本地 Paddle 的合并表格 HTML 逐字节一致。
- 公式/表格裁块直接指定 `promptLabel` 并关闭重复版面检测；整页保留版面分析。Markdown 格式和公式编号输出显式开启，但仍须回看原图核对。
- 云端排队时间会变化；区域请求实测约 4–64 秒，不能承诺云端总比本地快或更准确。真实额度耗尽响应未捕获，错误映射由 mock 覆盖，不靠耗尽额度做测试。
- 依据：[官方 API](https://ai.baidu.com/ai-doc/AISTUDIO/fml7mozw5)、[官方 SDK](https://github.com/PaddlePaddle/PaddleOCR/tree/main/paddleocr/_api_client)、[官方 CLI](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/serving/paddleocr_official_api/cli.html)。

## 本地视觉服务（不是云端）

图表与架构图可以先走下面的路线：

1. `refine --provider packet`：生成裁图 + 上下文包，由**当前对话的视觉能力**实际看图（推荐；制作包本身不调用 OCR API，宿主看图遵循宿主的数据处理策略）。
2. `refine --provider local-vlm`：本机 Ollama/vLLM 的 OpenAI 兼容端点，必须是 loopback（`127.0.0.1`/`localhost`），否则拒绝。本地视觉请求显式绕过环境代理并拒绝 HTTP 重定向。

配置：`config.json` 的 `engines.vlm`（`base_url`、`model`）或 `DOCVISION_OPENAI_BASE_URL` / `DOCVISION_OPENAI_MODEL`；key 用 `DOCVISION_VLM_API_KEY`（本地 Ollama 可留空）。有效设置顺序为本次 `--extra` → DOCVISION 环境变量 → OPENAI 别名 → config，发现、执行与缓存使用相同解析。没有布局管线，阅读顺序与跨页表格需自己检查。

## 可选：Gemini 看图

当前模型不能看图，或图表、架构图的解释需要第二份意见时，可以借 Gemini 分析。安装和设置 key 见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../../capability-route/references/gemini-setup.md)。

先用 `refine --provider packet` 取一页或一个区域的 `image_path`。只把获准的图发给 Gemini，不把整篇文档、上下文包或其他图片一并上传。下例第二条命令只在用户同意上传后运行：

```text
python "{SKILL_DIR}/scripts/docvision.py" refine <文档输出目录> --page 3 --block p3-b0 --task figure --provider packet --json
gemini-api analyze -i "<image_path>" "列出图中的模块和箭头方向，区分看得见的关系与推断。"
```

用插件全局 `.env` 时，将第二条的 `gemini-api` 换成 `python -I "{SKILL_DIR}/../capability-route/scripts/gemini_env.py" --`；需要指定编号时，在 `--` 前加 `--key-index 2`。

块 ID 以实际输出为准；不传 `--block` 或 `--bbox` 可取整页。CLI 不受 Docvision 的 `--allow-remote` 管理，不用它来绕过用户的本地处理选择。此命令按 CLI 帮助接入，未和本地 OCR 做同样本对照。输出只是待核对的候选；用原图、图注与正文检查，不能因为来自云端就采信。

## 上传前检查清单

- 文件是否含个人信息、未发表数据、客户资料、医疗/法务/财务内容？
- 用户是否明确说“可以上传”（而不只是“配个 key”）？
- 是否可以先本地跑 3 页、只在关键区域上传裁图？
- 用 Docvision 上传时，是否同时满足 `consent=remote` 与 `--allow-remote`？用 Gemini CLI 时，是否单独确认了要上传的图？
- 输出是否需要图片/bbox/页结构？只需要纯文本就先试本地。
- 失败重试是否会重复计费？结果未知时不要自动重传。

## 依据

- PaddleOCR 官方 API 与额度：<https://www.paddleocr.ai/main/index.html>、<https://ai.baidu.com/ai-doc/AISTUDIO/fml7mozw5>
- PaddleOCR SDK/CLI：<https://github.com/PaddlePaddle/PaddleOCR/tree/main/paddleocr/_api_client>
- 百度 PaddleOCR-VL 云价格（了解，不默认）：<https://ai.baidu.com/ai-doc/OCR/tlrzzplc1>
