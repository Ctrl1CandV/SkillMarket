# 浏览器与 Electron 双轨 CDP 指南

本技能同时支持两条互补的浏览器操控轨道，全部走 Chrome DevTools Protocol（CDP），默认后台执行不抢用户焦点。

## 选哪条轨

| 场景 | 选哪条 | 原因 |
| --- | --- | --- |
| 直接操作用户**已登录的本机 Chrome / Edge** 标签页 | **`scripts/cdp.mjs`** | 零外部依赖（Node 22+ 原生 WebSocket），自动读 `DevToolsActivePort`，Named Pipe 常驻 daemon 让“允许调试”弹窗每个标签只弹一次 |
| 临时起一个干净调试浏览器并快速抓取/操作 | **`scripts/cdp.mjs launch-browser`** | 自动使用独立 profile，不和用户正在开的 Chrome 冲突 |
| 需要多任务**并行隔离会话**、持久登录态（`--restore`）、复杂文件上传或 HAR 录包 | **`agent-browser`** | 成熟 CLI，支持 `--session` 隔离、`state save/load` 与 `<webview>` 完整管理 |
| 操控 **Electron 桌面软件**（VS Code、TRAE CN、Qoder CN、ZCode、DeepSeek Harness 等） | **两条皆可**（`cdp.mjs --port N` 或 `agent-browser connect N`） | Electron 基于 Chromium，带 `--remote-debugging-port` 启动后即暴露标准 CDP |

> **何时不用浏览器**：公开网页、文档、JSON API 先用 `curl.exe` 或 HTTP 请求直接读；只有需要交互、已登录态或 JS 渲染时才开浏览器。

---

## 轨道一：内置零依赖 `scripts/cdp.mjs`

### 1. 连接已登录的本机 Chrome / Edge（免重登）

第一次连接用户正在使用且已登录的浏览器前，先征得同意。同一任务内不重复确认这次连接。让用户在 Chrome 或 Edge 地址栏打开 `chrome://inspect/#remote-debugging` 并开启远程调试开关（一次性设置，浏览器会在 `%LOCALAPPDATA%\Google\Chrome\User Data\DevToolsActivePort` 写入端点）。之后直接执行：

```powershell
node "<技能目录>/scripts/cdp.mjs" list
```

只选择与任务有关的标签页。不读取或关闭其余标签页，不在回复中粘贴完整的 `list` 输出。

### 2. 或启动一个独立调试浏览器（不碰用户现有浏览器）

```powershell
# 启动独立 profile 的调试 Chrome（默认 9222 端口，可加 --headless 或 --browser edge）
node "<技能目录>/scripts/cdp.mjs" launch-browser --port 9222 --url "https://example.com"
node "<技能目录>/scripts/cdp.mjs" list --port 9222
```

### 3. 核心交互循环（观察 → 操作带快照 → 条件等待）

`<id>` 取自 `list` 输出的短前缀（如 `6BE827FA`）；若连接指定端口，命令都带上 `--port <N>`。

```powershell
# 后台新建标签页（不抢前台；需要切到前台才加 --activate）
node cdp.mjs open "https://example.com" --port 9222

# 读取紧凑无障碍树并分配 @eN 编号（默认只列交互元素；加 --all 含静态文本）
node cdp.mjs snap <id> --port 9222

# 点击并直接带回操作后快照（把两轮往返压成一轮）
node cdp.mjs click <id> @e5 --snap --port 9222

# 替换单个输入框的内容；--submit 默认按 Enter，可用 --submit-key 改键
node cdp.mjs fill <id> @e3 "检索关键词" --submit --snap --port 9222

# 长文本/含引号文本用 stdin 写入，彻底避开 PowerShell 引号剥离
Get-Content task.txt -Raw | node cdp.mjs fill <id> @e3 --stdin --submit --port 9222

# 条件等待：等文字出现、等加载文案消失、或等流式回答输出稳定 2 秒
node cdp.mjs wait <id> --text "提交成功" --timeout 15000 --port 9222
node cdp.mjs wait <id> --stable 2000 --after-change --timeout 60000 --port 9222

# 读取页面文本 / 执行 JS / 后台截图（不切前台，输出附 DPR 换算提示）
node cdp.mjs text <id> --port 9222
node cdp.mjs eval <id> "document.title" --port 9222
node cdp.mjs shot <id> "D:\tmp\page.png" --port 9222
```

`fill` 默认点击目标后按 Ctrl+A 与 Backspace，再插入内容。IDE 或富文本区域可能把 Ctrl+A 应用到整个文档。要保留原文，请用 `--append` 跳过清空；此时在光标处插入，不会自动移到末尾。独立调试实例用单独的 profile；只有确认可用默认登录态时才考虑 `--use-default-profile`，新版浏览器可能拒绝在默认 profile 开启调试。

`cookies <id>` 默认只显示名称、域、路径、过期时间和标志位。`--values` 会输出包含 HttpOnly 在内的 Cookie 值，属于敏感信息。

### 4. 清理 daemon、标签页与浏览器

```powershell
node cdp.mjs stop <id> --port 9222    # 保留标签，只停止本次目标的 daemon
node cdp.mjs close <id> --port 9222   # 只关闭自己新建的标签；该标签的 daemon 也会退出
node cdp.mjs close-browser --port 9222  # 只关闭 launch-browser 记录的实例
```

---

## 轨道二：`agent-browser`（隔离会话与高级能力）

已验证的 CLI 版本为 `agent-browser 0.39.4`。需安装时先征得同意，可用 `npm install -g agent-browser@0.39.4`，再用 `agent-browser install` 安装其浏览器。用 `agent-browser --version` 核对版本。每条命令传 `--session <name>`，避免串用默认会话：

```powershell
# 隔离会话浏览与操作
agent-browser --session winops-task open "https://example.com"
agent-browser --session winops-task snapshot -i -c
agent-browser --session winops-task click @e3
agent-browser --session winops-task wait --text "完成"
agent-browser --session winops-task close

# 连接 Electron 桌面软件（含 <webview> 子目标）
agent-browser --session electron-app connect 9223
agent-browser --session electron-app tab
agent-browser --session electron-app snapshot -i
```

### Windows 与常见避坑

- **PowerShell 里的 `@e3` 必须加引号**（`'@e3'`），裸 `@token` 会被 PowerShell 当成 splatting 语法。
- URL 含 `&` 时给整个 URL 加引号。若在 `cmd.exe` 中不加引号，需要写成 `^&`，否则会被当成命令分隔符。
- 单页应用有长连接或轮询时，`wait --load networkidle` 容易超时。可用 `agent-browser wait '#result'`、`wait --text '完成'` 或 `wait --fn '<条件>'`。`--selector` 和 `--stable` 是 `cdp.mjs wait` 的参数。
- **安全边界**：`--remote-debugging-port` 监听本机回环且无认证，任务结束后及时关闭调试实例；导出的 `auth.json`/HAR 含登录凭据，用完立即删除。
