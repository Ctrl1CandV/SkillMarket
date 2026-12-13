# capability-kit · 能力补位（0.2.3）

模型或本机缺少读图、生图、音视频处理或 GPU 计算能力时，用这个插件选择一个能补上的通道。不需要为了用其中一项把所有通道装齐。先看 [capability-route](skills/capability-route/SKILL.md)；目标明确时直接进对应技能。

## 什么情况用什么方案

| 要做的事 | 怎么选 |
|---|---|
| 读 PDF、扫描件、截图 | 数字 PDF 先读文字层；扫描或要版面用本机 OCR，有疑点且获准上传才用 PaddleOCR API 复核。 |
| 看懂图表、架构图 | 有视觉能力就看裁出的原图；没有时获准后交 Gemini 分析，结果还要核对。 |
| 生成图片 | 要精确或可改就用代码画；显存合适用 ComfyUI，文字多或结构复杂可用 GPT；两者不可用时，照片感素材或参考图编辑可考虑 Gemini。 |
| 轻量 3D 建模、烘焙与机构动画 | 硬表面零件、机械科普和风格化微缩 3D 世界用本机纯 Rust 通道（Sculta 零安装建模，按需配 Hullyeah 烘 AO、BoneDry 绑动画）；要真玻璃焦散或写实路径追踪再交本机 Blender 或 Colab L4 Blender。 |
| 生成视频片段 | 用 Gemini 生成短镜头；本机视频模型尚未接入。 |
| 配乐 | 先用适合且有授权的曲目，没有再用 Gemini 生成。 |
| 旁白、语音 | 中文旁白可先用已装的 video-craft 本机语音；英文、多语种、双人对话或无合适显卡可用 Gemini。 |
| 音视频转写 | 获准上传后用 Gemini 生成文字或字幕。 |
| 要显卡、大显存或长时间算力 | 本机没有、不够或只能降级时用 Colab：训练微调、开源模型推理、Blender 渲染、批量转写和超分、3D 重建等。先查计算单元余额和任务时长，再选能跑的较小 GPU。 |

## 技能

| 技能 | 版本 | 负责什么 |
|---|---|---|
| [capability-route](skills/capability-route/SKILL.md) | 0.2.3 | 通道盘点、路线选择、Gemini 赠金领取与跨项目多 key 配置 |
| [docvision](skills/docvision/SKILL.md) | 0.6.0 | 读 PDF、扫描件、公式、表格和图 |
| [imagecraft](skills/imagecraft/SKILL.md) | 0.4.1 | 选生图路线、出图和验收 |
| [meshcraft](skills/meshcraft/SKILL.md) | 0.1.0 | 纯 Rust 轻量 3D 建模、展 UV 烘 AO、3D/2D 骨骼与机构动画、三视图与 CAD |
| [clipgen](skills/clipgen/SKILL.md) | 0.1.1 | 生成视频镜头 |
| [soundgen](skills/soundgen/SKILL.md) | 0.1.1 | 音乐、语音、转写 |
| [gpu-borrow](skills/gpu-borrow/SKILL.md) | 0.2.1 | 判断何时借卡，在 Colab GPU/TPU 上跑脚本，查余额 |

## 要自己准备什么

- Gemini 通道需要用户自己在 AI Studio 创建并录入 API key。Google AI Pro 或 Ultra 主订阅每月有 $10–$100 的 Cloud 赠金，在 Google Developer Program 权益页领取；也可用单独结算。不配置不影响本机、GPT、PaddleOCR 或 Colab。见 [Gemini 安装与 key](skills/capability-route/references/gemini-setup.md)。
- GPT 订阅出图由用户登录官方 Codex CLI；没有订阅或图像额度只影响这条路线，不影响本地出图。PaddleOCR 的免费额度需官方 token，不配置也能做本地阅读。
- 有显卡可部署本机 ComfyUI 和 OCR 或使用已装的本机语音。没有合适显卡仍可读文字层、按设备试用轻量 OCR，或者在用户同意后走云端。Colab 另用自己的计算单元（Google AI Pro 每月 200，Ultra 每月 1,000 或 2,000），登录、配额和账单独立于 Gemini。
- 上传之前先说明发哪些内容；花钱或扣额度前报数量和估算。登录和账单由用户本人操作。

## 东西存在哪

| 东西 | 常用位置 |
|---|---|
| Gemini key、PaddleOCR token | Gemini 可用系统钥匙串或用户级 `~/.config/gemini-api/.env`（[一次导入、按编号选择](skills/capability-route/references/gemini-setup.md#34-key-放哪)）；PaddleOCR 的凭据在用户数据目录 |
| GPT 和 Colab 登录 | Codex 客户端自己的登录存储；Windows 下 Colab 为当前用户加密文件 |
| 绑定与模型 | imagecraft 用户配置和 ComfyUI 的 `models/`；OCR 用 docvision 用户数据目录 |
| 产物 | 项目 `.imagecraft/`、`.meshcraft/`、`.gemini-out/`、`docvision-out/`，或用户选定的目录 |

清理、迁移、位置覆盖和状态命令见 [存储表](skills/capability-route/references/storage.md)。项目输出目录加入项目 `.gitignore`，分享前检查是否含原始资料或密钥。

## 已验证的范围

本机 OCR 和 PaddleOCR 关键区域复核有小样本记录；本机 ComfyUI 和官方 Codex 订阅出图有产物记录，仍要逐张核对文字和连线。Gemini 在原生 Windows 跑通过 1K 文生图、默认 720p 文生视频、音乐和单人 TTS；Colab 跑通过一次性 CPU 和 T4 作业、T4 命名会话全流程和 L4 上的 Blender 渲染；meshcraft 在原生 Windows 跑通过 Sculta 0.4.6（WASM 多部件硬表面、`shell()`/`text3d()`、`inst()` 微缩世界、`draw` 工程三视图 SVG 及 `.glb`/`.step`/`.3mf`/`.stl` 导出）、Hullyeah 0.4.0（ARAP 展 UV、SDF-AO 烘焙与破损网格水密修复）、BoneDry 0.2.0（2:1 渐开线齿轮耦合、闭环曲柄滑块 `~2 µm` 残差、3 轴平滑 IK 与 2D `.spritesheet.png`/`.atlas.json`）、免 API 限流的 SHA-256 直链安装脚本，以及三者经 `loadGLB(fitSize)` 和 `stage3d.js` 实时 SSAO 合成的 3 支 1080p60 端到端视频。不要据此推断参考图编辑、图生视频、转写、可控视频时长、高分辨率或其他卡型已经通过端到端验证。
