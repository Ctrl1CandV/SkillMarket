# presentation-craft 1.0.0 升级与独立验收报告（2026-12-28）

## 1. 升级目标与旧版归档

将 `presentation-craft` 从 `0.4.2`（暂停维护）全面重构为 `1.0.0`，面向**严肃知识分享**场景（论文组会、实验进展、开题/中期/学位答辩、顶会 Oral、技术方案与架构分享、课程教学、研究评审），以**最终展示质量与内容论证清晰度**为首要指标，输出跨电脑原生可编辑的 `.pptx`。

- 旧版 `0.4.2` 完整文件已安全归档至 `maintenance/presentation-craft/archive/0.4.2/`（仅保留在 `dev` 分支）。
- 移除了旧版静态 `.pptx`/`.png` 样张、固定 12 套 `themes.json` 与 7 份旧参考文档，替换为按职责重组的新文档体系、5 份可编译 HTML 单招库与 14 个本地免费脚本。

## 2. 核心架构升级

1. **前置方法论与门控（吸收 `product-design` / `frontend-craft` / `video-craft`）**：
   - `brief.py`：强门控 `deck-brief.md`（场景、反空话命题、听众与场合、1–3 个核心对象、互相牵制的关键取舍、不做、代表双页与四态页面清单 `stage`/`diagram`/`evidence`/`decide`）。
   - `object_check.py`：核心视觉对象先单做、单独放大同行审查，达标后再进版面。
   - `draw_direction.py` + `references/directions.md` + `compare_pilots.py`：先做自己的代表双页 Pilot-A，再随机抽 1 张场景适配方向牌（10 张严肃方向牌 + 8 种主色起点，支持 `不抽给：` 与 `不配主色：` 过滤）做 Pilot-B，并排看图选型并吸纳另一版优点。
2. **双轨可编辑编译引擎与共享 OOXML 后处理**：
   - **旗舰路线 (`html_to_pptx.mjs`)**：基于 `1280×720`（96 DPI，CSS `pt` 与 PowerPoint 1:1 映射）HTML/CSS Flexbox/Grid 排版 + Chromium DOM 实时测量与体检（溢出/微小字/对比度/行首标点），编译为原生可编辑文本、形状、单边强调线、嵌套 `<ul>`/`<ol>`、RGBA 叠色、Booktabs 三线表、原生图表（`line`/`bar`/`hbar`/`stackedBar`/`scatter`/`doughnut`/`pie`）、3× 无损透明矢量渲染图（支持 `--embed-svg` 原生 `<asvg:svgBlip>` 双嵌并自动净化可变中文字体）、原生 OMML 公式、演讲备注与 `data-step` 点击动画。
   - **零浏览器 / Python 数据路线 (`slidekit.py`)**：提供 `Palette`、`Grid`（12 栏动态适配画布高度）、`VStack` 流式垂直游标、出版级三线表、原生图表（含环形图逐点着色与 WCAG 自适应标签对比度）、主题同步 `mpl_style()`、多面板裁切定位 `crop_and_callout()`、原生 OMML/降级、母版继承 `Deck(template=..., inherit_background=True)` 与语义 `step` 动画。
   - **原生 OMML (`omml.py`) & 共享后处理 (`ooxml_post.py`)**：全路径递归展平（严禁 `CT_OMathArg` 内嵌套 `<m:oMath>`）、`m:val` 命名空间合规、中文公式 `lang="zh-CN"` + `<a:ea>`、严格 ECMA-376 XSD 子元素顺序（`tcPr`/`rPr`/`spPr`）、`gridSpan`/`rowSpan` 合并表头底线连续性修补、PptxGenJS 表格硬编码 `id="2"` 去重、跨进程 UTF-8 管道保护与 `-B` 无字节码污染。
3. **体检、真渲染与证据闭环**：
   - `audit_pptx.py`：新增前景 AABB 几何碰撞（含零厚度水平/垂直箭头穿字、上层不透明容器遮挡下层文字）、WCAG 对比度（含表格单元格、行内高亮、`<a:schemeClr>` 与母版/版式背景继承）及 6×4 + 容器结构 `layout_monotony` 跨页雷同检出。
   - `render_pptx.py`：PowerPoint COM 升级为 Print 清晰度导出（`Intent=2`）与安全新进程回收；PDF 文字层检查支持 PyMuPDF → `pdfplumber` → Poppler `pdftotext -bbox-layout` 三级回退。
   - `finalize.py`：强化 `--strict-brief`（含 `--template-mode`）与 `render['text_check']`（`edge_overflow` / `line_start_punct` / `split_word`）阻断门控。

## 3. 独立干净上下文验收记录（共 8 轮，P0=0 & P1=0 放行）

- **Round 1（`Gemini Carbon (High)` 干净上下文）→ `FAIL`（3 P0 / 7 P1 / 5 P2）**：
  - 查出并修复：`colspan` 跨列底线半截消失与 `<a:tcPr>` XSD 序、嵌套列表文字静默丢失与 `rgba()` 透明度剥离、`table`/`data-chart` 丢失 `data-step` 对象名、SVG 文档/代码口径不一致与可变字体净化、`omml.py` 空白与 `<m:nor/>` 误标、`audit_pptx.py` 水平箭头/遮挡/表格对比度/母版底色盲区、`brief.py`/`finalize.py` 门控绕过、`render_pptx.py` COM 进程清理与 Print 导出等。
- **Round 2（尝试 `Gemini Carbon (High)` 时触发 `429 RESOURCE_EXHAUSTED` 配额耗尽，按同等 P0=0/P1=0 严苛门控切换干净上下文 `inherit` 独立审查员）→ `FAIL`（2 P0 / 5 P1 / 8 P2）**：
  - 查出并修复：`slidekit.py:equation()` 未解包 `can_convert()` 二元组、`object_check.py` `.svg` 写入非空 `out_dir` 崩溃、`inspect_template.py` 字典序错排 ≥10 版式、`html_to_pptx.mjs` 异构 X 散点静默篡改/缺标题/饼环图例、`omml.py` `\bm`/`\boldsymbol`/`\mathbf` 原始反斜杠、两处 CLI 文档参数遗漏与 `__pycache__` 残留。
- **Round 3（干净上下文独立审查）→ `FAIL`（1 P0 / 2 P1 / 4 P2）**：
  - 查出并经 PowerPoint 16.0 实渲复现修复：**`omml.py` 多字符分组在 `CT_OMathArg` 内生成非法嵌套 `<m:oMath>` 导致 PowerPoint 16.0 静默吞掉公式及整页后半段**（全路径 `_flatten_children` + 不变量断言根除）、`slidekit.py` 环形图系列级着色覆盖所有扇区、中文 `\text{若}` 公式触发 `cjk_lang_unset`。
- **Round 4（干净上下文独立审查）→ `FAIL`（0 P0 / 2 P1 / 5 P2）**：
  - 查出并修复：`slidekit.py` 环形图 `show_value=True` 在深色扇区用深墨字对比度仅 1.96:1（改为 WCAG 亮度自适应反色加粗标签并重渲验证）、`html_to_pptx.mjs` 调 `omml.py` 缺 `--` 导致一元负号 `-\log(p)` 静默降级及 `-h(...)` 误判崩溃。
- **Round 5（干净上下文独立审查）→ `FAIL`（0 P0 / 1 P1 / 4 P2）**：
  - 查出并修复：`brief.py` 贪婪前缀正则 `[\s>*-]*` 吞掉 `- **场景：** progress` 中的 `**`（改为 `_LINE_PREFIX` 严格剥离列表前缀）、`omml.py` `\left` 截断与空串处理、`slidekit.py` 精确 WCAG 对比度择优。
- **Round 6（干净上下文独立审查）→ `FAIL`（0 P0 / 2 P1 / 4 P2）**：
  - 查出并修复：`ooxml_post.py` 对 PptxGenJS 表格硬编码 `id="2"` 做 `cNvPr/@id` 去重（无 notes 页与多表页开启 `--apply-motion` 不再崩溃）、Windows 默认非 UTF-8（GBK/CP936）管道下跨进程调用 `omml.py`/`ooxml_post.py`/`render_pptx.py` 统一启用 `-X utf8` + `reconfigure(encoding='utf-8')`。
- **Round 7（干净上下文独立审查）→ `FAIL`（0 P0 / 2 P1 / 3 P2）**：
  - 查出并修复：`doctor.py:probe_node_modules` 补齐 `encoding='utf-8', errors='replace'` 解决中文任务目录 Step 0 崩溃、`ooxml_post.py:_inject_math()` 删除多行 LaTeX 残留的额外 `<a:p>` 占位段落。
- **Round 8（干净上下文独立审查）→ `VERDICT: PASS`（P0 = 0，P1 = 0，P2 = 2）**。

## 4. 已验证范围与诚实边界

### 已验证
- **标准库回归测试**：`python -B maintenance/presentation-craft/evals/check.py` **25/25 全部通过**（覆盖 0 硬编码路径、0 相对死链、0 `__pycache__`/`.pyc`、简报与抽牌门控、OMML 展平/中文/UTF-8、`ooxml_post` XSD 顺序与 ID 去重、`slidekit` 动态网格与公式解包、`inspect_template` 多母版 11+ 版式、`audit_pptx` 碰撞/对比度/雷同、`render_pptx` 解析、`finalize` 严格门控与 `doctor` 中文路径）。
- **真实办公软件端到端渲染（Windows 11 + Microsoft PowerPoint 16.0 COM & LibreOffice）**：
  - 11 份真实 PPTX（5 份参考单招 + `--embed-svg` 双嵌版 + 综合压力测试页 + 复合嵌套 OMML 与中文公式验证页 + 环形图自适应标签验证页 + 4 页真实 CSV SlideKit 演示 + 母版继承验证）全部 `audit_pptx.py` **0 errors / 0 warnings**，全部 XML 零嵌套 `<m:oMath>`、零重复 shape ID、零 XSD 子元素序违规；
  - 高分辨率实图逐页目视检查通过；`pdfplumber` 覆盖全部 PowerPoint 导出 PDF 均为 `0 text_flags / 0 edge_overflow`；同内容双版 `compare_pilots.py`（`ab.png`）与独立 `.svg` `object_check.py` 实测跑通。

### 未验证（诚实保留在 TODO）
- 未在真实 PowerPoint / WPS / LibreOffice Impress **放映模式**中逐次点击验证动画初始隐藏、顺序、返回与重播（静态导出与 XML 校验不能替代放映验收）。
- 未在 macOS Keynote、Linux LibreOffice 桌面端或 WPS Office 上实测跨机字体回退与渲染一致性。
- 未对 1.0.0 跑一轮完整外部大模型（如 `progress-task` 或真实论文 PDF）的盲测全流程与无技能对照。
- 网页路线（Slidev）未在本机端到端测试。
- 遗留 2 项低优先级 P2（`omml.py` `fallback_unicode()` 对 `\_`/`\%`/`\&` 非字母转义与矩阵末尾多余 `\\`），不阻塞 1.0.0 发布。
