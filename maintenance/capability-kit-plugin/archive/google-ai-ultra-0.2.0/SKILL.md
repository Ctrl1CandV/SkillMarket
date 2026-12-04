---
name: google-ai-ultra
description: 让 Agent 自主使用 Google AI Ultra/Pro 订阅附带、能被程序调用的权益：用每月 Cloud 赠金调 Gemini API 生成图片（Nano Banana）、视频（Gemini Omni Flash）、音乐（Lyria）和语音（TTS），并借 Colab 的 T4/L4/A100/H100 GPU 跑本地脚本和实验。负责安装、放置 API key、登录自查、命令用法、费用提醒和 Windows 上的已知坑。用户提到 Gemini、Google 赠金或 Cloud 额度、Ultra 会员、Nano Banana、Lyria、Omni、Colab GPU、“用谷歌生成图/视频/音乐”、“借显卡跑实验”时使用。不负责 Flow/Whisk 网页积分，也不接入 Antigravity 额度。
metadata:
  version: "0.2.0"
---

# Google AI Ultra：生成媒体与借用 GPU

订阅里能被 Agent 程序调用的只有两条线。这个技能负责把两条线装好、配好，教会 Agent 正确调用：

| 需求 | 工具 | 花的是什么 |
|---|---|---|
| 图片、视频、音乐、语音、文件分析与转写 | 官方 `gemini-api` CLI | 每月 Google Cloud 赠金，按 API 价格扣 |
| GPU/TPU 跑脚本、训练、推理 | 官方 Colab CLI（本技能的 `scripts/colab.ps1` 包装） | Colab 计算单元 |

下文的 `<skill>` 指这份 SKILL.md 所在的目录。模型名和参数更新很快，**不要凭记忆写**，以 `gemini-api <命令> --help` 和 `colab <命令> --help` 为准。遇到报错先看 [references/troubleshooting.md](references/troubleshooting.md)，报价前先看 [references/pricing.md](references/pricing.md)。

## 0. 先体检

```bash
python -I <skill>/scripts/doctor.py                     # 只读检查，不花钱、不打印密钥
python -I <skill>/scripts/doctor.py --env-file .env     # 顺带检查 .env 里 key 的格式
```

体检会逐项列出 `OK`、`MISS`、`INFO`，缺什么就按下面对应的步骤补，已经 OK 的不要重装。在 Windows 的 PowerShell 里，`python` 可能指向微软商店的占位程序（退出码 9009）。遇到这种情况改用 Git Bash，或写真实解释器的完整路径（用 `where.exe python` 查）。

## 1. 安装 gemini-api

先告诉用户要装什么，用户同意后再执行：

```bash
python -I <skill>/scripts/install_gemini_api.py          # 最新版；--version v0.5.1 可锁定版本
```

脚本会从官方 GitHub release 下载对应平台的压缩包，用 `checksums.txt` 校验后解压。Windows 上装到 `%LOCALAPPDATA%\Programs\gemini-api`，并把这个目录加进用户 PATH。**当前终端不会刷新 PATH**，这一轮要用脚本打印出来的完整路径调用。macOS/Linux 也可以直接用官方的 `install.sh`。官方 PowerShell 安装脚本在旧版 Windows PowerShell 上会报错，所以 Windows 默认用这个脚本。

可选：装官方技能，供需要写 SDK 代码时查阅：`npx skills add google-gemini/gemini-skills --skill gemini-api-cli --global`。

## 2. 放置 API key（由用户本人完成）

API key 和账单都属于用户，Agent 只负责说明步骤和事后检查，不要替用户在网页上填写或点击确认，也不要在回复里复述 key：

1. 用户打开 <https://aistudio.google.com>，按左侧提示领取每月赠金、绑定 Cloud 结算账号，并**预付至少 $5**。不预付就扣不了赠金。只有订阅主账号能用赠金。
2. 在 AI Studio 创建 API key。
3. 存放 key，二选一：
   - **推荐**：用户在自己的终端运行 `gemini-api configure`，按提示粘贴 key。key 存进系统钥匙串（Windows 是凭据管理器），之后所有命令自动生效，Agent 不经手 key。
   - **项目 `.env`**：只写一行 `GEMINI_API_KEY=<key>`，并确认 `.env` 已被 `.gitignore` 忽略。Agent 每次调用前按下面的方式读取。**必须去掉 `NAME=` 前缀**，否则发出去的是整行，服务端会返回 `API_KEY_INVALID`：

     ```bash
     export GEMINI_API_KEY="$(sed -nE 's/^[[:space:]]*GEMINI_API_KEY[[:space:]]*=[[:space:]]*//p' .env | head -1 | tr -d '\r\n"')"
     ```

     ```powershell
     $env:GEMINI_API_KEY = ((Get-Content .env | Select-String '^\s*GEMINI_API_KEY\s*=' | Select-Object -First 1).Line -replace '^\s*GEMINI_API_KEY\s*=\s*', '').Trim().Trim('"')
     ```

4. 检查：重跑 `doctor.py`，`gemini-api credential` 应为 OK。不要用 `gemini-api models` 判断 key 是否可用，它只是离线模型目录，没有 key 也能输出。

`gemini-api` 只读 `GEMINI_API_KEY`，**不读 `GOOGLE_API_KEY`**。也不要把 API key 放进 `GEMINI_ACCESS_TOKEN`，那样会得到误导性的 401。

## 3. 准备 Colab（首次登录由用户本人完成）

前提是装好了 [uv](https://docs.astral.sh/uv/)。Colab CLI 官方只支持 Linux/macOS，但在原生 Windows 上通过本技能的包装脚本实测可用（CPU 和 T4 跑通）。包装脚本会用 uvx 运行固定版本的 CLI，并把登录 token 存到不受长度限制的加密文件里。直接调用 `colab` 的话，Windows 凭据管理器存不下 token，每次都会要求重新登录。

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File <skill>/scripts/colab.ps1 usage
```

第一次运行会打印一个授权链接。**让用户本人在自己的终端运行上面这条命令**，在浏览器里登录，并在授权页**勾选全部权限**（Colab、Drive、Cloud 这几项需要手动勾）。Agent 拿不到浏览器授权，不要自己反复重试。之后跑 `doctor.py`，确认 `colab login token stored` 显示 `scopes=6, refresh_token=True`。只看到浏览器提示授权成功不算数。

macOS/Linux 上直接 `uv tool install google-colab-cli`，然后用 `colab …`，用 `colab whoami` 查看登录状态。

## 4. 生成媒体

产物统一放到项目的 `.gemini-out/` 下。如果项目是 git 仓库，把这个目录加进 `.gitignore`。媒体命令会把文件写到磁盘，stdout 只打印路径。**不要把二进制或 base64 读进上下文**。需要结构化结果时加 `-o json`，从 `.path` 取文件路径。

```bash
# 图片：默认 Nano Banana 2.1；--image-size 512/1K/2K/4K；-i 改图或叠加参考图（可重复）
gemini-api image "提示词" --aspect-ratio 16:9 --image-size 1K --output-mime-type image/jpeg --out .gemini-out/hero.jpg
gemini-api image "改成雪夜" -i .gemini-out/hero.jpg --output-mime-type image/jpeg --out .gemini-out/hero-snow.jpg

# 视频：默认 gemini-omni-1.2-flash、720p，带原生音轨；不指定时长时实测约 10 秒，约 1 分钟出片
gemini-api video "提示词" --aspect-ratio 16:9 --resolution 720p --out .gemini-out/clip.mp4
gemini-api video "让画面动起来" -i .gemini-out/hero.jpg --out .gemini-out/hero.mp4
# 长任务：--async 返回 ID，之后 gemini-api video --resume <id> --out <路径>
# 指定时长：CLI 没有专门的参数，只能写在请求体里，例如 --body '{"response_format":{"type":"video","duration":"6s"}}'；请求能发出去，但服务端是否严格按这个时长出片还没实测

# 音乐：默认 lyria-3.5，没有时长参数，一首约 2.5 分钟；想要纯音乐就在提示词里写 instrumental only
gemini-api music "calm warm ambient synth, soft piano, instrumental only, 90 BPM" --out .gemini-out/bgm.mp3

# 语音：24 kHz 单声道 WAV；--voice 选音色，--style 调语气；双人对话用 --multi-speaker "A=Kore,B=Puck"
gemini-api tts "要朗读的文字" --voice Kore --style "calm" --out .gemini-out/voice.wav

# 分析与转写
gemini-api analyze -i report.pdf "列出关键结论"
gemini-api transcribe -i meeting.mp4 --format srt --out .gemini-out/meeting.srt
```

调用规矩：

- 参数不确定时先看 `--help`。复杂请求先加 `--dry-run -o json` 预览完整请求，这一步不花钱，key 也会被遮盖。
- 退出码：`0` 成功；`1` API、网络、限流或结算问题；`2` 参数错误；`3` 认证失败。遇到 `1` 和 `3` 先跑 doctor，再查排障文档。
- 生成完成后核对产物：文件存在，大小合理；有看图能力就打开看一眼，没有就如实说明只做了技术检查。

## 5. 借 GPU 跑实验

下面的 `colab` 在 Windows 上一律指 `powershell -NoProfile -ExecutionPolicy Bypass -File <skill>/scripts/colab.ps1`，在 macOS/Linux 上直接用 `colab`。

```bash
# 一次性任务（首选）：开机 → 跑本地脚本（可带参数）→ 自动回收，脚本报错也会回收
colab run --timeout 240 --gpu T4 train.py --epochs 3 > run.log

# 多步任务：命名会话，同一会话里的变量和 import 会保留；用完必须 stop
colab new -s exp --gpu A100
colab install -s exp torch transformers
colab exec -s exp -f train.py
colab download -s exp /content/out/model.pt ./model.pt
colab stop -s exp

# 余额、会话、GPU 是否可用
colab usage
colab sessions
colab run --timeout 240 --gpu T4 <skill>/scripts/colab_smoke.py --gpu --expect T4
```

调用规矩：

- 开 GPU 前先 `colab usage` 看余额和消耗速率。能用 T4/L4 就不用 A100/H100。
- `colab run` 一律带 `--timeout 240`。默认的 30 秒常常等不到 VM 起来。
- `colab new` 带加速器参数时返回 400，说明账号没有这张卡的权限或配额。改用 `--gpu T4` 或 CPU，不要反复重试。
- `exec -f` 会自动把本地脚本内容发到远端，不用先上传。远端工作目录是 `/content`。数据和结果用 `upload`、`download` 传输。
- **任务结束一定 `colab stop`**，空闲的 VM 也在扣计算单元。
- 不要在 Agent 里运行 `colab repl`、`colab auth`、`colab drivemount` 或不带 `-- CMD` 的 `colab ssh`，它们需要真人终端。要在 VM 上执行 shell 命令，用 `echo '!nvidia-smi' | colab exec -s <名称>`。
- 更多子命令看 `colab <命令> --help`，或者 `colab skill`（官方 Agent 说明）。

## 6. 花钱前先问

以下情况先向用户说明数量和估算成本（单价见 [pricing.md](references/pricing.md)），得到同意再执行：

- 一次生成超过 3 个视频，或任何批量生成循环；
- 1080p/4K 视频，或 4K 图片批量生成；
- 开 A100/H100，或预计 GPU 运行超过 1 小时。

查不到价格时，让用户去 <https://aistudio.google.com/billing> 或用 `colab usage` 确认，不要编价格。

## 7. 不做的事

- **不接 Antigravity 额度**：不要用 OpenCode 等第三方工具借用 Antigravity 或 Gemini Code Assist 的 OAuth 登录来调模型。官方论坛有大量付费用户因此被封号（403 ToS）。
- **不自动化 Flow、Whisk、Gemini App 网页**：订阅里的 Flow 积分只能在网页里手动使用，没有 API。
- 不替用户输入或复述密钥，不替用户在账单页点确认，不把 key 写进会提交的文件。
