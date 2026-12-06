---
name: gpu-borrow
description: 借 Google Colab 的远端 GPU 或 TPU（T4、L4、G4、A100、H100）完成本机没有显卡、显存不够、要跑很久，或只能降级（换小模型、降分辨率、减采样）才跑得动的任务。用于模型训练与微调；开源大模型、扩散、视频、语音、音乐和 3D 模型推理；Blender Cycles 渲染；批量转写、超分和插帧；高斯泼溅重建；GPU 数据处理与实验。负责判断值不值得借卡、选卡与估算、查计算单元余额、上传、运行、取回和停机。本机显卡够用又不慢时不用；不用于常驻或对外的网页服务；登录和授权由用户本人完成。
metadata:
  version: "0.2.1"
---

# 借 Colab 的显卡

Colab 运行时是一台按计算单元计费的远端 Linux 机器，带 NVIDIA GPU 或 TPU、较大内存和现成的 CUDA 与 Python 环境。本机能写成脚本或命令的事，大多可以搬上去跑，再把结果取回。

## 什么时候该想到它

做方案时先问一句：有一张 24–96 GB 显存的卡，这个任务能做得明显更好或更快吗？能，就把借卡列为选项告诉用户，附卡型、预计时长和计算单元估算。

| 情况 | 例子 |
|---|---|
| 本机没有 NVIDIA 显卡，或显存装不下 | 跑 FLUX 完整版或开源视频模型，做 7B 以上模型的 LoRA 微调，部署大模型做批量推理 |
| 本机能跑，但只能降级 | Cycles 只敢开低采样和低分辨率；转写只能用小模型；生图只能用蒸馏小模型；3D 重建只能缩图 |
| 本机要跑很久 | 几百帧的渲染，几十小时音频的转写，超参搜索，成批的超分和插帧 |
| 需要 Linux 和 CUDA 环境 | vLLM、gsplat、带 CUDA 扩展的研究代码在 Windows 上装不上或很难装 |
| 不想占本机资源 | 几十 GB 的模型权重和数据集放在远端，用完即删 |

不值得借卡的情况：本机几分钟能跑完；数据不允许离开本机；需要常驻服务或给别人访问的网页。

各类任务的具体做法（装什么、用什么无界面命令、选什么卡、常见坑）见 [做法参考](references/recipes.md)。

## 选卡

| 加速器 | 显存 | 适合 | 消耗速率参考（计算单元/小时） |
|---|---|---|---|
| CPU（不加 `--gpu`） | — | 验证脚本能跑，纯 CPU 处理 | 约 0.1 以下 |
| `T4` | 16 GB | 小模型推理，转写，SD 1.5 级生图，Cycles 小场景 | 约 1.2–1.8（2026-12-06 实测 1.32） |
| `L4` | 24 GB | SDXL 与 FLUX 量化版，8B 模型 QLoRA，large 档转写，Cycles 常规场景 | 约 2.5–3（2026-12-06 实测 2.73） |
| `A100` | 40 或 80 GB | 训练和全量微调，开源视频模型，14B 左右模型推理 | 来源不一，约 5–15 |
| `G4`（RTX PRO 6000） | 96 GB | 超大显存推理，视频和 3D 模型，Cycles 用 OptiX 光追 | 约 10 |
| `H100` | 80 GB | 最重的训练和推理 | 约 16–20 |
| `--tpu v5e1`、`v6e1` | — | 只适合 JAX 或 PyTorch/XLA 代码 | 未查到 |

速率来自第三方和本插件的实测，Google 不公布，而且会调。开机后立刻运行 `colab usage`，读当前的实际速率再算总价。先选能跑的最小卡；G4 和 H100 一般要更高档的订阅。卡型的可用性随档位和资源池变化，`new` 返回 400 多半是没有这一档的权益或配额，先换小一档，不要反复申请同一档。`--high-mem` 申请大内存机型（需付费档，L4 和 TPU 会忽略这个参数）。

## 余额与额度

- 查余额：`colab usage` 显示当前余额、消耗速率和正在运行的分配数。停机后速率立刻归零，余额要过几分钟才扣下来；算花费用开机时读到的速率乘时长，不要拿停机后马上看到的余额。网页上，任何 Colab 笔记本底部的 “Colab paid products” 链接打开订阅和余额页（`colab pay` 打开同一页）。
- 额度从哪来：Google AI Pro 每月 200 计算单元；Google AI Ultra 每月 1,000 或 2,000（看档位），另有后台执行和高端 GPU；Colab 自己的 Pro、Pro+ 与按量购买的计算单元也计入同一余额。
- 余额用完后，账号回到免费档的规则：可能随时被终止，也禁止 SSH 和网页界面类的用法（见下面的规则）。

套餐、计算单元的有效期、运行时长上限，以及 Google Cloud 赠金的另一条路线，见 [额度与规则](references/plans-and-balance.md)。

## 用之前：安装 uv 与首次登录

`<skill>` 指本文件所在目录。从项目目录运行：

```text
python -I "<skill>/../capability-route/scripts/inventory.py" --only colab
powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>/scripts/colab.ps1" usage
```

盘点只是为了确认通道配没配好。单独拿到本技能、旁边没有 `capability-route` 时，跳过第一条，直接用后面的命令确认。

先装 [uv](https://docs.astral.sh/uv/)。这是 Colab 通道，不需要 Gemini key；若同时用 Gemini 生成媒体，另见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../capability-route/references/gemini-setup.md)。

官方 CLI 只声明支持 Linux 和 macOS。原生 Windows 走上面的包装命令（报 `uvx not found` 时，新开一个终端，或在当前会话执行 `$env:Path = "$env:USERPROFILE\.local\bin;$env:Path"`）：它用 `uvx` 运行固定版本，首次准备依赖时会联网；普通 Windows 凭据管理器放不下 Colab 的 token，包装器改用当前用户的 DPAPI 加密文件。macOS、Linux 和 WSL 可由用户执行 `uv tool install google-colab-cli`，直接用官方 `colab`。

首次由用户本人在自己的终端运行 `usage`，打开 CLI 给出的链接，在浏览器登录并勾选全部权限（Colab、Drive、Cloud），把页面显示的授权码贴回终端。助手不代为点击授权，也不反复重试。回到终端后重跑盘点，检查 `token` 是否显示 `scopes=6, refresh_token=True`。只看到浏览器授权成功不算已存储。

## 运行和收尾

下文的 `colab` 在原生 Windows 上替换为 `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>/scripts/colab.ps1"`。参数不确定就看 `colab <命令> --help`；`colab skill` 打印官方给代理的完整说明。

1. 开机前先跑 `colab usage` 看余额，并确认用户允许传哪些脚本、依赖和数据。先用 CPU 验脚本能执行和退出，再上卡。
2. 默认用一次性 `run`：开机、执行、回收一条命令完成，脚本报错时也会回收。脚本的退出码会传回本机。脚本输出走 stdout，开机、执行、停机的提示走 stderr，所以 `> colab-out/run.log` 基本只记脚本输出；例外是 CLI 落后于最新版时，每天第一次运行会往 stdout 打几行以 `[colab]` 开头的升级提示，处理日志时滤掉这些行，或由用户在 `~/.config/colab-cli/settings.json`（Windows 为 `%USERPROFILE%\.config\colab-cli\settings.json`）里设 `"enable_update_check": false`。给 `run` 加 `--timeout 240`，这是“多久没有输出就判失败”，VM 预热常超过默认的 30 秒；长时间无输出的任务调大或设 `0`，另外自己估总时长，空闲超时不是花费上限。
3. 要分几步装环境、执行、取文件时才建命名会话，并总是写 `-s <名字>`。同一会话里多次 `exec` 共用一个内核，导入和变量会保留。结束或失败都要 `stop`，退出后再看 `sessions`。
4. 跑几十分钟以上的任务，脚本要定期把检查点和中间结果写到 `/content/out/`，并分批 `download`；断线或被回收时只丢最后一段。

先建项目 `colab-out/` 并在 Git 项目中忽略它。脚本带参数时，在脚本路径前加 `--`：`colab run` 也会解析脚本后面的参数，脚本的 `--gpu`、`--timeout` 之类会被当成 CLI 自己的选项。一次性作业和 GPU 检查示例：

```text
colab run --timeout 240 --gpu T4 -- train.py --epochs 3 > colab-out/run.log
colab run --timeout 240 --gpu T4 -- "<skill>/scripts/colab_smoke.py" --require-gpu --expect T4
```

多步任务示例（获准后执行）：

```text
colab new -s exp --gpu L4
colab install -s exp -r requirements.txt
colab upload -s exp ./data.zip /content/data.zip
colab exec -s exp -f prepare.py
colab exec -s exp --timeout 0 -f train.py
colab download -s exp /content/out/model.pt ./colab-out/model.pt
colab log -s exp -o colab-out/exp.ipynb
colab stop -s exp
colab sessions
```

- `exec -f` 直接发送本地脚本，不用先 `upload`；也能执行 `.ipynb`，结果写回同目录的 `<名字>_output.ipynb`。图片输出用 `--output-image <路径>` 存到指定位置。远端工作目录是 `/content`，写绝对路径。
- 远端 shell 命令（`apt-get`、`ffmpeg`、`blender`、`nvidia-smi`）：`colab ssh -s <名字> -- '<命令>'`，需要本机有 `ssh` 客户端和 `~/.ssh/id_ed25519` 之类的密钥，原生 Windows 上未验收。不能用时改为 `exec` 加 IPython 的 `!` 前缀：`echo '!nvidia-smi' | colab exec -s <名字>`（这是 PowerShell 和 bash 的写法，`cmd.exe` 会把单引号也传过去）；多行脚本以 `%%bash` 开头，写成本地文件用 `exec -f` 发送，或在 PowerShell 里用 here-string 管道传入；交互提示会卡住，所以命令一律加 `-y` 之类的非交互参数。不可信的文字不要拼进 `!` 行或 `%%bash`，用 `--env NAME=VALUE` 传进去再由 Python 读取。
- `--env` 也可用来传 Hugging Face token 之类的值，但它会出现在本机的进程参数里。先问用户，不写进脚本、日志和提交。
- 想让用户在浏览器里看同一台机器：`colab url -s <名字> --open` 把 Colab 网页接到这个会话，不另开 VM。
- 内核卡死：`colab restart-kernel -s <名字>` 保留机器只重置内核。并行跑多个代理任务时，用全局参数 `--config <文件>` 隔开各自的会话记录。
- `repl`、`drivemount`、不带 `-- CMD` 的 `ssh` 需要真人终端，助手不运行；挂载 Drive 由用户本人做。CLI 自己的登录方式是全局选项 `--auth`（`oauth2` 或 `adc`），包装器用默认的 `oauth2`。常见问题见 [排障](references/troubleshooting.md)。

## 不能做的事

Colab 所有托管运行时都禁止：与交互计算无关的文件托管、媒体分发或网页服务，种子和 P2P 下载，连接远程代理，挖矿，拒绝服务攻击，破解密码，用多个账号绕过限制，制作深度伪造，用容器之类的手段绕过反滥用策略。没有正的计算单元余额（免费档或余额用完）时还禁止：SSH 与远程桌面之类的远程控制，绕开笔记本、主要通过网页界面使用（例如开着 ComfyUI 或 WebUI 出图），运行分布式计算节点。

所以生图、生视频一类的工具用无界面的脚本或 API 调用，不要开公网隧道把网页界面暴露出去。涉及真人肖像的换脸或仿冒，无论哪个档位都不做。

## 消耗计算单元前先问

先报卡型、预计分钟数、剩余计算单元和消耗估算，再取得同意。A100、G4、H100，或计划超过一小时的作业，要单独说明为什么需要这一档，以及停止条件。不能估算就让用户核对 `colab usage`，不要套用 Gemini API 的赠金；见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/pricing.md](../capability-route/references/pricing.md)。

## 取回、核对和存储

保存日志和下载文件到项目目录。检查退出结果、关键日志、文件大小和必要的哈希；冒烟脚本应打印 `COLAB_SMOKE_OK`，有 GPU 参数时核对实际卡型。远端磁盘在停机后清空，停机前取回要保留的内容。大文件先在远端打包成一个压缩包再下载。凭据、缓存与产物见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/storage.md](../capability-route/references/storage.md)。

## 已核对的范围

原生 Windows 包装器（2026-12-06，CLI 0.8.0）实跑通过：一次性 CPU 与 T4 作业及退出码回传；T4 命名会话的全流程（`install`、多次 `exec` 保留状态、`!` 与 `%%bash`、`--env`、`upload`、`download`、`status`、`log` 导出、`url`、`stop`）；L4 上 Blender Cycles 用 OptiX 渲染一帧。之后把固定版本升到 0.8.1，复测了 `usage`、`sessions` 和一次 CPU 冒烟。`ssh -- CMD`、A100、G4、H100、TPU，以及 [做法参考](references/recipes.md) 里 Blender 以外的做法还没有实跑，第一次用时先拿小样本试。
