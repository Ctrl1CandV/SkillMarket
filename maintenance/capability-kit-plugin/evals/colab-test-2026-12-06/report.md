# `capability-kit-plugin` Colab 与 Gemini 引导实测报告

- **测试日期**：2026-12-06
- **测试环境**：Windows 11（原生 PowerShell）、`uv`/`uvx` 位于 `%USERPROFILE%\.local\bin`、Python `D:\ProgramData\anaconda3\python.exe`、`google-colab-cli 0.8.0`（通过 `colab.ps1` 包装运行）、`gemini-api 0.5.1`
- **被测仓库与分支**：`D:\Program Project\SkillMarket`（分支 `dev`，全程未修改任何技能文件，未 `git commit` / `git push`）
- **工作目录**：`D:\Program Project\VideoCraftLab\evals\2026-12-06-colab\`（脚本在 `scripts\`，下载产物在 `colab-out\`）
- **预算控制**：整轮预算上限 5.00 计算单元，仅使用 CPU / T4 / L4，实际总消耗 **0.09 计算单元**（占预算 1.8%）。

---

## 一、总表

| 步骤 | 内容 | 结果 | 耗时 | 消耗计算单元 | 备注 |
|---|---|---|---|---|---|
| 1 | 读说明、跑本地盘点与 CLI 帮助核对 | 通过 | ~18s | 0.00 | `gemini` cli OK / credential MISS；`colab` uv/uvx OK / token MISS；CLI 版本 `0.8.0`（提示 `0.8.1` 可更新） |
| 2 | Colab 首次登录（用户本人终端完成）并重跑盘点 | 通过 | 人工操作 | 0.00 | 重跑盘点确认 `[OK] token — scopes=6, refresh_token=True` |
| 3 | 查询余额（`colab usage`）与会话（`colab sessions`） | 通过 | ~6s | 0.00 | 起始余额 `279.12`，速率 `0.00/hr`，活跃分配 `0` |
| 4 | CPU 冒烟（`colab_smoke.py`）与 stdout 重定向核对 | 部分异常（见第三节） | 9.63s | ~0.00（合并结算） | 打印 `COLAB_SMOKE_OK`，退出码 `0`；但 `> colab-out\cpu.log` 混入了 3 行 `[colab]` 版本更新提示 |
| 5 | T4 冒烟 + CPU `sys.exit(3)` 退出码透传 | 首次失败 / 加 `--` 后通过 | 1.16s + 9.38s + 10.48s | ~0.00（合并结算） | 原命令缺 `--` 报 exit 2；加 `--` 后输出 `COLAB_GPU_OK devices=Tesla T4, 15360 MiB`（exit 0）；`exit3.py` 本机退出码确认为 `3` |
| 6 | T4 命名会话 `ctest` 完整多步流程（9 小步） | 通过 | 53.54s | ~0.02（与步骤 4/5/中断实例合计 0.05） | `new`/`usage`/`install`/`exec`（状态保留、`!`、`%%bash`、`--env`）/`upload`/`download`/`status`/`log`/`url`/`stop` 全部通过 |
| 7 | 可选：`ssh -- CMD` | 跳过 | — | 0.00 | 本机有 `C:\WINDOWS\System32\OpenSSH\ssh.exe` 和 `%USERPROFILE%\.ssh\id_rsa.pub`，无 `id_ed25519.pub` 或 `id_ecdsa.pub`，按规则不生成新密钥跳过 |
| 8 | Blender Cycles 渲染一帧（L4，1280×720，128 采样，OptiX） | 通过（中途修正一次脚本失误） | 104.42s（纯渲染 6.64s） | 0.04（最终结算） | L4 一次申请成功（`NVIDIA L4, 23034 MiB`），下载 Blender 4.5.17 LTS，`ldd` 无缺库，OptiX 渲染并下载 `frame.png`（945,082 B） |
| 9 | Gemini key 引导核对（9.1 网页只读核对 + 9.2 本地盘点与 `--dry-run`） | 通过（9.1 权益页受未加入计划限制） | ~2min | 0.00 | 9.2 盘点 `--env-file` 为 `OK`，`gemini_env.py --dry-run -o json` 退出码 `0` 且 JSON 合法；9.1 核对全部 5 个官方 URL 并记录差异 |

> 说明：Colab 计算单元扣减存在数分钟延迟。步骤 4、5、6 与步骤 8 首次脚本误触发的短时 T4 实例在 10:34 一并结算为 `-0.05`（`279.12 → 279.07`）；步骤 8 正式 L4 渲染在 10:45 结算为 `-0.04`（`279.07 → 279.03`），全程共消耗 `0.09` 计算单元。

---

## 二、余额变化与各卡实际消耗速率

### 1. 余额变化时间线

| 时间点 | 阶段 | 余额（compute units） | 当前消耗速率 | Active assignments |
|---|---|---|---|---|
| 10:24 | 步骤 3（开始基线） | **279.12** | 0.00/hr | 0 |
| 10:24 | 步骤 4 CPU 冒烟后 | 279.12 | 0.00/hr | 0 |
| 10:25 | 步骤 5 T4 冒烟 + `exit3.py` 后 | 279.12 | 0.00/hr | 0 |
| 10:26 | 步骤 6 `ctest`（T4）开机即查 | 279.12 | **1.32/hr** | 1 |
| 10:27 | 步骤 6 `ctest` 停机后 | 279.12 | 0.00/hr | 0 |
| 10:28 | 步骤 8 首次脚本误并行（L4 + T4） | 279.12 | **4.05/hr** | 2 |
| 10:29 | 停掉 L4 后残留 `[?]` T4 | 279.12 | **1.32/hr** | 1 |
| 10:34 | 用户网页释放残留 T4 后（前期结算到账） | **279.07** | 0.00/hr | 0 |
| 10:34 | 步骤 8 正式 `btest`（L4）开机即查 | 279.07 | **2.73/hr** | 1 |
| 10:36 | 步骤 8 `btest` 停机后即查 | 279.07 | 0.00/hr | 0 |
| 10:45 | 最终收尾确认（L4 结算到账） | **279.03** | 0.00/hr | 0 |

- **开始余额**：`279.12 compute units`
- **结束余额**：`279.03 compute units`
- **本轮总消耗**：`0.09 compute units`

### 2. 各卡实际消耗速率对比

| 卡型 | `SKILL.md` 参考速率 | 本次实测速率（`colab usage`） | 偏差 |
|---|---|---|---|
| CPU（`colab run` 一次性作业） | 约 0.1 以下 | 未开常驻会话单独采样（两次 10s 作业扣减 < 0.01） | 符合 |
| **T4**（15360 MiB） | 约 1.2–1.8/hr | **1.32/hr** | 在参考区间内 |
| **L4**（23034 MiB） | 约 2/hr | **2.73/hr** | 高于参考值约 **+36.5%** |

---

## 三、说明与实际不一致的地方

### 1. `gpu-borrow/SKILL.md` —「运行和收尾」第 2 条（日志重定向 stdout 污染）
- **说明怎么写的**：`脚本输出走 stdout，CLI 自己的提示走 stderr，所以 > colab-out/run.log 只记脚本输出。`
- **实际是什么**：`colab.ps1` 固定调用 `google-colab-cli==0.8.0`，而上游已发布 `0.8.1`。`colab run` 等命令的常规提示（`Creating session` / `Session READY` / `Stopping session`）确实走 stderr，但**版本更新检查提示（3 行 `[colab] A new version of Colab CLI is available: 0.8.1 ...`）走 stdout**，导致步骤 4 的 `> colab-out\cpu.log` 中混入了这 3 行 `[colab]` 提示。
- **建议怎么改**：在 `SKILL.md` 注明若 CLI 固定版本落后于上游，版本检查提示可能进入 stdout，可通过在 `%USERPROFILE%\.config\colab-cli\settings.json` 中设置 `"enable_update_check": false` 静默；或在 `colab.ps1` 说明升级 `COLAB_CLI_VERSION` 的方法。

### 2. `gpu-borrow/SKILL.md` —「运行和收尾」T4 冒烟示例 & `gpu-borrow/scripts/colab_smoke.py` 头部注释（选项冲突缺 `--`）
- **说明怎么写的**：
  ```text
  colab run --timeout 240 --gpu T4 "<skill>/scripts/colab_smoke.py" --gpu --expect T4
  ```
- **实际是什么**：按说明直接执行在 `colab 0.8.0` 上报错失败（退出码 `2`）：
  `Invalid value for --gpu: unsupported value '--expect'. Supported: T4, L4, G4, H100, A100.`
  原因是 `colab run` 自身定义了 `--gpu <str>` 选项且允许穿插解析，脚本路径后的 `--gpu` 被 CLI 拦截并把 `--expect` 当作 `--gpu` 参数值。必须在脚本路径前加 `--` 终止 CLI 选项解析：
  ```text
  colab run --timeout 240 --gpu T4 -- "<skill>/scripts/colab_smoke.py" --gpu --expect T4
  ```
  加 `--` 后实测退出码 `0`，正常输出 `COLAB_GPU_OK devices=Tesla T4, 15360 MiB`。
- **建议怎么改**：把 `SKILL.md` 和 `colab_smoke.py` docstring 中的示例都加上 `--` 分隔符；或同时把 `colab_smoke.py` 的 `--gpu` 改名（如 `--require-gpu`）以避免和 `colab run --gpu` 撞名，并在 `SKILL.md` 提醒“向远端脚本传递与 `colab run` 同名的选项时需在脚本前加 `--`”。

### 3. `gpu-borrow/SKILL.md` —「运行和收尾」末条 & `gpu-borrow/references/troubleshooting.md` 末条（不存在 `auth` 子命令）
- **说明怎么写的**：`SKILL.md` 写“`repl`、`auth`、`drivemount`、不带 `-- CMD` 的 `ssh` 需要真人终端”；`troubleshooting.md` 写“原生 Windows 的 `ssh`、`repl`、`drivemount`、`auth`、`edit` 未做端到端验收”。
- **实际是什么**：`colab --help`（0.8.0）列出的 25 个子命令中**没有 `auth` 子命令**，仅存在全局选项 `--auth <oauth2|adc>`。
- **建议怎么改**：将 `auth` 从需要交互终端的子命令清单中移除，如需提及认证模式请明确写成全局选项 `--auth`。

### 4. `gpu-borrow/SKILL.md` —「选卡」与「余额与额度」& `references/plans-and-balance.md`（L4 速率偏低、余额更新延迟）
- **说明怎么写的**：L4 消耗速率写“约 2”；未提及 `colab usage` 停机后余额更新延迟。
- **实际是什么**：本次实测 L4 为 **`2.73/hr`**（显著高于“约 2”）；且停机后立即跑 `colab usage`，`Usage rate` 会立刻归 `0.00/hr`，但 `Current balance` 往往延迟数分钟才更新扣减。
- **建议怎么改**：将 L4 参考速率改为“约 2.5–3（2026-12-06 实测 2.73）”；在查余额说明中补充“停机后余额刷新存在数分钟延迟，精确估算请以开机即查的 `Usage rate × 时长` 为准”。

### 5. `gpu-borrow/SKILL.md` —「用之前：安装 uv 与首次登录」（Windows `uvx` PATH 提醒）
- **说明怎么写的**：直接给出 `powershell ... colab.ps1 usage`，未提及新装 `uv` 后当前终端可能不在默认 PATH。
- **实际是什么**：本机 `uv`/`uvx` 安装在 `%USERPROFILE%\.local\bin`，未写入默认系统 PATH，若不先执行 `$env:Path = "$env:USERPROFILE\.local\bin;$env:Path"`，直接调用会报 `uvx not found`。
- **建议怎么改**：在首次登录步骤补充一行提示：Windows 下若提示找不到 `uvx`，先新开终端或临时把 `%USERPROFILE%\.local\bin` 加进当前会话 `PATH`。

### 6. `gpu-borrow/SKILL.md` —「运行和收尾」`!` / `%%bash` 管道写法（Windows Shell 引号差异）
- **说明怎么写的**：只写了 `echo '!nvidia-smi' | colab exec -s <名字>`，未注明 Shell 差异。
- **实际是什么**：在 PowerShell 下 `echo '!nvidia-smi' | ...` 与 here-string 多行 `%%bash` 均可正常工作；但在 `cmd.exe` 下 `echo '!nvidia-smi'` 会保留单引号导致 IPython 报错。
- **建议怎么改**：标注该管道示例适用于 PowerShell / bash，复杂多行命令在 Windows 上建议优先写本地脚本用 `exec -f` 或 PowerShell here-string。

### 7. `gpu-borrow/SKILL.md` —「已核对的范围」& `gpu-borrow/references/recipes.md` 第一节（已实测范围与 Blender 依赖/设备筛选）
- **说明怎么写的**：`SKILL.md` 称多步会话、L4 及 `recipes.md` 均未实跑；`recipes.md` 第一节列出了 6 个需补装的 X11/GL 库，并写把 GPU 设备 `use = True`。
- **实际是什么**：
  1. 原生 Windows 下的命名会话完整多步流程、L4 分配以及 Blender 4.5.17 LTS OptiX 渲染均已实跑通过（仅 `ssh -- CMD` 因本机无 ed25519/ecdsa 公钥未测）。
  2. 当前 Colab 默认 Linux 镜像运行 Blender 4.5.17 LTS，`ldd /content/blender/blender` 无任何缺失库，无需 `apt-get` 即可直接渲染。
  3. 在 Blender 4.5 中，遍历 `prefs.devices` 并将所有非 CPU 设备设为 `use = True` 会同时勾选 `NVIDIA L4 (CUDA)` 与 `NVIDIA L4 (OPTIX)` 两条记录（本次渲染仍正常构建 OptiX 加速结构并 6.64s 完成，但更严谨的做法应只勾选 `dev.type == 'OPTIX'`）。
- **建议怎么改**：更新「已核对的范围」；在 `recipes.md` 第一节补充“2026-12-06 实测 Colab 默认镜像运行 Blender 4.5 LTS 无需额外补库，但仍建议先 `ldd` 检查”，并在 `--python` 示例中明确筛选 `dev.type == 'OPTIX'`。

### 8. `capability-route/references/gemini-setup.md` — 第 3 节（网页路径重定向与中文界面文案差异）
- **3.1 权益页**（`https://me.developers.google.com/benefits`）
  - **说明怎么写的**：`没有开发者资料的先按提示建一个；加入之前的月份不补发。... 在 Google Cloud 赠金卡片上选一个 Cloud 结算账号，勾选 Always use this billing account`。
  - **实际是什么**：已登录但尚未加入 Google 开发者计划的账号打开该页后，显示标题「构建未来」与按钮 **`加入计划`**（`了解详情` 指向 `https://developers.google.com/program`），未加入前看不到赠金卡片和结算勾选框（因按规则不点击改状态/加入按钮，加入后的卡片文案本次未直接观测）。
  - **建议怎么改**：将“建开发者资料”改为更贴合页面的表述“点 **加入计划（Join the program）** 加入 Google 开发者计划”，避免用户误以为只是填个人资料。
- **3.2 AI Studio 项目页**（`https://aistudio.google.com/projects`）
  - **说明怎么写的**：`在要用的项目那一行点 Set up billing，关联上一步的结算账号。`
  - **实际是什么**：页面不跳转，表格列为 `项目 | 密钥数量 | 创建日期 | 每月支出 | 结算层级 | 状态`；顶部还有 **`创建新项目`** 与 **`导入项目`**，页脚提示“此处仅显示已导入的项目，可从 Google Cloud 导入项目”。在中文界面下，已有免费层级项目行的 `结算层级` 列显示按钮 **`付款金额为必填项`**（下方标注 `免费层级`），`状态` 列显示 **`需要采取行动`**。
  - **建议怎么改**：补充中文界面对应位置与按钮（`结算层级` 列下的设置结算 / `付款金额为必填项`），并补充提示“列表里看不到已有 Google Cloud 项目时，先点右上角 **导入项目**”。
- **3.3 API Keys 页**（`https://aistudio.google.com/apikey`）
  - **说明怎么写的**：链接写 `https://aistudio.google.com/apikey`，按钮写 **Create API key**，并提示 2026-05-28 起新建的都是绑定服务账号的授权 key。
  - **实际是什么**：`/apikey` 会自动重定向至 **`https://aistudio.google.com/api-keys`**；中文按钮为 **`创建 API 密钥`**（与 `Create API key` 一致）；列表主页面未直接显示授权 key / 服务账号提示（按只读规则未点击创建按钮，未进入弹窗核对）。
  - **建议怎么改**：将链接更新为规范地址 `https://aistudio.google.com/api-keys`（可保留原路径能跳转的说明），并附中文按钮名 `创建 API 密钥`。
- **3.2 结算页与用量页**（`https://aistudio.google.com/billing`、`https://aistudio.google.com/usage`）
  - **实际是什么**：`/billing` 自动附带 `?billing=<已脱敏>`，页面标题 `Gemini API 结算`，可见 `结算账号` 选择器、`符合条件的 GCP 赠金` 指标、层级切换及明确注明涵盖`预付款和后付费`的支出图；`/usage` 自动附带 `?timeRange=last-28-days&project=<已脱敏>`，确可按 `所有 API 密钥` 筛选单个 key 用量及按模型查看 token/请求数；速率限制与支出分别位于独立的 `/rate-limit` 与 `/spend` 页面。整体与说明一致，但文档可顺带注明在中文界面下对应「Gemini API 结算 / 符合条件的 GCP 赠金 / Gemini API 用量」。

---

## 四、遇到的错误和处理过程

1. **步骤 5 首次运行 T4 冒烟报退出码 `2`（`Invalid value for --gpu: unsupported value '--expect'`）**
   - **原因**：原命令 `colab run --timeout 240 --gpu T4 "<skill>\scripts\colab_smoke.py" --gpu --expect T4` 未加 `--`，脚本参数 `--gpu` 被 `colab run` 截获。
   - **处理**：在脚本路径前加入 `--` 后重跑（`... --gpu T4 -- "<skill>\scripts\colab_smoke.py" --gpu --expect T4`），退出码 `0`，输出 `COLAB_SMOKE_OK` 与 `COLAB_GPU_OK devices=Tesla T4, 15360 MiB`。

2. **步骤 8 首次自动化脚本误触发并发 T4，中止后留下 `[?]` 后端残留**
   - **原因**：测试脚本中自写的 PowerShell 包装函数误将命令 stdout 与 `$LASTEXITCODE` 一起返回为数组，导致 `$ec -ne 0` 恒为真，在 L4（`btest`）已分配成功后又发起了一次 T4 分配；随后强行中止该脚本，致使 T4 已在后端创建但未写入本机 `sessions.json`，在 `colab sessions` 中表现为 `[?] gpu-t4-s-... | Hardware: T4`。
   - **处理**：立即执行 `colab stop -s btest` 停掉 L4；尝试 `colab stop -s <endpoint>` 验证确实报 `Session not found`（与 `troubleshooting.md` 第 10 条一致）；随即暂停测试，请用户在 Colab 网页「代码执行程序 → 管理会话」手动终止该 T4 实例；重跑 `colab sessions` 确认 `No active sessions found on server.`、`Active assignments: 0` 后，改用直接调用 `colab.ps1` 并检查 `$LASTEXITCODE` 的干净脚本重新跑通步骤 8（L4 一次成功并自动停机）。

3. **步骤 9.1 内置浏览器未登录 Google 及 `/billing` 嵌帧受限**
   - **现象**：首次访问 AI Studio 跳转 `accounts.google.com`（受保护登录域不允许代理操作）；用户登录内置浏览器后完成全部 5 页只读核对，仅 `/billing` 中部的 Cloud Billing SDUI 嵌套 iframe 因 `X-Frame-Options: sameorigin` 在内置 webview 中未渲染出来（其余标题、赠金指标、结算账号及预付/后付支出图均正常可见）。
   - **处理**：由用户本人点击内置浏览器右上角完成登录后继续只读核对，全程未点击任何会改设置、加入计划、领取赠金、建 key 或付款的按钮。

---

## 五、实测关键命令与输出摘录（脱敏）

- **步骤 1（盘点）**：
  - 命令：`D:\ProgramData\anaconda3\python.exe -I "D:\Program Project\SkillMarket\plugins\capability-kit-plugin\skills\capability-route\scripts\inventory.py" --only colab,gemini`
  - 结果：`gemini`: `[OK] cli — 0.5.1`, `[MISS] credential`, `[INFO] environment`, `[INFO] env_file`；`colab`: `[OK] uv`, `[OK] uvx`, `[MISS] token`。
- **步骤 2（登录后重跑盘点）**：
  - 结果：`[OK] token — scopes=6, refresh_token=True；未验证有效期或计算单元。`
- **步骤 4（CPU 冒烟与日志重定向）**：
  - 命令：`powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>\scripts\colab.ps1" run --timeout 240 "<skill>\scripts\colab_smoke.py" > "D:\Program Project\VideoCraftLab\evals\2026-12-06-colab\colab-out\cpu.log"`
  - 结果：退出码 `0`，耗时 `9.63s`；`cpu.log` 含 3 行 `[colab]` 更新提示 + `COLAB_SMOKE_OK os=Linux python=3.13.18`。
- **步骤 5（T4 冒烟 + `sys.exit(3)`）**：
  - 命令 1（修正后）：`... colab.ps1 run --timeout 240 --gpu T4 -- "<skill>\scripts\colab_smoke.py" --gpu --expect T4` → 退出码 `0`，耗时 `9.38s`，输出 `COLAB_SMOKE_OK os=Linux python=3.13.16` / `COLAB_GPU_OK devices=Tesla T4, 15360 MiB`。
  - 命令 2：`... colab.ps1 run --timeout 240 "D:\Program Project\VideoCraftLab\evals\2026-12-06-colab\scripts\exit3.py"` → 本机退出码 `3`，耗时 `10.48s`，自动回收会话。
- **步骤 6（T4 命名会话 `ctest` 多步流程）**：
  - 依次执行 `new -s ctest --gpu T4` → `usage`（`1.32/hr`）→ `install -s ctest rich`（via `uv`）→ `exec`（`x = 42` / `print(x)` → `KERNEL_X= 42`）→ `echo '!nvidia-smi ...' | exec`（`Tesla T4, 15360 MiB`）→ 多行 `%%bash`（`BASH_TEST_OK / Linux / /content`）→ `exec --env DEMO=hello`（`DEMO_VAL= hello`）→ `upload` / 远端生成 `/content/out/result.txt` / `download`（内容一致）→ `status` → `log -o colab-out\ctest.ipynb`（4,653 B，`nbformat=4`，13 cells）→ `url -s ctest`（未加 `--open`，仅打印 URL）→ `stop -s ctest` → `sessions`（无残留），总耗时 `53.54s`。
- **步骤 8（L4 Blender Cycles 渲染）**：
  - `new -s btest --gpu L4` → `usage`（`2.73/hr`）→ 下载 `blender-4.5.17-linux-x64.tar.xz`（361 MB）→ `ldd` 检查 `NO_MISSING_LIBS` → 执行 `blender -b --python-exit-code 1 --python /content/render_cycles.py`（日志确认 `NVIDIA L4` 与 `Building OptiX acceleration structure`，`1280x720`，`128` 采样，渲染耗时 `6.64s`）→ 下载 `colab-out\frame.png`（945,082 B，已看图确认画面正常）→ `stop -s btest`，总耗时 `104.42s`。
- **步骤 9.2（Gemini 免费本地检查）**：
  - 命令 1：`inventory.py --only gemini --env-file "D:\Program Project\SkillMarket\maintenance\capability-kit-plugin\.env"` → `[OK] cli — 0.5.1`、`[OK] env_file — 格式像 API key，未加载到当前进程。`
  - 命令 2：`gemini_env.py "<repo>\maintenance\capability-kit-plugin\.env" -- generate "hello" --dry-run -o json` → 退出码 `0`，输出为合法 JSON（顶层键 `dry_run, request`；按规则不贴预览内容）。

---

## 六、结尾确认（无残留会话）

最后一次于 **2026-12-06 10:45** 执行 `colab sessions` 与 `colab usage` 的实际输出如下：

```text
=== FINAL COLAB SESSIONS ===

[colab] A new version of Colab CLI is available: 0.8.1 (current: 0.8.0)
[colab] Run 'colab update' to update.
[colab] To silence this check, set "enable_update_check": false in ~/.config/colab-cli/settings.json

[colab] No active sessions found on server.
=== FINAL COLAB USAGE ===

[colab] A new version of Colab CLI is available: 0.8.1 (current: 0.8.0)
[colab] Run 'colab update' to update.
[colab] To silence this check, set "enable_update_check": false in ~/.config/colab-cli/settings.json

Current balance: 279.03 compute units
Usage rate: 0.00/hr
Active assignments: 0
```

确认无任何残留会话，仓库内未修改任何技能文件。
