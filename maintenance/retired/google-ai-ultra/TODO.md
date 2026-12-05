# google-ai-ultra 待办

- [ ] 用户确认后实测 A100：`colab run --timeout 240 --gpu A100 colab_smoke.py --gpu --expect A100`，记录能否分配，以及 `colab usage` 显示的消耗速率。
- [ ] 补测媒体边界：图片 2K/4K、`-i` 改图与多参考图、视频 `--async` + `--resume`、图生视频、请求体 `duration`。每项各生成一次就够，先跟用户说明花费。
- [ ] 观察 google-colab-cli 新版本：如果官方修了 Windows keyring 问题，或正式支持 Windows，就放宽 `colab.ps1` 里固定的 0.8.0。
- [ ] gemini-api 是 beta 版，minor 版本之间可能有破坏性变化。升级后重跑 doctor 和一次 `--dry-run`，核对 SKILL.md 里的命令和参数。
- [ ] 在 macOS/Linux 或 WSL 上走一遍安装和登录。
