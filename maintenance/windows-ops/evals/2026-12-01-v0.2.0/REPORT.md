# windows-ops 0.2.0 升级与真机实测报告（2026-12-01）

测试环境：Windows 10（`10.0.19045`）、Node `v24.19.0`、PowerShell `5.1.19041.6456` / `pwsh`、Google Chrome、WPS Office、`agent-browser 0.39.4`、`claude` / `codex` / `pi`。

## 一、新增与改造清单

| 文件 | 作用 |
| --- | --- |
| `windows-ops/SKILL.md` | 瘦身入口（0.2.0），5 级协议优先路由 + preflight + 安全红线 + 按需分册索引 |
| `windows-ops/scripts/preflight.mjs` | 一键环境预检（浏览器/CDP、引擎、Office/WPS COM、CLI/桌面 AI 路径、PATH 撞名告警） |
| `windows-ops/scripts/cdp.mjs` | 零依赖 Node 22+ 浏览器/Electron CDP CLI（Windows Named Pipe 常驻 daemon、`@eN` 快照、`click --snap`、`fill --stdin`、`wait --stable`、DPR 截图、`launch-browser`） |
| `windows-ops/scripts/ai-dispatch.mjs` | 跨 AI 任务分发器（`list`、`run claude|codex|pi` 默认只读模式、`open-app` 启动桌面 Electron AI + 任务单 + CDP 探测） |
| `windows-ops/scripts/win.mjs` | Windows 基础设施统一 UTF-8 JSON 包装（`windows`/`window`/`displays`/`clipboard`/`ports`/`procs`/`recycle`/`settings`/`wps`） |
| `windows-ops/scripts/ad.mjs` | 补齐 PowerShell 原生下载 + SHA-256 校验安装命令与 `--install-help` |
| `windows-ops/references/` | 拆分为 `browser-cdp.md`、`ai-dispatch.md`、`desktop-uia.md`、`windows-infra.md`（替代原 `routes.md`） |

## 二、真机实测结果

| 模块 | 测试项 | 实测结果 |
| --- | --- | --- |
| `preflight.mjs` | 全量环境探测 | 通过；正确识别 Chrome/Edge、`agent-browser 0.39.4`、7 个 Office/WPS COM ProgID、`claude`/`codex`/`pi`、6 个桌面 Electron AI（含 Antigravity 运行 PID），并报出 `code` 指向 `QoderCN` 的撞名告警；修复 Node 24 `DEP0190` 告警后零 warning。 |
| `cdp.mjs`（轨道一） | `launch-browser --headless --port 19222` → `list` → `snap` → `fill --stdin` → `click --snap` → `wait --stable` → `text` → `shot` → `stop --all` | 全流程通过；`@e1`/`@e2` 精确定位、中文输入与流式输出等待准确、后台截图生成 21.5 KB PNG 并返回 `dpr: 1`；清理后无残留 daemon/进程。 |
| `agent-browser`（轨道二） | `--session winops-verify open` → `snapshot -i -c` → `close` | 通过；准确返回中文按钮与输入框 refs 并干净关闭会话。 |
| `ai-dispatch.mjs`（CLI） | `claude`/`codex`/`pi` `--dry-run` + 实跑 `pi --model deepseek-flash --mode readonly` | 通过；2.65 秒返回正确 5 个 `.mjs` 文件名并落盘 `--out`，`exitCode: 0`、无 stderr。 |
| `ai-dispatch.mjs`（桌面 AI） | `open-app vscode --cwd <tmp> --prompt ... --cdp-port 19223 --isolated-profile` + `cdp.mjs list --port 19223` | 通过；成功写入 `.ai-dispatch/` 任务单、拉起隔离 VS Code（`cdpReady: true`），`cdp.mjs list --port 19223` 立刻发现 `workbench.html` 目标；测后清理测试进程与临时目录。 |
| `win.mjs` | `displays`、`ports`、`recycle`、`wps read-sheet` | 通过；准确报出双屏物理分辨率（3840×2160 与 1600×2560，均 150% DPI）、53/53 监听端口进程名全解析、文件安全进回收站、WPS COM 正确读出全部行且无残留 `et.exe` 进程。 |

## 三、实测中发现并已修复的问题

1. **Node 24 `DEP0190` 警告**：`spawnSync(..., { shell: true })` 带 args 数组触发弃用告警 → `preflight.mjs` 和 `ai-dispatch.mjs` 改用 `cmd.exe /d /c` 直接调用 `.cmd`，复测零告警。
2. **PowerShell 5.1 管道 UTF-8 BOM**：管道送入 Node stdin 会在开头带 `\uFEFF` → `cdp.mjs`、`win.mjs`、`ai-dispatch.mjs` 读取 stdin/prompt 文件时自动剥离前导 BOM。
3. **`win.mjs ports` 进程名为 `null`**：`Get-NetTCPConnection.OwningProcess` 是 `UInt32`，与 `Get-Process.Id`（`Int32`）做 hashtable key 不匹配 → 强转 `[int]` 后 53/53 全部解析。
4. **`win.mjs wps read-sheet` 窄列日期显示 `#########`**：CSV 打开时默认列宽不够导致 `.Text` 返回井号 → 读前自动 `Columns.AutoFit()` 并在仍为 `^#+$` 时回退 `.Value2`，同时释放 `$used`/`$ws` COM 对象，复测第 4 行准确输出 `2026/10/15 | 燃气费 | 96.5`。

## 四、本轮未测项（如实记录）

- 本机当前未开启 `chrome://inspect/#remote-debugging`（无 `DevToolsActivePort` 文件），`cdp.mjs` 对**用户日常已登录 Chrome 窗口**的直接挂载需用户在浏览器开启该开关后现场验一次。
- `claude` 与 `codex` CLI 本轮仅做了 `--dry-run` 参数校验，未消耗真实额度执行调用（真实执行路径已由 `pi` 跑通）。
- 本机未安装 `agent-desktop 1.3.1`，`ad.mjs` 的 UIA 路径未在本次 0.2.0 重测（延续 2026-11-18 实测结论，已补 PowerShell 安装引导）。
- 当前受限非交互命令行会话下 `EnumWindows` / `Get-Process.MainWindowTitle` 看不到其他会话顶层窗口标题，因此 `win.mjs windows` / `window` 需在用户交互桌面终端下做一次可见窗口操作复核。
