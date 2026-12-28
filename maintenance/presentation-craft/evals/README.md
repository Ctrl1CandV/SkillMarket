# presentation-craft 评测

本目录只在 dev 分支维护。所有生成文件、渲染、审查记录写到另建的任务目录，不提交缓存或生成成品；唯一的例外是 `pi-run-2026-11-12/` 里两份等待补做真实渲染的实测成品。示例 JS、热图与点击计划为本项目独立制作；其中数值与图像都是清楚标注的演示数据，不代表研究结果。

## 标准库回归检查

从仓库根目录运行：

```text
python -B maintenance/presentation-craft/evals/check.py
```

无需 Node、Office 或第三方 Python 包（27 项用例）。覆盖技能目录完整性（零失效相对链接、零硬编码机器路径、零 `__pycache__`/`.pyc`）、`doctor.py` 中文路径与缺包探测（含 `pdfplumber`）、`brief.py` 与 `draw_direction.py` 门控、原生 `omml.py` 展平/符号/中文/左右中对齐（`<m:oMathParaPr><m:jc>`）/非 UTF-8 管道、`ooxml_post.py` XSD 顺序/三线表合并底线/表格 ID 去重/多行公式清理/变体字体 SVG 净化（`Bahnschrift`/`Inter`/`Cascadia`/中文 VF）/逐形状 `<a:ea>` 与 `--cjk-font` 回退/延迟 `morph_renames` 与 `PC_CHROME::` `@descr` 保留/`mc:Ignorable="p14"`、`slidekit.py` 公式解包与动态网格、`inspect_template.py` 多母版 11+ 版式索引、`audit_pptx.py` 碰撞/对比度/`[bg:#HEX]`/雕塑大数字标题/网页卡片堆砌/雷同度、`render_pptx.py` 断行与溢出检查，以及 `finalize.py` 证据链与严格简报门控。

测试在系统临时目录建立工作区并自动清理；仓库只读时同样可运行。第二个位置参数可指定待测 `scripts` 目录。合成 PPTX 只检验脚本契约与逻辑，图片/PDF 字节不用于真实打开或渲染，也不能替代实际 Office 渲染看图或放映验收。

## 真实六页示例

需已有 PptxGenJS、可用中文字体；渲染另需 LibreOffice 和 pdftoppm 或 PyMuPDF。优先复用宿主运行时，未安装依赖时按运行技能的工具参考处理，不全局安装。

以下从仓库根目录运行，`task` 替换为新的任务输出目录：

```text
node maintenance/presentation-craft/evals/demo.cjs task
python presentation-craft/scripts/audit_pptx.py task/demo.pptx --expected-slides 6 --report task/qa/audit-static.json
python presentation-craft/scripts/animate_pptx.py task/demo.pptx --list
python presentation-craft/scripts/animate_pptx.py task/demo.pptx --plan maintenance/presentation-craft/evals/basic-motion.json --output task/demo-basic-motion.pptx
python presentation-craft/scripts/audit_pptx.py task/demo-basic-motion.pptx --expected-slides 6 --report task/qa/audit-motion.json
python presentation-craft/scripts/render_pptx.py task/demo-basic-motion.pptx --out-dir task/qa/render-01
```

生成器拒绝覆盖已有 `demo.pptx`；不传输出目录时会新建系统临时目录并打印输出路径。示例包含长中文标题、原生图表、图片、表格和每页备注；展示一个配色方向，不是六种主题成品。它使用 Microsoft YaHei；其他平台应换为实际可用的中文字体，再检查真实渲染。

点击计划对应这份源稿：第 2/3/4 页分别 4/2/3 次点击，共 32 个对象入场。修改源稿或更换生成器版本之后，必须先核对实际 ID，再调整计划。当前 PptxGenJS 表格页曾出现与前一对象相同的 ID，示例没有对第 5 页加动画；需要对该页加动画时先在制作工具中修复 ID，并重新审查。

看每页真实渲染图和缩略图，再按运行技能的质量参考写实际检查记录。含动画的文件还需在最终演示软件放映，验证初始隐藏、点击顺序、同组出现、返回与重播。导入识别、PDF/PNG 或本目录的回归测试均不能替代实际放映。

## 模型实测任务

[progress-task/](progress-task/) 是一份“实验进展”组会任务：一段进展说明、五个 CSV 和一句用户请求，全部是为测试编的演示数据。`run_pi.sh <仓库外的新目录> [模型]` 让 pi 带着技能完成它，成品和完整日志写在该目录，不进仓库。用来观察模型在真实任务里哪一步走偏，结果见 [pi-run-2026-11-12/](pi-run-2026-11-12/README.md)，其中保留了两份待补验的成品。会调用模型并产生费用。
