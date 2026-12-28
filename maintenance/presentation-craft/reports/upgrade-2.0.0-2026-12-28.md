# presentation-craft 2.0.0 升级与验收报告（2026-12-28）

## 1. 升级动因：从“工整但平淡”与“AI 网页感”破局

`1.0.0` 建立了严谨的 `0 → 6` 工作流与原生可编辑 PPTX 工程底盘，但两轮真实样张评测暴露出两类截然相反的视觉瓶颈：

1. **1.0.0 早期禁欲主义**：几乎禁用视觉光影、大尺度转折与实景静物，成品虽然工整可编辑，但在视觉冲击力与现场叙事张力上停留在“干净 Word / Beamer 讲义”水准。
2. **第一轮视觉破局试错（`v2` 网页化尝试）**：引入深蓝黑底、霓虹光斑、圆角磨砂卡片（`border-radius: 14–16px`）、胶囊徽章与多面板 Bento 看板后，虽显精致，却带有浓重的“AI 生成 Tailwind SaaS 网页”既视感，且单页元素过密（300–770 字 + 多卡并排），观看易产生视觉疲劳。

经过对顶级实体与发布会演示流派（Apple Keynote / Leica 剧场暗场、Pentagram / Kinfolk / Monocle 编辑画廊、*The Economist* / *Nature* 开放画布信息图、Dieter Rams / Braun 工业印刷图册、TED / *Presentation Zen* 单焦点呼吸感）及主流开源项目（`frontend-slides`、`ppt-master`、`banana-slides`、`dom-to-pptx`）的深度调研，确立了 **`2.0.0` 去网页化画廊 / 编辑 / 剧场极简主义** 架构：

- **彻底剥离 Web-UI 壳**：禁用圆角磨砂白卡堆砌、禁用 AI 蓝黑霓虹与网格线、禁用胶囊标签堆叠，把统计图、Booktabs 三线表与架构图直接解放到 50%–70% 留白的开放画布上。
- **一页一焦点 + 5×–8× 雕塑级排印级差**：用 `120 pt+` `Bahnschrift` 大数字、`36–40 pt` `Noto Serif SC` 紧字距标题与 `16–18 pt` 细体正文建立强烈视觉层次，并借**纯哑光炭黑 `#0E0E0E` 暗场转折页**与**暖石膏 `#F4F0E8` / `#FAF8F4` 浅纸证据页**拉出整套汇报的剧场呼吸节奏。
- **混合分层可编辑编译**：全幅零文字建筑/静物光影底幕（`[data-layer="backdrop"]`）以紧凑 JPEG q=92 嵌入底层，全部标题、正文、表格、图表与 OMML 公式保持 **100% 原生可编辑 PowerPoint 对象**，7 页含两张高分实景摄影的成品仅 **1.00 MB**。

---

## 2. 核心架构与文件变更

### 2.1 技能规范与审美参考体系（`2.0.0`）
- **`SKILL.md`**：升级 `metadata.version: "2.0.0"`，新增“去网页化与单焦点铁律”、跨技能零文字摄影底幕协作指引（`imagecraft` / `image-generator`）以及 8 问反 AI 网页味看图批评体系。
- **`references/craft.md`**：重写视觉文法，确立三层色彩纪律（暖纸 `#F4F0E8`/`#FAF8F4`、纯哑光炭黑 `#0E0E0E`、单一聚焦色）、开放画布零盒化原则、1:1 等比例定量编码红线与四模态明暗节奏编排。
- **`references/directions.md`**：全面去网页化重写 10 张方向牌（保留 `01`–`10` 编号及 `04`/`08` 场景与色相过滤规则），覆盖画廊编辑、苹果/徕卡暗场、经济学人信息图、博朗工业印刷图册、瑞士海报等十种高定流派。
- **`references/benchmarks.md` & `references/toolchains.md`**：对齐 v2 混合分层引擎（`[data-layer="backdrop"]`、`--bg-format jpeg|png`、`--scale`、`data-transition="morph"`、`data-morph-id`、`charSpacing`、每形状双脚本 `<a:ea>`、左对齐 OMML 与 VF SVG 净化）。

### 2.2 编译、后处理与质检脚本升级（`presentation-craft/scripts/`）
- **`html_to_pptx.mjs`**：
  - 混合分层编译：Layer A1 全幅实景底幕（默认 JPEG q=92）+ Layer A2 精准 `backdrop-filter` 零外扩裁剪（`pad=0`，保留内高光与背景模糊且绝不遮挡邻近正文）+ 透明通道孤立 `<svg>` 截取 + 步内先底面后前景 Z 序排序。
  - 排印与转场：原生 CSS `letter-spacing` → `charSpacing`；逐形状/逐 run 东亚字体配对（`shape_ea_runs` / `shape_latin_to_ea`），避免共享 `Georgia` 等西文首字族时全局互盖；全对象类型（含 `svg`、`image`、`raster`、`chrome`、`shape`、`text`、`table`、`chart`、`math`）延迟 `data-morph-id` 命名与 `__bg` 盒字消歧；自动提取 `[data-layer="backdrop"]` 实色/渐变色标与 `chrome` 渐变色标，消除暗底误报 `[bg:#FFFFFF]`。
  - 反网页堆砌 DOM 体检：新增 `slide_overcrowded`（非表页正文 > 450 字）与 `web_card_clutter`（单页封闭卡片容器 ≥ 5 个）。
- **`ooxml_post.py`**：
  - 修复 Windows PowerPoint 16.0 `<asvg:svgBlip>` 渲染变量字体畸变：`_sanitize_svg_bytes` 扩展净化 `Bahnschrift`（含子族）、`Inter`、`Segoe UI Variable`、`Cascadia Code/Mono` 及中文字变体。
  - 逐形状/逐 run `<a:ea>` 配对与纯西文 CSS 字族强制回落 `--cjk-font`；严格 `CT_Slide` XSD 顺序注入原生 `Morph`/`Fade` 转场并同步写入 `mc:Ignorable="p14"`；在 SVG/OMML/EA/step 绑定完成后再执行 `_apply_morph_renames`（并将 `PC_CHROME::<HEX>::` 持久化到 `cNvPr/@descr` 供审查识别）。
- **`omml.py` & `slidekit.py`**：新增 `align='left'|'center'|'right'` 支持，在 `<m:oMathPara>` 首子节点按 ECMA-376 §22.1.2.78 写入 `<m:oMathParaPr><m:jc m:val="..."/></m:oMathParaPr>`，解决原生 OMML 公式始终水平居中忽略左对齐的问题。
- **`audit_pptx.py`**：识别 `cNvPr/@name` 与 `@descr` 中的 `PC_CHROME::<HEX>::`（真实对比度与遮挡检查）、识别 `p:cSld/@name` 中的 `[bg:#HEX]` 及未知照片底幕 `IMAGE_BG`、升级 `title_size()` 识别上半幅 65% 内 `≥48 pt` 雕塑大数字锚点、新增 `web_card_clutter` 告警并把非表页 `text_density` 阈值收紧至 520 字。
- **`compare_pilots.py`、`render_pptx.py`、`doctor.py`**：升级 6 问 / 8 问去网页化与视觉疲劳批评指引；`doctor.py` 补全 `pdfplumber` 模块探测；`render_pptx.py` 修正 `--brief` 帮助文案为 8-question。

### 2.3 六份全新便携参考单招（`presentation-craft/assets/moves/`）
全面替换旧版 5 份 `1.0.0` 单招为 6 份 100% 离线自包含（零本机路径、零外链）的高水准单招并更新 `assets/moves/README.md`：
1. `stage-editorial-cover.html` — Kinfolk / Pentagram 50/50 暖石膏编辑封面 + 自包含多层建筑拱廊 SVG
2. `stage-monumental-stat.html` — 126 pt 雕塑级大数字 + 带 `50%–85%` 刻度的 1:1 严格等比瑞士标尺（Lie Factor = 1.00）
3. `stage-gallery-dark-pivot.html` — Apple / Leica 纯哑光炭黑 `#0E0E0E` 暗场转折 + 完整无缝地面光晕 + 60/60 闭合错例归因
4. `diagram-print-architecture.html` — Dieter Rams 0px 博朗工业印刷架构 + 真实毫秒比例延迟条 + 左对齐原生 OMML + `data-step` 点击分步 + `morph` 转场
5. `evidence-open-canvas-chart.html` — 经济学人信号条 + 45%–85% 错位刻度零网格压字开放画布对照图
6. `evidence-booktabs-plate.html` — 纯粹 Booktabs 开放三线表图版（`Bahnschrift 16.5 pt` 七列单行对齐，对比度 ≥ 5.4:1）

---

## 3. 真实 PowerPoint 16.0 实渲与端到端验证

1. **回归测试套件（`python -B maintenance/presentation-craft/evals/check.py`）**：扩充至 **27/27 项全部通过**（覆盖 VF SVG 净化、逐形状 `<a:ea>`、延迟 `morph_renames` 与 `@descr` 保留、OMML 对齐、`mc:Ignorable="p14"`、`doctor.py` `pdfplumber`、雕塑大数字 `title_size()`、`web_card_clutter`、零硬编码路径与零字节码）。
2. **6 份便携单招 + `--embed-svg` 实渲探针**：全部 6 份单招（其中 `diagram-print-architecture` 启用 `--apply-motion` 验证 `has_timing: true, click_effects: 2`）+ 1 份 `--embed-svg` 探针均经真实 Microsoft PowerPoint 16.0 COM 导出并通过原生 `pdfplumber` 校验：**全部 `lint: 0 / errors: 0 / warnings: 0 / text_flags: 0 / edge_overflow: 0`**，且 `--embed-svg` 探针肉眼确认 `121 ms / 245 ms / 71 ms / 96 ms` 字形清晰无畸变。
3. **7 页完整端到端旗舰流程实测（`progress-task/data/` 全部 5 份 CSV + `material.md`）**：
   - 严格走完 `deck-brief.md`（`brief.py`）→ 核心架构 SVG 单检（`object_check.py`）→ Pilot-A（暖纸画廊编辑）vs 随机抽牌 Pilot-B（`07 博朗工业印刷图册 · 梅紫`，`draw_direction.py` + `compare_pilots.py`）→ 7 页全稿编译（1.00 MB，本地相对 `assets/*.jpg`，另留 `flagship_v2_morph.pptx` 独立验证 Morph 转场）→ `audit_pptx.py`（0 错误 0 告警）→ 真实 PowerPoint 16.0 导出 + 原生 `pdfplumber`（`render-01` → `render-04`，`flags: 0 / edge_overflow: 0`）→ `finalize.py --strict-brief`（`complete: true`）。

---

## 4. 干净上下文 `Gemini Carbon (High)` 独立验收记录

严格按照极高闸口标准（`P0 = 0` 且 `P1 = 0` 方可 `PASS`），由全新干净记忆的 `Gemini Carbon (High)` 进行两轮只读对抗审查：

| 轮次 | 审查模型 | 发现统计 | 核心核查与整改要点 | 结论 |
| --- | --- | --- | --- | --- |
| **Round 1** | `Gemini Carbon (High)`（干净上下文） | 4 P0 · 4 P1 · 3 P2 | 揪出 4 项硬核工程/数据问题：`--embed-svg` 中 `Bahnschrift` 变体字畸变（P0-1）；PptxGenJS 缺少中文字回退时忽略 `--cjk-font` 及 `latin_to_ea` 全局互盖（P0-2）；`data-morph-id` 在 `svg/img/raster/chrome`/同盒文本上漏传或串写（P0-3）；P02 标尺 ~1.9× 比例失真（P0-4）；以及暗底渐变误报白底（P1-1）、OMML 忽略左对齐（P1-2）、旗舰稿残留元文案/臆造 P50/漏 `train_curve.csv`（P1-3）、补改 `manifest.json` 与绝对路径（P1-4）和 3 项 P2。 | `FAIL` |
| **Round 2** | `Gemini Carbon (High)`（全新干净上下文） | **0 P0 · 0 P1** · 3 P2（均已随手清零） | 独立重跑 27/27 回归测试、手写 2 页对抗探针验证全套引擎修复、逐点核对全部 5 份 CSV（含 `train_curve.csv` 全部 32 个曲线顶点）并高分肉眼复检全部 7 份单招实渲图 + `ab.png` + 旗舰 7 页 `render-04` 实渲图。确认全部 P0/P1 清零；随后补修 3 项微小 P2（`SKILL.md` 叠字、`ooxml_post.py` 大小写/子族正则、草稿 SVG 去 P50）。 | **`PASS`** |

## 5. 已知边界与后续项

- **动态放映人工验证**：`diagram-print-architecture.pptx`（点击分步）与 `flagship_v2_morph.pptx`（Morph 转场）均已通过 OOXML 结构检查、XSD 顺序单测与真实 PowerPoint 16.0 静态打开/导出验证，但无头 COM 导出不能替代人工放映模式点击与平滑过渡观感检验。
- **跨模型真实任务盲测**：后续可在真实论文 PDF 组会任务上跑一轮无提示词干预的端到端对比，观察不同模型在 `2.0.0` 下对“一页一件事”与开放画布纪律的遵守度。
