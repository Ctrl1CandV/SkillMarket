---
name: soundgen
description: 需要生成配乐、合成旁白语音，或把音视频转成文本和字幕时使用。已有获准使用的音乐先复用。这里不做整片混音、音轨剪辑或本机语音模型安装。
metadata:
  version: "0.1.1"
---

# 配乐、旁白和转写

| 方案 | 适合什么 | 要准备什么 | 花费 | 已核对的范围 |
|---|---|---|---|---|
| 现成音乐 | 已有适合项目的录音 | 对应使用许可与文件 | 取决于许可 | 对照授权范围、署名和用途 |
| Gemini 音乐 | 没有合适授权曲目时做配乐 | CLI、API key、提示词和预算 | 按首，续写也可能增加请求 | 原生 Windows 跑通 Lyria 音乐，约 2.5 分钟，44.1 kHz 立体声 |
| video-craft 本机语音 | 中文旁白且已装本机模型 | 在 video-craft 中配置的语音环境 | 本机运行，不扣 API 额度 | 安装与硬件条件以 video-craft 的 `references/voice.md` 为准 |
| Gemini 语音 | 英文、多语种、双人对话，或不具备本机条件 | CLI、API key、朗读稿和预算 | 按 token | 原生 Windows 跑通单人 TTS，24 kHz 单声道 WAV；双人、多语种未实测 |
| Gemini 转写 | 获准上传的录音或视频要出字幕或文字 | CLI、API key、媒体文件和预算 | 随模型、媒体和输出计费 | 核对了 CLI 参数，没有端到端结果 |

## 用之前

`<skill>` 指本文件所在目录。从项目目录运行：

```text
python -I "<skill>/../capability-route/scripts/inventory.py" --only gemini
gemini-api music --help
gemini-api tts --help
gemini-api transcribe --help
```

盘点只是为了确认 Gemini 配没配好。复用现成的授权音乐，或用 video-craft 的本机语音时，不需要这一步；单独拿到本技能、旁边没有 `capability-route` 时，直接用后三条命令确认。

Gemini 没配好就看 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../capability-route/references/gemini-setup.md)。模型名和参数以 `--help` 为准，不凭记忆写。用本机旁白时直接到 video-craft 的 `references/voice.md`，此处不重复安装。

用全局 `.env` 时，把下文的 `gemini-api` 换成 `python -I "<skill>/../capability-route/scripts/gemini_env.py" --`。需要选编号时，在 `--` 前加 `--key-index 2`；上传和转写用同一编号。

## 制作配乐、语音或字幕

1. 配乐写清情绪、乐器和节奏；只要纯音乐就写 `instrumental only`。`music` 没有专用的时长参数。若预算只允许单次请求，用 `--auto-continue=false`，不要自动继续。
2. 旁白的正文会按字面朗读，把表演指示放进 `--style`。双人稿逐句用 `说话人:` 起头，名字须与 `--multi-speaker` 对应。
3. 转写先确认获准发送的文件与范围。小文件可直接 `-i`；CLI 的内联请求含编码约 20 MB 上限，原文件约 14 MB。较大文件改用已获准的分段，或在用户同意文件在服务端保留最多 48 小时后，用 `gemini-api files upload <文件> --wait`，再把返回的 `files/<id>` 交给转写。
4. 建立项目 `.gemini-out/` 并加入项目 `.gitignore`。复杂调用先加 `--dry-run -o json`；预览可能含原稿或媒体编码，不要分享。取得同意后按需要执行：

```text
gemini-api music "warm ambient synth, soft piano, instrumental only, 90 BPM" --auto-continue=false --out .gemini-out/bgm.mp3
gemini-api tts "要朗读的文字" --voice Kore --style "calm" --out .gemini-out/voice.wav
gemini-api tts "A: Welcome. B: Let's begin." --multi-speaker "A=Kore,B=Puck" --out .gemini-out/dialogue.wav
gemini-api transcribe -i meeting.mp4 --format srt --out .gemini-out/meeting.srt
```

转写支持 `md`、`text`、`json` 和 `srt`。已有产物可能被覆盖，重跑前换输出名或先保存旧版本。需要机器可读的路径时查看子命令帮助和 JSON 输出，不读取二进制或 base64。

## 花钱前先问

说明首数、朗读字数或媒体分钟数、可能的续写次数和费用，然后取得同意。批量循环前先敲定总量和预算。单价看 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/pricing.md](../capability-route/references/pricing.md)，不清楚时请用户看结算页。网络或认证失败先看 [Gemini 排障](../capability-route/references/gemini-troubleshooting.md)，不要直接重复提交。

## 取回和核对

确认 `.gemini-out/` 中的音频或字幕文件存在且大小合理。有 `ffprobe` 就核对时长、音轨、采样率、声道；若输入是视频，也可查其画面分辨率。

```text
ffprobe -v error -show_entries format=duration,size:stream=codec_type,sample_rate,channels,width,height -of json .gemini-out/voice.wav
```

有听音能力时听配乐和旁白，核对断句、漏念、发音和是否有唱词；字幕检查时间顺序、说话人和关键专名，并抽段对照原声。不能试听时如实说明只做了技术或文本检查。

key 和产物位置见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/storage.md](../capability-route/references/storage.md)。
