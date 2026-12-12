---
name: clipgen
description: 用视频生成模型制作几秒到十几秒的镜头和片段素材。整支由代码制作、剪辑或排版的视频用 video-craft。本技能不替用户操作 Flow 等网页。
metadata:
  version: "0.1.1"
---

# 生成视频片段

| 方案 | 适合什么 | 要准备什么 | 花费 | 已核对的范围 |
|---|---|---|---|---|
| Gemini 文生视频 | 短镜头、氛围素材、动作过渡 | CLI、API key、上传同意和预算 | 按分辨率和秒数扣 Cloud 赠金或 API 账单 | 原生 Windows 跑通默认 720p 文生视频，10 秒，H.264 + AAC，约 55 秒出片 |
| Gemini 图生视频 | 从已授权的画面延伸动作 | 另备参考图 | 按视频计费 | CLI 支持 `-i`；未实测图生视频 |
| 本机视频模型 | 未接入 | — | — | — |

## 用之前

`<skill>` 指本文件所在目录。从项目目录运行：

```text
python -I "<skill>/../capability-route/scripts/inventory.py" --only gemini
gemini-api video --help
```

盘点只是为了确认通道配没配好。单独拿到本技能、旁边没有 `capability-route` 时，跳过第一条，直接用后面的命令确认。

Gemini 没配好就看 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../capability-route/references/gemini-setup.md)。模型名和参数以 `--help` 为准，不凭记忆写。

用全局 `.env` 时，把下文的 `gemini-api` 换成 `python -I "<skill>/../capability-route/scripts/gemini_env.py" --`。需要选编号时，在 `--` 前加 `--key-index 2`；恢复任务用原编号。

## 制作片段

1. 写清主体、动作、镜头、画幅，以及要不要保留原生音轨。告知会发送的提示词和参考图，获得上传同意。
2. 建立 `.gemini-out/`，在 Git 项目中忽略这个目录。先加 `--dry-run -o json` 查看合成请求，不要共享包含媒体编码的预览。
3. 获得预算同意后提交一条。下例的第一条只预览，第二条才实际提交：

```text
gemini-api video "晨光里的海浪，固定低机位" --aspect-ratio 16:9 --resolution 720p --out .gemini-out/clip.mp4 --dry-run -o json
gemini-api video "晨光里的海浪，固定低机位" --aspect-ratio 16:9 --resolution 720p --out .gemini-out/clip.mp4
gemini-api video "让画面中的云缓慢向左移动" -i .gemini-out/reference.jpg --out .gemini-out/reference-motion.mp4
```

默认会等待并写盘。帮助也提供 `--async` 返回 ID，以及 `gemini-api video --resume <id> --out <路径>` 查询原任务，两者未做实际出片验证。中断而已有 ID 时先查询原任务，不直接重交。CLI 没有专用的时长开关；高级 `--body` 可请求 `{"response_format":{"type":"video","duration":"6s"}}`，但服务端是否按指定秒数出片未实测，不承诺准确时长。更高分辨率也未做出片验证。

## 花钱前先问

先把条数、预计秒数、分辨率和估算成本告诉用户。超过 3 条、任何批量循环、1080p 或 4K 请求都要明确报出总量和总价再执行。单价见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/pricing.md](../capability-route/references/pricing.md)；不清楚时让用户核对 AI Studio 结算页。遇到退出码 1 或 3，先查盘点和 [Gemini 排障](../capability-route/references/gemini-troubleshooting.md)。

## 取回和核对

结果在项目 `.gemini-out/`。先检查文件存在且大小合理；有 `ffprobe` 时查时长、分辨率、编码和是否有音轨：

```text
ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,width,height -of json .gemini-out/clip.mp4
```

能看能听时打开成品，核对动作、画幅、切点和声音；不能时说明只做了技术检查。不要把二进制或 base64 放进对话。交付时给路径和实际时长；整片制作交给 `video-craft`。

key 和产物的清理见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/storage.md](../capability-route/references/storage.md)。
