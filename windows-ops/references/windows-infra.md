# Windows 基础设施与 COM 指南

优先用 `scripts/win.mjs`（内部通过 UTF-16LE `-EncodedCommand` 调用 PowerShell 并统一输出 UTF-8 JSON，规避 PowerShell 5.1 编码、BOM 和引号问题）。

## 1. `scripts/win.mjs` 常用命令

```powershell
# 窗口列举与控制（先拿 hwnd / pid，再精准操作）
node win.mjs windows
node win.mjs windows --app chrome
node win.mjs window focus --hwnd 123456
node win.mjs window minimize --title "记事本"
node win.mjs window move --hwnd 123456 --x 0 --y 0 --w 1280 --h 800
node win.mjs window close --hwnd 123456

# 多显示器物理分辨率与真实 DPI 缩放（走 PerMonitorV2 + GetDpiForMonitor，不会把 150% 误读成 100%）
node win.mjs displays

# 剪贴板读写（支持 UTF-8 stdin 写入长文本、中文和换行）
node win.mjs clipboard get
cmd.exe /d /s /c 'node win.mjs clipboard set --stdin < note.txt'

# 监听端口与进程（查 CDP 9222–9225 占用、查残留后台进程）
node win.mjs ports --port 9222
node win.mjs procs --name wps --top 10

# 安全删除进回收站（替代永久删除的 Remove-Item）
node win.mjs recycle "D:\tmp\旧版本"

# 打开系统设置页（display / sound / network / appsfeatures 等）
node win.mjs settings display

# WPS / Office COM 后台读表与导出 PDF（仅退出已确认由本次操作创建的实例）
node win.mjs wps read-sheet "D:\a\汇总.xlsx" --sheet 1 --max-rows 100
node win.mjs wps export-pdf "D:\a\报告.docx" --out "D:\a\报告.pdf"
```

## 2. WPS / Office COM 写入模板（需自定义公式或复杂编辑时）

如果 Microsoft Office 未激活，可能弹出激活向导。已安装 WPS 时可改用 WPS COM：`KET.Application`（表格）、`KWPS.Application`（文字）、`KWPP.Application`（演示）；Office 对应 `Excel.Application`、`Word.Application`、`PowerPoint.Application`。

WPS 表格写入与导出（已实测，打开/写入/保存约 1 秒）：

```powershell
$et = New-Object -ComObject KET.Application
$et.Visible = $false; $et.DisplayAlerts = $false
try {
  $wb = $et.Workbooks.Open('D:\a\账单.csv')       # 新建用 $et.Workbooks.Add()
  $ws = $wb.Worksheets.Item(1)
  $ws.Range('A1:B1').Value2 = @('项目', '金额')
  $ws.Cells.Item(3, 2).Formula = '=SUM(B2:B2)'
  $wb.SaveAs('D:\a\汇总.xlsx', 51)                # 51 = xlsx
  $wb.Close($false)
} finally {
  if ($et) { $et.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($et) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
```

- 用户正开着这份文档时，先问或另存副本再改。脚本超时只按可核对的进程身份补做清理；如果 COM 未提供可用窗口或启动时已卡住，不会按进程名猜测。
- 纯数据读写、不需要软件重算公式或排版导出时，若环境已有 Python `openpyxl` / `python-docx` / `python-pptx` 也可直接处理，但最终格式应由真软件打开或校验 ZIP/Magic bytes。

## 3. Windows PowerShell 高频踩坑

- **PowerShell 5.1 读无 BOM 的 UTF-8 `.ps1` 会乱码**：写 `.ps1` 文件必须带 UTF-8 BOM，或用 `pwsh`（PowerShell 7），或直接走 `win.mjs`。
- **PowerShell 5.1 的 `Invoke-WebRequest` 容易因 IE DOM 解析卡死**：下载或调 HTTP 接口一律用 `curl.exe` 或 Node `fetch`。
- `code` 可能被不同编辑器注册。调用前用 `preflight.mjs` 或 `Get-Command <名>` 核对全路径。
- **回收站优先**：常规文件删除走 `win.mjs recycle <path>`；`Remove-Item` 是永久删除，必须先获用户明确确认。
