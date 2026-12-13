---
name: capability-route
description: 当前模型或本机读不了图或扫描件、出不了图、做不了视频、音乐、语音、转写，或没有显卡、显存不够、只能降级才跑得动时，盘点外部资源并选择方案。用户问 Gemini、GPT 或 Colab 的订阅权益能做什么、赠金怎么领、key 从哪拿放哪、余额怎么查、模型存哪时也用。已经明确要做哪一件事时，直接用对应技能。
metadata:
  version: "0.2.3"
---

# 能力补位：先盘点，再选路线

1. 在当前项目跑 `python -I "<skill>/scripts/inventory.py"`。`<skill>` 指本文件所在目录。盘点不联网、不安装、不显示密钥。
2. 按下表选方案。`OK` 只表示盘点项符合条件，不代表推理、账号额度或产物已验收。
3. 进入对应技能，按它的步骤准备和验收。缺少某个通道只影响用到它的路线。

## 情况与方案

| 要做的事 | 先看什么 | 方案，按先后考虑 | 技能 |
|---|---|---|---|
| 读 PDF、扫描件、截图里的文字、公式、表格 | 是不是数字 PDF；有没有显卡；能否上传 | 数字 PDF 先读文字层，不启动 OCR；扫描件或需要版面时用本机 OCR；本机结果有疑点且获准上传时，用 PaddleOCR API 复核选定区域 | [docvision](../docvision/SKILL.md) |
| 看懂图表、架构图 | 当前模型能不能看图 | 能看图就切出原图自己看；不能看图时，获准后用 Gemini 分析裁图，把输出当待核对的候选 | [docvision](../docvision/SKILL.md) |
| 生成图片 | 要不要逐字精确、以后能不能改；显存；订阅 | 要精确或反复改就用 HTML、SVG 或 TikZ；显卡合适时用本机 ComfyUI；文字多或结构图可用 GPT 订阅并逐项核对；没合适显卡也没 GPT 时，照片感素材或参考图编辑可选 Gemini | [imagecraft](../imagecraft/SKILL.md) |
| 轻量 3D 建模、展 UV 烘 AO、机构/骨骼动画、工程三视图与 3D 打印 | 是硬表面/风格化微缩 3D，还是照片级光追/液体 | 硬表面、机械机构和风格化 3D 世界先用本机纯 Rust 通道（Sculta 零安装建模，按需配 Hullyeah 烘 AO、BoneDry 绑动画）；要真玻璃焦散或写实路径追踪母带再交本机 Blender 或 `gpu-borrow` Colab L4 Blender | [meshcraft](../meshcraft/SKILL.md) |
| 生成视频片段 | Gemini key 和可用赠金或预算 | 用 Gemini 视频模型；本机视频模型未接入 | [clipgen](../clipgen/SKILL.md) |
| 配乐 | 有没有现成可用的授权音乐 | 有就用现成的；没有再用 Gemini 生成 | [soundgen](../soundgen/SKILL.md) |
| 旁白、语音 | 语言、显卡，以及是否已装 video-craft 本机语音 | 中文旁白且本机已装，先用本机语音；英文、多语种、双人对话或没有显卡时可用 Gemini 语音（单人已实测，多语种和双人对话待验） | [soundgen](../soundgen/SKILL.md) |
| 音视频转文字、出字幕 | 能否上传 | 获准后用 Gemini 转写（待验，没有端到端结果） | [soundgen](../soundgen/SKILL.md) |
| 要显卡、大显存或长时间算力：训练微调、开源模型推理、Blender 渲染、批量转写或超分、3D 重建、GPU 数据处理 | 本机显卡够不够、会不会只能降级；Colab 计算单元余额；任务多长 | 本机够用就本机跑；不够或只能降级时用 Colab，先选能跑的较小显卡 | [gpu-borrow](../gpu-borrow/SKILL.md) |

图表和架构图先用 `docvision` 技能（同在插件的 `skills/` 目录下）的精读包裁图。当前模型不能看图时怎样借 Gemini 看裁图、怎样核对，见 docvision 的 [remote-apis.md](../docvision/references/remote-apis.md#可选gemini-看图)，这里不重复。若目标是栅格成品，不要把代码画的替代图称作生图。

## 通道一览

下表的 `--only` 均加在 `inventory.py` 后。跨技能链接指向同在插件 `skills/` 下的技能。

| 通道 | 能补什么 | 用户要准备什么 | 配置说明 | 怎么查状态 |
|---|---|---|---|---|
| Gemini API | 图片、看图、视频、音乐、语音、转写 | API key；使用赠金时需要 Google AI Pro 或 Ultra 主订阅和可用 Cloud 结算 | [Gemini 安装与 key](references/gemini-setup.md) | `--only gemini`；赠金看 AI Studio 结算页 |
| GPT 订阅 | 栅格图片、文字较多的图 | 官方 Codex CLI 与支持该能力的 ChatGPT 订阅 | `imagecraft` 的 [cloud-fallback.md](../imagecraft/references/cloud-fallback.md) | `--only gpt`；实际额度和图像能力需在出图前核对 |
| 本机显卡 | ComfyUI 生图、本机 OCR | 合适的硬件、运行环境和各自的模型权重 | `imagecraft` 的 [deployment.md](../imagecraft/references/deployment.md)、`docvision` 的 [local-setup.md](../docvision/references/local-setup.md) | `--only local,imagecraft,docvision`；再单页或单图验收 |
| Rust 轻量 3D | 参数化 3D 建模（`.glb`/`.step`/`.stl`/`.3mf`/`.svg`）、展 UV 烘 AO、3D/2D 骨骼与机构动画 | Node/`npx`（跑 Sculta WASM）；按需经校验安装 `hullyeah` 与 `bonedry`（零 GPU 可跑） | `meshcraft` 的 [SKILL.md](../meshcraft/SKILL.md) | `--only meshcraft` |
| PaddleOCR API | 公式、表格和转写的第二份 OCR 结果 | PaddleOCR 官方 token 与剩余免费额度 | `docvision` 的 [remote-apis.md](../docvision/references/remote-apis.md) | `--only docvision` 只查文件是否存在；额度看账号控制台 |
| Colab | 用远端 GPU 或 TPU 跑训练、推理、渲染和批处理 | uv、用户登录；计算单元来自 Google AI Pro 或 Ultra 订阅的每月额度，或单独购买 | `gpu-borrow` 的 [SKILL.md](../gpu-borrow/SKILL.md) | `--only colab`；登录后用 `colab usage` 看余额 |

用 Gemini 文件凭据时，盘点看 `env_file`，调用用 `python -I "<skill>/scripts/gemini_env.py" -- <gemini-api 参数>`。默认读当前用户的 `~/.config/gemini-api/.env`，不搜索项目。用户指定第 2 个 key 时，在 `--` 前加 `--key-index 2`；失败不自动换号重试。导入方法见 [Gemini 配置](references/gemini-setup.md#34-key-放哪)。

## 共用规则

- 文件、裁图、提示词或脚本离开本机前，先说清发给谁、发哪些内容，再取得用户同意。配置了账号不等于授权上传。
- 花钱或消耗额度前先报数量和估算。查不到价格或余量时请用户核对，不用猜测代替预算。
- key 的创建和录入、订阅登录、账单确认由用户本人完成。不要让用户把密钥发给助手，也不要复述或保存进日志。
- 只用官方客户端自己的登录。不要让第三方工具借用 Antigravity 或 Gemini Code Assist 的 OAuth，违规使用可能导致账号被停用。Flow、Whisk 和 Gemini 网页不在插件操作范围内；Flow 网页积分不走 Gemini API。
- 产物和中间文件放项目专用目录。Git 项目将这些目录加入 `.gitignore`，以免把材料或缓存一并提交。
- 生成后打开文件核对；打不开图或听不了音时，只说明已做的技术检查，不把它说成内容验收。

## 东西存在哪

| 东西 | 常用位置 |
|---|---|
| key | Gemini 在 [AI Studio](https://aistudio.google.com/api-keys) 创建，放系统钥匙串、用户环境变量 `GEMINI_API_KEY` 或 `~/.config/gemini-api/.env`（步骤见 [gemini-setup.md](references/gemini-setup.md#3-用户本人领取赠金并配置-key)）；PaddleOCR 用用户数据目录的 `docvision/credentials.env` |
| 登录 | GPT 由 Codex 管理；Windows Colab 由当前用户的加密钥匙串文件管理 |
| 模型 | 生图在绑定的 ComfyUI 模型目录；OCR 在 docvision 用户数据目录或显式模型根 |
| 产物 | 项目 `.imagecraft/`、`.meshcraft/`、`.gemini-out/`、`docvision-out/` 或明确指定的输出目录 |

完整位置、覆盖方式、清理和迁移见 [storage.md](references/storage.md)。盘点参数和 JSON 字段见 [inventory.md](references/inventory.md)。
