# 任务 02：windows-ops 收窄定位并修缺陷

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：`windows-ops/`、`maintenance/windows-ops/`
- 临时目录：`C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/winops`
- 报告：`maintenance/windows-ops/evals/fix-2026-12-03.md`
- 目标版本：0.2.1

## 定位

这个技能的用处是：让 Agent 在 Windows 上**不靠截图识别**就能操作浏览器和桌面软件，动作只限点击和简单输入，再加上窗口、剪贴板、文档这些基础设施和给其他 AI 客户端派任务。它已经在实际使用中做成过这些事：浏览器点击与输入、WPS 和 Excel 文档操作、从一个 AI 桌面端给另一个 AI 桌面端选会话、选模型并分发任务。所以这轮不做新功能，也不需要再证明可行性，只做两件事：把说明收窄讲清楚，把已确认的缺陷修掉。

行号来自审计，可能有一两行偏差，以实际代码为准。

## A. 脚本缺陷

1. **cmd 引号**（`scripts/ai-dispatch.mjs` 约 221 行；`scripts/preflight.mjs` 约 129 行是同样写法）。现状：可执行文件路径带空格，同时任一参数带空格，就报“不是内部或外部命令”；参数含 `&` 会被 cmd 当成命令分隔符执行。约 195 行把 cwd 当参数传，项目目录带空格时必然失败。
   - 改法：写一个统一的启动辅助函数。目标是 `.exe` 时直接 `spawn`，不经过 shell。目标是 `.cmd`/`.bat` 时用 `cmd.exe /d /s /c` 加 `windowsVerbatimArguments: true`，自己做两层转义（参数按 Windows 命令行规则加引号，再对 `& | < > ^ % ( ) !` 等 cmd 元字符做 `^` 转义）。两个脚本都改用它。
   - 验收：在临时目录建一个带空格的文件夹，放一个假的 `fake tool.cmd`（把收到的每个参数逐行打印出来），用辅助函数传入这些参数并核对逐字一致：带空格的路径、含 `&` 的字符串、含双引号的字符串、含 `%PATH%` 的字符串、中文。任何一个参数都不能触发额外命令。
2. **剪贴板长文本**（`scripts/win.mjs` 约 226–228 行）。现状：内容放在命令行里，约 9,000 个字符以上报 `ENAMETOOLONG`，而 `references/windows-infra.md` 约 19 行写“支持长文本”。
   - 改法：内容经 stdin 或临时文件传给 PowerShell。
   - 验收：先读出并保存当前剪贴板内容；写入 30,000 字符（含中文和换行）再读回逐字一致；最后把原内容写回剪贴板。
3. **写死的个人路径**（`scripts/ai-dispatch.mjs` 约 74、92、93、101 行；`scripts/preflight.mjs` 约 230、233 行）。删掉 `D:\Program Files\...` 这类只在某台机器上成立的路径。应用位置改为按顺序发现：环境变量覆盖（例如 `WINOPS_APP_<ID>`）→ 注册表 App Paths 与卸载信息 → 开始菜单快捷方式 → `%LOCALAPPDATA%\Programs`、`%ProgramFiles%`、`%ProgramFiles(x86)%` 下的常见位置 → `where`。找不到时返回清楚的“未安装或未找到，可用环境变量指定”。文档里 `references/ai-dispatch.md` 约 13–14 行、`references/windows-infra.md` 约 40、67 行的“本机已装……”改成中性说法。
   - 验收：`preflight.mjs` 在本机仍能找到 Chrome、Edge 和已装的 AI 命令行；VS Code 装在 `D:\Program Files\Microsoft VS Code\` 时也能被发现（靠注册表或快捷方式，而不是把这个路径写进代码）。
4. `scripts/ai-dispatch.mjs` 约 296–312 行：`open-app --dry-run` 仍会写任务单、建 profile 目录。dry-run 不落盘，只打印将要做什么。
5. `scripts/ai-dispatch.mjs` 约 176 行超时单位是秒，约 338 行是毫秒：统一成一种并在帮助里写明。帮助文本（约 382 行）补上 `--timeout`、`--dry-run` 以及已支持但没列出的应用。
6. **端口先查占用**（`scripts/ai-dispatch.mjs` 约 341 行、`scripts/cdp.mjs` 约 714 行）：启动带调试端口的浏览器或应用前，先确认端口空闲；已被占用时报错并说明是谁占的，不要把别的程序当成启动成功。
7. `scripts/cdp.mjs` 约 551–553 行：`cookies` 现在把全部 cookie 的值（含 HttpOnly）打到 stdout，会直接进模型上下文。默认只输出名称、域、路径、过期时间和标志位；加 `--values` 才输出值，并在帮助里注明这是敏感信息。
8. `scripts/cdp.mjs` 约 440–443 行：`fill` 默认先全选再删除，在 IDE 这类整篇可编辑的区域会清空全部内容。保持默认行为，但在帮助和 `references/browser-cdp.md` 里写明，并说明什么时候用 `--append`。帮助（约 744–758 行）补上 `--append`、`--submit-key`、`--after-change`、`--use-default-profile`。
9. `scripts/cdp.mjs` 约 20 行：模块顶层就创建目录，连 `help` 也会写用户目录。改成真正需要时才创建。同时加 Node 版本检查：低于 22 时给出清楚的报错。
10. `scripts/preflight.mjs` 约 272 行：`where python` 的第一条是 `WindowsApps` 下的占位程序时，不要把它当成真 Python 报出来，继续看后面的候选，都不是就报未安装。约 118 行：PowerShell 探测失败现在被吞掉、报告仍是 `ok: true`；改成在报告里出现一条明确的警告。
11. agent-desktop 的固定版本号写了两处（`scripts/ad.mjs` 约 13 行、`scripts/preflight.mjs` 约 204 行）：收成一处定义。
12. 超时处理：`scripts/ai-dispatch.mjs` 约 221–236 行超时只结束 `cmd.exe`，子进程可能继续跑；改成结束整棵进程树（`taskkill /T /F /PID`）。`scripts/win.mjs` 约 345、403 行：COM 操作超时结束 PowerShell 后 `finally` 不执行，Office/WPS 进程可能残留；超时后补一次按 PID 的清理，只清理本次启动的进程。
13. 新增 `cdp.mjs close-browser --port N`：只关闭由 `launch-browser` 启动的那个实例（启动时记录 PID 和端口），不碰用户自己开的浏览器。

## B. 文档

14. `SKILL.md` 第 1 节现在是“5 级路由”，把“优先级”和“操作对象”混在一起了。改成一张按操作对象查的表，每行写首选做法和退路：
    - 网页（Chrome/Edge）
    - Electron 桌面应用（VS Code、各 AI 客户端、Notion 等）
    - Office/WPS 文档
    - 原生桌面软件
    - 文件、窗口、剪贴板、端口、系统设置
    - 给其他 AI 命令行或客户端派任务
    表后一句话说明共同原则：先用协议和脚本直连，读界面结构而不是截图；只有纯自绘界面才截图。保留“先跑 preflight”的开头。
15. `SKILL.md` 的 description 重写，让人一眼知道这是“不靠截图的点击与输入”，保留原有的触发说法（“帮我在电脑上……”“操控浏览器”“打开其他 AI 软件分发任务”等），去掉实现细节的罗列。
16. `SKILL.md` 第 4 节“确认红线与安全边界”补四条：
    - 第一次连接用户正在使用、已登录的浏览器之前，先征得同意；之后同一任务内不重复问。
    - 只操作与任务相关的标签页，不读取、不关闭其他标签页；`list` 的结果不整段贴进回复。
    - 网银、支付、邮箱、账号安全设置这类页面，操作前先确认。
    - 把任务交给网页版或桌面版的其他 AI，等于把项目内容发给第三方并消耗对方账号的额度，属于“对外发送”，先确认。
17. 修文档错误：
    - `references/desktop-uia.md` 约 41 行：`cmd /c "… '@ref' …"` 里的单引号会原样传进去，改成正确写法。约 24 行的 `-replace '"','\"'` 是 PowerShell 5.1 的写法，注明在 PowerShell 7 下的写法或改成两者通用的办法。
    - `references/browser-cdp.md` 约 11 行提到 agent-browser 的 `flow`，0.39.4 的帮助里没有；约 101 行的 `--selector`、`--stable` 是 `cdp.mjs` 的参数，agent-browser 的 `wait` 没有。按 `agent-browser --help` 的实际输出改（本机已装 0.39.4，可以直接运行 `--help` 查，不要启动浏览器会话）。
    - `SKILL.md` 约 25 行只出现一次的 `playwright-cli`：删掉，或者和 agent-browser 一起写清安装方式与已测版本。给 agent-browser 写上安装方式和已测版本。
18. 新增一小节或一张表“已实际用过 / 只做过脚本冒烟”，如实区分。已实际用过的：浏览器点击与输入（独立调试实例）、WPS 与 Excel 文档操作、命令行基础设施、给另一个 AI 桌面端选会话选模型并分发任务。其余按 `maintenance/windows-ops/` 里的记录填，记录里没有的写“未记录”。
19. `maintenance/windows-ops/README.md` 更新到 0.2.1，写上这次改了什么。

## 验证边界

- 可以做：`node --check`、各脚本的 `help`、假可执行文件测试、剪贴板往返（按第 2 项先存后恢复）、用**独立临时 profile 和端口 9334 的无头 Chrome** 验证第 6、7、9、13 项。结束时确认自己启动的浏览器和 daemon 都已关闭。
- 不要做：连接或关闭用户正在运行的浏览器（本机有 Edge 在运行）、启动任何 AI 客户端或真的派单（`ai-dispatch` 只用 `--dry-run` 和假命令验证）、打开 Office/WPS、安装 agent-desktop、动鼠标键盘。
