# windows-ops 维护记录

当前版本：0.2.1。技能入口在 [`windows-ops/SKILL.md`](../../windows-ops/SKILL.md)。

## 0.2.1 变更

- 说明按操作对象组织。界面操作限于点击和简单输入，优先读界面结构。补充连接已登录浏览器、操作敏感页面和向其他 AI 发送任务的确认规则。
- 修复 Windows 启动参数的引号和元字符处理。通过环境变量、注册表、开始菜单、常见目录和 `where` 发现应用。预检会跳过 WindowsApps 的 Python 占位程序，并报告 PowerShell 探测失败。
- 派单的 `--timeout` 统一用秒。`--dry-run` 不启动应用，不写任务单或建立 profile。CLI 超时后清理进程树。
- 启动调试实例前检查端口，报出占用进程。`cdp.mjs close-browser --port N` 只关闭该脚本启动且身份可核对的实例。`help` 不创建状态目录，运行需要 Node 22 或以上。Cookie 值默认不输出。
- 剪贴板通过 stdin 接收长文本。COM 超时后只清理能核对 PID 和启动时间的实例。agent-desktop 固定版本由脚本共享，升级时同步更新安装包校验值。

## 使用记录

- 文件和回收站用 PowerShell；显示缩放和分辨率可用系统接口读取。UIA 读取过显示设置，也在资源管理器里点击过文件和关闭按钮。
- WPS 表格的 UIA 树只暴露窗口外框。文档内容用 COM，排版需要时看窗口截图。用 WPS 写入过 xlsx，并用 Excel COM 读回。
- VS Code 的 UIA 可以读到文件树，但部分元素不支持无头点击。用完整路径调用应用，或连接独立调试实例。

## 验证记录

- [0.2.1 修订与验证](evals/fix-2026-12-03.md)
- [0.2.0 记录](evals/2026-12-01-v0.2.0/REPORT.md)
- [早期文档、文件与窗口操作记录](evals/2026-11-18-pi/REPORT.md)
