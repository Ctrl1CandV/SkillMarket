---
name: imagecraft
description: 辅助型生图：为文章与汇报配图、前端页面方案比较、图标底图与无字素材、需要一张图才能继续讨论的任务出图；也为本身不能生图的模型补上出图、取回、核对与记录的链路。用户说“画一张”“生成图片”“配图”“出几版视觉稿”“做个封面/插画/背景”时使用。出图有三条通道：本机 ComfyUI（默认 FLUX.2 klein，短中文标题可选 Z-Image Turbo）、用户已有的 GPT 订阅，以及用户配置的 Gemini API。内容与数字必须精确、或以后还要反复修改的图改用 HTML/SVG/TikZ 原生绘制。首次使用先判断本机条件，产物与中间文件放项目 .imagecraft/ 便于清理。不用于数据图表绘制、可交互网页实现或照片修图。
metadata:
  version: "0.4.1"
---

# Imagecraft：辅助生图

用于文章和汇报配图、前端视觉方向比较、无字素材和草图。宿主不能生图时，可由本技能出图、取回文件并记录结果；宿主不能看图时，只报告技术校验，把画质判断交给用户。栅格视觉稿不是可交互网页。

## 先选路径

先问这张图以后还要不要改、内容是否必须精确；要改或必须精确就走原生绘制，能接受栅格成品再选出图通道。

| 情况 | 用哪条路 | 代价 |
|---|---|---|
| 内容必须逐字精确，或以后要反复修改 | HTML / SVG / TikZ / PPT 原生绘制 | 要编排内容并检查渲染 |
| 无字素材、风格探索，本机显卡够 | ComfyUI 默认 FLUX.2 klein | 需准备权重和显存；文字与连线不可靠 |
| 少量中文标题，本机显卡够 | ComfyUI `--model z-image-turbo` | 需增配权重；只支持文生图，仍要逐字核对 |
| 文字多的成品和结构图，有 GPT 订阅 | `scripts/cloud_codex.py` | 需上传授权和额度；可能拥堵或画错连线 |
| 没有合适显卡和 GPT 订阅，或要照片感、按参考图改图，且有 Gemini key | `scripts/cloud_gemini.py` | 需上传授权和 API 额度；先估价，参考编辑还需实际验收 |

复杂结构图若必须保证节点和连线，选原生绘制。更多取舍见 [路线分工](references/routing.md)。

## 首次使用：先判断这台机器

1. 用 `discover` 看显卡、显存和现有 ComfyUI，再核对可用内存。`present_but_inaccessible` 表示当前环境无法访问显卡，请用户在普通终端确认，不当作没有显卡。
2. 硬件合适时优先复用现有 ComfyUI，再用 `models plan` 查所需权重。缺环境或权重时由用户决定是否准备，不自动安装或下载。显存分档和绑定步骤见 [部署与复用](references/deployment.md)。
3. 本机不合适时，按用途和已有账号考虑 [GPT 订阅](references/cloud-fallback.md) 或 [Gemini](references/gemini-route.md)。先查安装、权限和额度，再征得上传授权。

**各通道都用不了时，先停下来说清楚。** 任务要的是栅格图，而本机、GPT 和 Gemini 都不可用时，先说明缺的条件和补齐方式。不要把代码绘图冒充生成图。可提出矢量示意图等替代方案，由用户决定；问不了时，交付开头注明它是代码绘制的替代品、如何换成生成图，只做一两轮调整。

## 每次任务怎么做

先把要求写成能核对的东西，再出图。"专业、精美、高质量"这类词对结果没有约束力，逐字的文案清单和具体的风格描述才有。

1. **写 brief**：项目里有开工确认单（`docs/briefs/`，由 dev-kickoff 写成）时，先从中取用途、风格与参考，已定的不再问。写清主体、用途、画幅、必须出现的文字、必须避免的元素，存到 `<project>/.imagecraft/briefs/`。按任务类型套 [需求与验收](references/task-briefs.md) 的模板；密集页面与架构图用清单式写法。
2. **写提示词**：本机模型用英文写清主体、位置、材质、光线和构图，缺什么补什么，不必凑长度；要出现的文字用引号原样给出。写法见 [本机提示词](references/task-briefs.md#本机提示词怎么写)。GPT 直接用内容契约。
3. **生成**：本机先 `plan` 看清要提交什么，再用新的输出目录 `generate`。素材、插画这类凭感觉挑的图，经用户同意可换 2–4 个 seed 各出一张再挑；文字、计数或结构错了，改 brief 或换路径，而不是继续换 seed。GPT 和 Gemini 都要说明会上传什么和消耗多少额度，每张取得授权后才提交。
4. **打开看**：脚本成功只代表像素生成了。文字、节点、箭头、数值逐项核对，记下多出来的东西。
5. **交付**：给出绝对路径、尺寸、seed（云端写"未提供"）和实际观察到的问题。栅格图要说明改字需重出。

```text
# 本机
<python> <skill>/scripts/imagecraft.py plan --prompt-file <brief.txt> --seed 42
<python> <skill>/scripts/imagecraft.py generate --prompt-file <brief.txt> --output <project>/.imagecraft/jobs/<slug> --wait 600
<python> <skill>/scripts/imagecraft.py generate --model z-image-turbo --prompt-file <brief.txt> --output <project>/.imagecraft/jobs/<slug>-z --wait 600
<python> <skill>/scripts/imagecraft.py review --job <dir> --verdict accepted --notes "看到什么就写什么"

# GPT 订阅（已获上传授权）
<python> <skill>/scripts/cloud_codex.py generate --prompt-file <brief.txt> --output <project>/.imagecraft/jobs/<slug>-cloud --approve-cloud --wait 600
<python> <skill>/scripts/cloud_codex.py status --job <project>/.imagecraft/jobs/<slug>-cloud

# Gemini（已获上传授权；先加 --dry-run 可预览请求）
<python> <skill>/scripts/cloud_gemini.py --prompt-file <brief.txt> --output <project>/.imagecraft/jobs/<slug>-gemini --approve-cloud
```

本机用 `--reference` 时默认选 FLUX。预检失败且确认没有提交时，解决问题后可换新目录重试。已经发起提交或结果不明时先查原任务，不新开目录重交；本机和 GPT 用 `status`/`resume`，Gemini 先检查原目录的回执和图片。

## 工作区约定

临时内容和结果都放在**用户当前项目**里，方便一次性清理：

```text
<project>/.imagecraft/
  briefs/     本次任务的提示词与内容清单
  jobs/       每次生成一个目录，成功后有图片与 job.json
  scratch/    参考图、裁切、对照图
  evidence/   需要保留的验收记录与评语
```

- 把 `.imagecraft/` 加进项目的 `.gitignore`；用户明确要归档时才提交。
- 一个任务一个目录，名字用用途（`hero-ceramics/`、`fig2-pipeline/`），后期好认。
- 产物还要用时，把最终图拷到用户指定位置；之后 `.imagecraft/` 可整体删除。清理前先确认没有未交付的内容。
- 需要换位置时用显式 `--output`，不改全局默认。
- 为了预览临时要装的依赖，放进项目自己的环境（`.venv`、`node_modules`）。不往用户目录装字体或全局包；确实需要时先说明要改什么。

### 东西存在哪

- 绑定配置：Windows `%LOCALAPPDATA%\imagecraft\config.json`；其他系统 `$XDG_STATE_HOME/imagecraft/config.json`，默认 `~/.local/state/imagecraft/config.json`。也可通过 `--config` 指定。
- 模型权重：所绑定的 `ComfyUI/models/`，或 `configure --models-root` 指定的共享根。先确认其他任务不再使用，再删除。
- GPT 订阅：登录归官方 Codex 管理；它还在 `$CODEX_HOME/generated_images/<线程>/`（默认 `~/.codex/generated_images/` 下）保存图片副本。删除项目产物不会删除客户端副本或历史。
- Gemini key：可交给 `gemini-api` 管理，或用插件共用的 `~/.config/gemini-api/.env`（[按编号选择](references/gemini-route.md)）；不存进本技能的配置或回执。
- 项目 `.imagecraft/`：保存提示词、参考图、产物与验收记录。导出要保留的图后可以清理。

总表见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/storage.md](../capability-route/references/storage.md)。

## 验收纪律

- 文字和结构分开算：标签读得出不代表节点没有合并，箭头只按准确的起点、终点和方向认。
- 连线两端分别看；跨区或绕行的线可裁出起点和终点放大核对。
- 对照原始材料，不只对照提示词。核对缺失内容，也记录多出的标记和版式偏差。
- 区分四种产物：模型原图、局部修补、分层合成、整图重建。修补过的图注明改了哪一块。
- 一张成功不等于这类任务都能成；没有跨图证据就不下质量结论。

## 边界

- 私人照片、未公开设计或论文只在用户明确同意、并知道会离开本机时才上传云端。
- 用户有游戏或其他 GPU 任务在跑时不启动推理，也不关闭用户进程。`generate` 提交前会采样显卡利用率，忙时拒绝并说明占用情况；问过用户、得到同意后才加 `--allow-busy-gpu`。
- 订阅路径只用官方客户端自己的登录：不读 cookie 或 token，不切 API key，不买 credits，不轮换账户绕额度。
- 模型按用途增配，不为"覆盖更多类型"预装。

## 按需阅读

| 现在要决定的事 | 读 |
|---|---|
| 这张图该走本机、GPT、Gemini 还是写代码 | [路线分工](references/routing.md) |
| 怎么组织提示词、不同题材看什么 | [需求与验收](references/task-briefs.md) |
| 内容要精确、文字要可控 | [内容前置](references/content-first.md) |
| 只错几个字或一条线 | [局部修补](references/raster-repair.md) |
| 首次部署、复用现有 ComfyUI、迁移 | [部署与复用](references/deployment.md) |
| GPT 订阅：安装、登录、提交、额度与失败处理 | [云端路径](references/cloud-fallback.md) |
| Gemini：配置、预览请求、文生图与参考图 | [Gemini 路线](references/gemini-route.md) |
| 模型与工作流的出处 | [来源](references/sources.md) |

所有相对路径以本文件所在目录为基准，不要按当前工作目录猜。
