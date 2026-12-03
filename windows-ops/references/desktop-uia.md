# 原生桌面 UIA 提速指南（`agent-desktop`）

只有非 Electron、且没有命令行/COM 接口的原生桌面软件或系统对话框，才走 `scripts/ad.mjs`（固定 `agent-desktop 1.3.1`，状态目录隔离在 `%LOCALAPPDATA%\agent-desktop\state`）。

首次使用先读随程序版本走的内置说明：`node ad.mjs skills get desktop`、`node ad.mjs skills get platform`，再跑 `node ad.mjs status` 核对权限。若未安装，`ad.mjs` 会给出带 SHA-256 校验的 PowerShell 安装命令（安装前先征得用户同意）。

## 1. 高速用法（减少往返、缩小树体积）

不要每次“全量 snapshot → 点一下 → 全量 snapshot”，优先用这四个特性：

```powershell
# 1. 按窗口 ID 操作（同一软件多开时按程序名会拒绝）
node ad.mjs list-windows --app explorer.exe

# 2. 大窗口先拿骨架，再 --root 局部钻取目标容器
node ad.mjs snapshot --window-id w-123 --skeleton
node ad.mjs snapshot --window-id w-123 --root '@s1abc:e5' -i --compact

# 3. 点击 + 内联等待并带回结果快照（两轮压成一轮）
node ad.mjs click '@s1abc:e12' --wait-for "button:确定"

# 4. 已知多步放进单次 batch（单进程顺序执行，且能把动作与 wait --event 绑在一起防漏事件）
$b = '[{"command":"click","args":{"ref_id":"@s1abc:e5"}},{"command":"wait","args":{"text":"完成","app":"notepad.exe","timeout":3000}}]'
# PowerShell 5.1、7.0–7.2 或启用了 Legacy 参数传递
if (!$PSNativeCommandArgumentPassing -or $PSNativeCommandArgumentPassing -eq 'Legacy') {
  node ad.mjs batch ($b -replace '"','\"') --stop-on-error
} else {
  node ad.mjs batch $b --stop-on-error
}
```

注意：`batch` 外层返回 `ok: true` 时仍要逐条检查每个 entry 的 `ok`；它不是事务，失败不会回滚前面步骤。

## 2. 严格状态机与重试边界

每次操作看 `data.disposition` / `error.disposition` 与 `error.code`：

- 只有 `not_delivered` 可以直接重试。遇到 `delivered_unverified`、`delivery_uncertain`、`unknown` 或 `post_action_verification`，先用 `snapshot` 核对实际状态。
- **`complete: false` 或 `truncated`**：说明读取不完整，不能据此断言元素不存在，增大预算或钻取确定节点。
- **`AMBIGUOUS_TARGET`**：文件列表/表格里每一行控件长得一样时，UIA 拒绝猜行；立刻改走命令行/COM，不要换坐标硬点。
- **浮层单独读**：动作返回 `data.surfaces`（弹出菜单、popover、警告框）时，先 `list-surfaces` 再 `snapshot --surface popover`（多个 popover 时必须带 `--window-id`）。
- `type`、双击、右键、拖动、还原最小化窗口和打开下拉弹窗需要 `--headed`。遇到 `POLICY_DENIED` 时不要自动切到前台；可以用 `set-value` 替代 `type`，或请用户接手。

## 3. Windows 实测避坑

- 直接在 PowerShell 调用时，用单引号包住 ref，如 `'@s1abc:e3'`。`batch` 的 JSON 引号按上例区分参数传递模式。
- PowerShell 文本管道可能添加换行。需要从文件逐字节传给 `--stdin` 时，用 `cmd.exe /d /s /c 'node ad.mjs set-value @s1abc:e3 --stdin < file.txt'`。命令整体的单引号由 PowerShell 处理，不要在 cmd 命令内部给 ref 加单引号。
- **UTF-8 输出**：PowerShell 解析 JSON 前设 `[Console]::OutputEncoding = [Text.Encoding]::UTF8`。
- **超长字段截断**：`get` 读取超过 2048 字符会报 `value_exceeds_read_limit`，不要重试；但 `clear`/`set-value`/`click` 仍可用。
- **权限隔离（UIPI）**：以管理员身份运行的窗口能读不能点，不要为此提权，直接告知用户。
- **截图必给路径**：`node ad.mjs screenshot --window-id w-123 D:\tmp\shot.png`（不给路径会把整张 base64 吐进 stdout）；不用切到前台即可截取，用完删除。
- **常见软件实测特征**：
  - 系统设置、资源管理器：读得全，含屏幕外选项；
  - VS Code 等 Electron 软件：UIA 部分控件无头点不动且冷启动慢 10–25 秒，优先改走 `cdp.mjs` 或自带 CLI；
  - WPS：UIA 只能读到窗口外框，文档内容走 `win.mjs wps`（COM），看渲染画面用 `screenshot --window-id`。
