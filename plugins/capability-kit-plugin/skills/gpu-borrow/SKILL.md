---
name: gpu-borrow
description: 把本地 Python 脚本交给 Colab 的 GPU 跑训练、推理或实验。适合本机没有合适显卡、任务能在有限时间内完成的情况。不用于常驻服务，也不替用户在浏览器登录和授权。
metadata:
  version: "0.1.1"
---

# 借 Colab GPU 跑脚本

| 方案 | 适合什么 | 要准备什么 | 花费 | 已核对的范围 |
|---|---|---|---|---|
| Colab `run`，CPU | 先验脚本能执行和退出 | uv、登录及可用余额 | 计算单元，先看 `usage` | 原生 Windows 包装器跑通 CPU，完成后自动回收 |
| Colab `run --gpu T4` | 一次性 GPU 作业 | 同上，外加 T4 配额 | 随卡型和运行时长扣计算单元 | 原生 Windows 拿到 T4，完成后自动回收 |
| Colab 命名会话 | 多步安装、执行和下载 | 记住会话名，安排持续检查及停机 | VM 空闲也可能扣计算单元 | 会话列表已核对；端到端多步、L4、A100、H100 及 macOS/Linux 未实测 |

## 用之前：安装 uv 与首次登录

`<skill>` 指本文件所在目录。从项目目录运行：

```text
python -I "<skill>/../capability-route/scripts/inventory.py" --only colab
powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>/scripts/colab.ps1" usage
```

盘点只是为了确认通道配没配好。单独拿到本技能、旁边没有 `capability-route` 时，跳过第一条，直接用后面的命令确认。

先装 [uv](https://docs.astral.sh/uv/)；这是 Colab 通道，不需要 Gemini key。若同时用 Gemini 生成媒体，另见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../capability-route/references/gemini-setup.md)。原生 Windows 走上面的包装命令；它用 `uvx` 运行固定版本，首次准备依赖时会联网。普通 Windows 凭据管理器放不下此 token，包装器改用当前用户的 DPAPI 加密文件。

首次由用户本人在自己的终端运行 `usage`，打开 CLI 给出的链接，在浏览器登录，并勾选全部权限，包括 Colab、Drive、Cloud。助手不代为点击授权，也不要反复重试。回到终端后重跑盘点，检查 `token` 是否显示 `scopes=6, refresh_token=True`。只看到浏览器授权成功不算已存储。macOS/Linux 可由用户执行 `uv tool install google-colab-cli`，直接用 `colab whoami` 确认登录。

## 运行和收尾

下文的 `colab` 在原生 Windows 上替换为 `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>/scripts/colab.ps1"`。macOS/Linux 或 WSL 用官方 `colab`。参数不确定就看 `colab <命令> --help`，或用 `colab skill` 查官方说明。

1. 开机前先跑 `colab usage` 看余额和消耗速率，并确认用户允许传哪些脚本、依赖和数据。先用 CPU 验脚本，再选能跑的较小卡；能用 T4/L4 就不用 A100/H100。
2. 默认用一次性 `run`，正常结束或脚本报错时会自动回收。给 `run` 加 `--timeout 240`，VM 预热常超过默认的 30 秒无输出等待；长任务按需调大。另估计任务总时长，空闲超时不是总花费上限。中断后用 `colab sessions` 核对是否有残留。
3. 确实需要在同一会话保留变量、导入或临时数据时才建命名会话。创建成功后记下名称，结束或失败都要 `stop`，退出后再看 `sessions`。

先建项目 `colab-out/` 并在 Git 项目中忽略它。一次性作业和 GPU 检查示例：

```text
colab run --timeout 240 --gpu T4 train.py --epochs 3 > colab-out/run.log
colab run --timeout 240 --gpu T4 "<skill>/scripts/colab_smoke.py" --gpu --expect T4
```

多步任务示例（获准后执行）：

```text
colab new -s exp --gpu T4
colab install -s exp torch transformers
colab exec -s exp -f train.py
colab download -s exp /content/out/model.pt ./colab-out/model.pt
colab stop -s exp
colab sessions
```

`exec -f` 会发送本地脚本内容，不用先 `upload`。远端工作目录是 `/content`。需要拿数据进去或拿结果回来时用 `upload`、`download`，先核对路径和授权范围。`new` 带 GPU 返回 400 时先确认权限和配额，可在用户批准后改 T4 或 CPU，不反复碰同一卡型。

`repl`、`auth`、`drivemount` 和不带 `-- CMD` 的 `ssh` 需要真人终端，不要在助手里运行。只想在 VM 执行一条 shell 命令时，可用 `echo '!nvidia-smi' | colab exec -s <会话名>`。常见登录和残留会话问题见 [排障](references/troubleshooting.md)。

## 消耗计算单元前先问

先报卡型、预计分钟数、剩余计算单元和消耗估算，再取得同意。A100/H100 或计划超过一小时的作业要单独说明原因和停止条件。不能估算就让用户核对 `colab usage`，不要套用 Gemini API 的赠金；见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/pricing.md](../capability-route/references/pricing.md)。

## 取回、核对和存储

保存日志和下载文件到项目目录。检查退出结果、关键日志、文件大小和必要的哈希；冒烟脚本应打印 `COLAB_SMOKE_OK`，有 GPU 参数时核对实际卡型。远端不是长期存储，停机前取回要保留的内容。凭据、缓存与产物见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/storage.md](../capability-route/references/storage.md)。
