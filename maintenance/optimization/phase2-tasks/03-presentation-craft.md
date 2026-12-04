# 任务 03：presentation-craft 小修

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：`presentation-craft/`、`maintenance/presentation-craft/`
- 临时目录：`C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/pptx`
- 报告：`maintenance/presentation-craft/reports/fix-2026-12-03.md`
- 目标版本：0.4.2

这轮只做小修，不改技术路线，不重做样式体系。行号来自审计，以实际内容为准。

1. `references/styles.md` 约 108 行写“标题约 30 pt”，与 `assets/themes.json` 和 `references/design.md` 约 29 行的 36 pt 不一致。统一为 36。
2. 默认制作引擎的说法不一致：`SKILL.md` 约 30 行和 `references/toolchains.md` 约 13 行写默认用 PptxGenJS，但技能自带的样张脚本和已有的实测成品都用 python-pptx，技能里也没有 PptxGenJS 的起步代码。把说法改成与事实一致：两条路线都可用，按 `doctor.py` 探测到的环境选；说明样张脚本用的是 python-pptx；各自适合什么（需要原生图表对象、需要 Node 生态时用 PptxGenJS；已有 Python 环境、要复用样张脚本时用 python-pptx）。同步 `SKILL.md` 约 55 行那句话，避免前后矛盾。
3. `scripts/build_chart_gallery.py` 约 171 行：折线页纵轴固定 0–100，两条线挤在顶部，与 `references/charts-and-tables.md` 约 42 行的建议相左。改成按数据范围取轴（留出合理余量，刻度取整）。
4. `assets/themes.json`：标题 36 对正文 22 只有 1.64 倍，技能自己的 `audit_pptx.py` 会对样张报 `title_scale_weak`。把正文默认字号改为 18，并检查 `build_style_gallery.py` 里是否有依赖 22 的排版常量，一并调整。
5. `scripts/build_style_gallery.py`、`scripts/build_chart_gallery.py`：第三方库在文件顶部 import，缺 python-pptx 时 `--help` 直接抛 `ModuleNotFoundError`，而 `SKILL.md` 约 57 行把 `--help` 当入口。把第三方 import 挪进实际用到的函数或 `main`，缺库时给出一句清楚的提示（缺什么、怎么装进任务环境）。`scripts/doctor.py` 约 69 行的探测补上 matplotlib 和 numpy（如果图表脚本确实用到）。
6. 第 3、4 项改完后重建样张：`assets/chart-gallery.pptx`、`assets/style-gallery.pptx`，以及两张总览图 `assets/chart-overview.png`、`assets/style-overview.png`。
   - 先看这两张总览图原来是怎么生成的（脚本、`maintenance/presentation-craft/` 里的记录）。本机有 PowerPoint，可以用技能自带的 `scripts/render_pptx.py` 导出页面图再拼总览。
   - 用 `D:/ProgramData/anaconda3/python.exe`。缺 python-pptx 等包时，在临时目录建一个虚拟环境安装，不要装进 anaconda 的 base 环境或用户目录。
   - 重建后对两份 pptx 跑 `scripts/audit_pptx.py`，把结果写进报告。打开导出的页面图看一遍，确认没有溢出和重叠。
   - 如果渲染环境起不来，只尝试一次常规办法；不行就保留旧的 pptx 和总览图不动，把脚本改动留下，并在报告里写明“样张未重建”。不要提交半成品资产。
7. `SKILL.md`“试做再扩展”一步（约 46 行）现在只是建议，实测里模型没有照做。改成明确的一道关：全稿铺开之前，先做出核心方法页和证据最密的一页，导出实际页面图看过，并跑一次结构审查；这两页过了再做其余页。用两三句话写清，不加新术语。
8. `scripts/animate_pptx.py` 约 103–105 行对图片和图表也写入分步出现的设置，这条路径没有在真实放映里验证过。在 `references/basic-motion.md` 里加一句如实说明：文字分步出现已验证，图片和图表的分步出现尚未在实际放映中验证，用到时请在放映里检查。
9. `SKILL.md` 和 references 里把“12 种学术样式”的说法改准确：它们是 12 组配色与构图提示，字体和字号体系是同一套。标题和链接文字相应调整，文件名不改。
10. `metadata.version` 改为 0.4.2。更新 `maintenance/presentation-craft/TODO.md`：勾掉完成的，保留未做的（没有做稿零件库、没有无技能对照、放映未验证等）。

不要做：改 references 的整体结构；新增样式；联网。
