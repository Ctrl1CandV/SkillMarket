# 交给 Gemini 的安装与测试提示词（2026-12-06）

用途：让 Gemini（Antigravity）在本机按 capability-kit 0.2.0 的说明安装并实测 Colab 通道和 Gemini key 引导。下面分隔线之间的内容整段复制给它。

---

你在一台 Windows 11 电脑上工作，帮我实测一个技能插件的 Colab 部分。按顺序做，每一步都记录实际命令和结果。遇到要我本人操作的步骤就停下来告诉我，等我说好了再继续。

## 背景

- 仓库：`D:\Program Project\SkillMarket`，分支 `dev`。要测的是 `plugins\capability-kit-plugin\skills\` 下的两个技能：
  - `gpu-borrow`：借 Google Colab 的 GPU 跑任务。先完整读 `SKILL.md` 和 `references\` 下的 `recipes.md`、`plans-and-balance.md`、`troubleshooting.md`。
  - `capability-route`：读 `SKILL.md` 和 `references\gemini-setup.md` 的第 3 节。
- 下文 `<skill>` 指 `D:\Program Project\SkillMarket\plugins\capability-kit-plugin\skills\gpu-borrow`。原生 Windows 上，`colab` 一律写成：
  `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>\scripts\colab.ps1" <参数>`
- `uv` 和 `uvx` 装在 `%USERPROFILE%\.local\bin`。如果终端找不到，先在当前会话执行 `$env:Path = "$env:USERPROFILE\.local\bin;$env:Path"`，不要改系统 PATH。
- Python：`D:\ProgramData\anaconda3\python.exe`。
- 工作目录：`D:\Program Project\VideoCraftLab\evals\2026-12-06-colab\`（没有就新建）。下载的文件放在其中的 `colab-out\`，你写的测试脚本放在 `scripts\`。
- 报告写到 `D:\Program Project\SkillMarket\maintenance\capability-kit-plugin\evals\colab-test-2026-12-06\report.md`。

## 硬性规则

1. 不修改仓库里任何技能文件，不 `git commit`，不 `git push`。发现说明写错了，只写进报告。
2. Colab 登录、Gemini key 的创建和录入都由我本人完成。不要让我把授权码、token 或 key 发给你，也不要打印、复述或写进日志和报告。不要读取任何 `.env`、`.credentials.env`、`credentials.env` 或密钥文件的内容。
3. 计算单元预算：整轮最多 5 个计算单元。只用 CPU、T4 和 L4。A100、G4、H100、TPU 一律不申请。每次开机前后都运行 `colab usage` 记下余额。
4. 每个命名会话用完立刻 `stop`。整轮结束前必须运行 `colab sessions`，确认没有残留。中途出错也要先停机再排查。
5. 不开网页界面、不开公网隧道，不做任何 Colab 禁止的事（见 `SKILL.md` 的“不能做的事”）。
6. Gemini API 只允许不花钱的检查（盘点、`--dry-run`）。要真实调用前先问我，说清楚调用什么、大约多少钱。
7. 报告里不写个人用户名、邮箱和带用户名的完整路径。路径用 `%USERPROFILE%` 代替。

## 步骤

### 1. 读说明、跑盘点（不联网、不花钱）

```text
python -I "D:\Program Project\SkillMarket\plugins\capability-kit-plugin\skills\capability-route\scripts\inventory.py" --only colab,gemini
```

记下每一项的 OK、MISS、INFO。另外运行 `colab version`，以及 `colab --help`、`colab run --help`、`colab usage --help`，核对命令和参数与 `SKILL.md` 写的是否一致。

### 2. 登录（我来做）

如果盘点里 `token` 不是 OK，按 `SKILL.md` 的“首次登录”一节，把我要在**自己的终端**里执行的那条完整命令告诉我，然后停下来等我。我登录完说“好了”，你再重跑盘点，确认 `token` 显示 `scopes=6, refresh_token=True`。如果不是，按 `troubleshooting.md` 处理，把现象和处理过程写进报告。

### 3. 余额（不花钱）

运行 `colab usage`，记录输出的格式：有没有余额、消耗速率、正在运行的分配数。再运行 `colab sessions`。

### 4. CPU 冒烟（约 0.02 单元）

```text
colab run --timeout 240 "<skill>\scripts\colab_smoke.py"
```

应打印 `COLAB_SMOKE_OK`。另外核对两点：退出码是不是 0；用 `> colab-out\cpu.log` 重定向时，日志里只有脚本输出，没有 `[colab]` 提示。

### 5. T4 冒烟

```text
colab run --timeout 240 --gpu T4 "<skill>\scripts\colab_smoke.py" --gpu --expect T4
```

应打印 `COLAB_GPU_OK`，并显示 Tesla T4。然后写一个故意 `sys.exit(3)` 的小脚本，用 CPU 跑一次，确认本机拿到的退出码是 3。

### 6. 命名会话的多步流程（T4，控制在 15 分钟内）

按 `SKILL.md` 的“多步任务示例”，在会话 `ctest` 上依次验证：

1. `new -s ctest --gpu T4` 开机，开机后立刻 `colab usage`，记下实际消耗速率。
2. `install -s ctest` 装一个小包，例如 `rich`。
3. 内核状态会保留：第一次 `exec` 定义变量 `x = 42`，第二次 `exec` 打印 `x`，应输出 42。
4. shell 命令用 `!` 写法：`echo '!nvidia-smi' | colab exec -s ctest`，注意 PowerShell 的引号写法。再试一段以 `%%bash` 开头的多行脚本。
5. `--env`：`exec --env DEMO=hello`，在远端用 Python 读出 `os.environ["DEMO"]`。
6. 用 `upload` 上传一个小文件；远端生成 `/content/out/result.txt`；再用 `download` 下载，核对内容。
7. `status -s ctest`；`log -s ctest -o colab-out\ctest.ipynb` 导出会话记录。
8. `url -s ctest` 只打印链接，不要加 `--open`。
9. `stop -s ctest`，然后 `colab sessions`。

每一步都记录成功或失败，以及与说明不一致的地方。

### 7. 可选：`ssh -- CMD`

本机有 `ssh` 客户端和 `%USERPROFILE%\.ssh\id_ed25519.pub` 或 `id_ecdsa.pub` 时，开一个 CPU 会话，试 `colab ssh -s <名字> -- "nvidia-smi || echo no-gpu"` 和 `colab ssh -s <名字> -- ls /content`。没有就跳过，在报告里写明原因。不要为此生成新密钥，不要运行不带 `-- CMD` 的 `ssh`。

### 8. 一个实际做法：Blender Cycles 渲一帧（L4，申请不到就用 T4）

按 `recipes.md` 第一节：

1. 开会话：先试 `--gpu L4`。如果返回 400，记录下来，改用 T4。
2. 在远端下载 Blender 官方 Linux 版（`linux-x64.tar.xz`，选一个当前的稳定版）并解压。缺系统库就 `apt-get install -y` 补装，记下补了哪些。
3. 不用上传 `.blend`。写一个 `--python` 脚本：建一个简单场景（几何体、一盏灯、一个相机），设 `cycles.device = 'GPU'` 和 OptiX，1280×720、128 采样，渲一帧到 `/content/out/frame.png`。日志里要能看到使用的 GPU 设备名。
4. 下载 `frame.png`，记录渲染耗时，然后停机。

这一步的目的是验证这套做法能走通，画面质量不重要。

### 9. Gemini key 引导：只检查说明，不花钱

1. 按 `gemini-setup.md` 第 3 节，逐条打开里面的官方链接（权益页、AI Studio 项目页、API Keys 页、结算页），核对页面上的按钮名和流程与说明是否一致。我已登录的页面只看，不点任何会改设置、领取或付款的按钮。
2. 如果我已经配好 key，运行 `inventory.py --only gemini`，再用 `gemini-api` 做一次带 `--dry-run -o json` 的预览，不要把预览内容贴进报告。没配好就跳过，在报告里写明。

## 报告格式

`report.md` 包含以下五部分：

1. **一张总表**：步骤、结果（通过/失败/跳过）、耗时、消耗的计算单元。
2. **余额变化**：开始余额、结束余额、各卡的实际消耗速率。
3. **说明与实际不一致的地方**：逐条写明文件名和小节、说明怎么写的、实际是什么、建议怎么改。
4. **遇到的错误和处理过程**。
5. **结尾确认**：最后一次 `colab sessions` 的输出，证明没有残留会话。

---
