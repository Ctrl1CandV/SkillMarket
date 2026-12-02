# google-ai-ultra 维护记录

## 0.2.0（2026-12-02）：原生 Windows 全链路实测后定稿

### 来源

0.1.0 由 Claude Code 根据官方文档编写：入口技能只负责安装和路由，具体调用交给官方 `gemini-api` CLI 和 Colab CLI。随后用户在 Pi（deepseek-flash）里按 0.1.0 从零接入，跑通了全部链路，并留下交接记录。0.2.0 根据这份交接做了改写，交接原件含账号、项目编号和本机路径，没有入库。

### 实测环境

- Windows 10 22H2，原生环境，没有走 WSL；Python 3.12（miniconda）；uv 0.12
- gemini-api 0.5.1；google-colab-cli 0.8.0（经 uvx 运行）
- 账号为 Google AI Ultra，已领取赠金并预付，使用付费层 API key

### 已验证

| 项 | 结果 |
|---|---|
| 图片 `image`（1K，16:9，JPEG） | 通过，约 650 KB |
| 视频 `video`（默认 720p） | 通过，10.0 秒，H.264 + AAC，约 55 秒出片 |
| 音乐 `music`（lyria-3.5） | 通过，约 2.5 分钟，44.1 kHz 立体声 |
| 语音 `tts` | 通过，24 kHz WAV |
| `--dry-run -o json` | 打印完整请求，key 被遮盖，不计费 |
| Colab `run`（CPU） | 通过，自动回收 |
| Colab `run --gpu T4` | 通过，检测到 Tesla T4，自动回收 |
| 0.2.0 脚本 | `install_gemini_api.py` 装到临时目录，校验和通过；`doctor.py` 的凭证判断（未设置/环境变量）和 `.env` 四种写法判断正确，colab token 检查读出 6 个 scope 与 refresh_token；`colab.ps1 usage` 和 `colab_smoke.py` CPU 冒烟通过 |

本轮实际花费约 $0.81，Colab 计算单元消耗不到 0.05。

### 踩坑与改动

| 坑 | 0.1.0 的写法 | 0.2.0 的处理 |
|---|---|---|
| 官方 `install.ps1` 在旧版 Windows PowerShell 上报 `New-Guid`/`Expand-Archive` 错误 | 只给官方脚本 | 新增 `install_gemini_api.py`：下载 release、校验 checksums、Python 解压、幂等加入用户 PATH |
| Colab token 约 2.5–3 KB，超过 Windows 凭据管理器 2560 字节的上限，每次都要重新登录 | 要求走 WSL | 新增 `colab.ps1`：uvx 运行固定版本，keyring 换成 `keyrings.alt` 的 DPAPI 加密文件；WSL 降为备选 |
| 授权页没勾敏感权限，scope 不全，token 无法保存 | 没有说明 | 排障条目，加上 doctor 检查 scope 数量和 refresh_token |
| `.env` 写成 `KEY=...`，读取时没剥前缀，返回 `API_KEY_INVALID`，被误判成模型权限问题 | 没有说明 | 规定 `GEMINI_API_KEY=` 写法和读取命令；doctor 检查 `.env` 格式，只报长度和前缀 |
| `gemini-api models` 是离线目录，被当成认证测试 | 没有说明 | 改用 `whoami`；doctor 解析凭证来源 |
| `colab run` 默认 30 秒无输出就超时，VM 预热会超过这个时间 | 没有说明 | 一律写 `--timeout 240` |
| 价格与赠金额度 | 没有数字 | `references/pricing.md`，注明抓取日期和来源 |

### 未验证

- A100/H100/L4/TPU 是否能分配（只测了 CPU 和 T4）
- 原生 Windows 上的 `colab ssh`/`repl`/`drivemount`/`edit`
- 视频请求体里的 `duration` 是否被服务端执行（请求能发出去，没有花钱实测）
- 图片 2K/4K、`-i` 改图与多参考图、视频 `--async`/`--resume`、图生视频
- macOS/Linux 路径（按官方文档编写，没有实测）
- 非 Pi 的其他宿主（Claude Code 只验证了技能能被识别）

后续见 [TODO](TODO.md)。
