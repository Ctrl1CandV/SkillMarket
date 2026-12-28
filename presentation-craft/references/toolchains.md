# 工具链、混合分层编译与真实渲染边界

本技能全部脚本均为免费本地运行，不硬编码机器路径，不改全局配置。先跑环境探测再决定路线：

```text
python <skill>/scripts/doctor.py
```

---

## 一、旗舰路线：`html_to_pptx.mjs` v2（混合分层架构 → 轻量且 100% 原生可编辑 PPTX）

当 `doctor.py` 报告 `html_to_pptx_ready: true`（或任务目录安装 `npm install pptxgenjs playwright-core` 且本机有 Chrome/Edge）时优先使用。

### 为什么首选（兼得画册级视觉与跨电脑原生可编辑）
`html_to_pptx.mjs` 用无头 Chromium 在 `1280×720`（精确对应 16:9 `13.333×7.5 in`，`96 px = 1 in`，`1 pt = 4/3 px`）画布上真实求解排印、秒级检出溢出/碰撞/低对比度/过密与网页卡片堆砌，再通过**混合分层架构**编译为原生可编辑 `.pptx`：
- **层 A（轻量视觉场景底幕）**：当页面存在全出血背景摄影、平滑羽化蒙版、渐变光影或 `<div data-layer="backdrop">` 视觉底幕时，自动隐藏前景可编辑对象并以 **2×（2560×1440）JPEG q=92** 编码嵌入幻灯片背景（默认 `--bg-format jpeg`，5 页实景底幕整包仅 ~700 KB；如需无损可加 `--bg-format png`），同时自动写入底色提示供 `audit_pptx.py` 做真实对比度核查。
- **层 B（100% 原生可编辑前景）**：所有标题、正文、表格、图表、OMML 公式与普通形状均编译为标准 DrawingML / PresentationML 对象，在 PowerPoint / WPS / LibreOffice 中全部可点击改字改数；支持原生紧字距（CSS `letter-spacing` → OOXML `charSpacing`）、中英双脚本字体自动配对（CSS 写 `"Bahnschrift", "Noto Sans SC"` 时自动保留 `<a:latin typeface="Bahnschrift"/>` 并为中文写 `<a:ea typeface="Noto Sans SC"/>`）、原生单层柔影与半透明填充/发丝线。
- **透明通道精绘 SVG**：内联 `<svg>` 在隔离透明画布下截取为真透明 PNG（默认 2×，可 `--scale 3` 升至 288 DPI），直接浮在暖纸、暗场或静物底幕上零白底矩形痕迹；需在 PowerPoint 2019+/365 右键“转换为形状”编辑时加 `--embed-svg` 启用 `<asvg:svgBlip>` 双嵌（自动替换可变中文字体避免 Windows PowerPoint 解析发糊）。
- **高级表面按需兜底**：若确有局部元素使用了 OOXML 无法原生表达的 CSS（多段渐变、多层柔影、内发光高光、`backdrop-filter`），自动单独剥离无字表面层并按 z-order 置于前景文字之下（`backdrop-filter` 元素精确按元素盒裁切零外溢遮挡），前景文字保持 100% 原生可编辑。**注意：按 2.0 反网页铁律，常规幻灯片应优先开放画布与实景底幕，不滥用毛玻璃与圆角卡片。**

### HTML 编写约定
- 每页一个 `<section class="slide">`（固定 `width: 1280px; height: 720px; position: relative; overflow: hidden;`），加 `svg { display: block; }` 避免行内 SVG 产生 4–5px 底部幽灵滚动；**字号直接写 CSS `pt` 单位**；
- 封面/转折的实景照片、羽化蒙版或淡色超大背景序号放进 `<div class="backdrop-layer" data-layer="backdrop">...</div>`（自动归入层 A，不干扰前景排印体检）；
- 同一行内大数字与单位（如 `+5.2 pp`）写在同一 `<p>` 内用 `<span>` 区分字号与颜色，避免相邻两个 `<p>` 互相碰撞；
- **表格**：写语义 `<table>` + `<colgroup>` + CSS 三线边框，数值列优先 `Bahnschrift` `16pt`（紧致等宽数字单行不折行）；`ooxml_post.py` 自动修补 `colspan`/`rowspan` 跨列底线连续性并去重表 ID；
- **原生图表**：容器上写 `data-chart='{"type":"line","labels":[...],"series":[...]}'`；
- **数学公式**：写 `<div data-math="...">...</div>` → 自动经 `omml.py` 编译为**原生可编辑 OMML 公式**（含 Unicode 回退）；
- **演讲备注**：`<aside class="notes" style="display:none">...</aside>`；
- **原生点击动画与 Morph 平滑转场**：元素加 `data-step="1"` / `data-step="2"` 配合 `--apply-motion` 自动绑定点击出现；页面加 `data-transition="morph" data-transition-ms="850"`（可配元素 `data-morph-id="!!hero"`）自动写入 `<mc:AlternateContent><mc:Choice Requires="p159"><p159:morph .../>` 与 `<mc:Fallback><p:fade/></mc:Fallback>`，PowerPoint 2019+/365 与 WPS 播放丝滑平滑转场，LibreOffice 自动优雅回退为淡入。

### 常用命令

```text
# 1. 快速预览与 DOM 体检（含溢出、碰撞、对比度、过密与卡片堆砌检查）
node <skill>/scripts/html_to_pptx.mjs task/pilot-a.html --preview-only --out-dir task/qa/pv-a

# 2. 编译为轻量、真可编辑 PPTX（默认 2x + JPEG q=92 底幕；印刷超清可加 --scale 3）
node <skill>/scripts/html_to_pptx.mjs task/deck.html -o task/deck.pptx --cjk-font "Noto Sans SC" --motion-out task/motion.json --apply-motion
```

环境变量支持：`PC_NODE_MODULES`（或复用 `FC_NODE_MODULES`/`VC_NODE_MODULES`/`NODE_PATH`）、`PC_CHROME`、`PC_PYTHON`。

---

## 二、零浏览器 / Python 数据路线：`slidekit.py`

无浏览器环境或纯 Python 批量数据汇报时，直接导入 `slidekit.py`：
- `Palette` + `Grid`（12 栏）+ `VStack`（流式垂直游标）+ `header`/`footer`/`text`/`rich_text`/`callout`/`table`（出版级三线表）/`chart`（原生图表）/`equation`（原生 OMML）/`svg_diagram`（双嵌 SVG）/`notes`；
- `Deck(template='path/to/template.pptx')` + `add_slide(layout_index=..., inherit_background=True)` 直接继承学校/实验室母版；
- `mpl_style()` 同步色板与真实 pt 字号；`crop_and_callout()` 一键裁切多面板论文子图并附总览定位框；
- `deck.save(out, motion_out=..., apply_motion=True)` 自动完成 `ooxml_post.py` 后处理与动画注入。

---

## 三、用户模板与母版继承

用户提供机构 `.pptx` 模板时，先跑 `python <skill>/scripts/inspect_template.py path/to/template.pptx` 读取画布尺寸、主题色字体与母版占位符，通过 `slidekit.Deck(template=...)` + `add_slide(inherit_background=True)` 填充原模板（或直接用 `python-pptx` 后跑 `ooxml_post.py`），最终核验传 `finalize.py --strict-brief --template-mode`。

---

## 四、真实渲染、美学与结构双维体检

1. **结构体检 (`audit_pptx.py`)**：检查 ZIP/CRC、中位字号 (`body_type_small`)、标题尺度 (`title_scale_weak`)、中文东亚语言 (`cjk_lang_unset`)、AABB 几何碰撞 (`shape_overlap`)、真实对比度 (`low_contrast`，支持实景底幕 `[bg:#HEX]` 与表面层 `PC_CHROME::<HEX>::`)、**单页文字过密 (`text_density`，非表格页默认 520 字阈值)**、**网页卡片堆砌 (`web_card_clutter`，单页 ≥ 5 个有界容器告警)**、跨页构图雷同 (`layout_monotony`) 与动画合法性。
2. **真实办公软件渲染 (`render_pptx.py`)**：自动调用 LibreOffice 或 Windows PowerPoint COM 导出高分 PDF 并栅格化为逐页 PNG 与 `montage.png`，通过 PyMuPDF / `pdfplumber` / Poppler `pdftotext` 检查导出 PDF 文字层的行首标点、拆词、寡字与边缘溢出，并输出 8 问内容与去网页化批评引导。
3. **证据链核对 (`finalize.py`)**：强校验 SHA256 连续性、全页审查覆盖、动画放映记录（静态图不冒充放映验收）、PDF 零溢出/断行与 `--strict-brief` 全门控记录。

## 五、编辑能力如实告知边界

| 资产类型 | PPTX 内实际可编辑性 | 交付说明应怎么写 |
| --- | --- | --- |
| 原生文本（含紧字距与双脚本字体）、形状、三线表、原生图表 | 完全原生可编辑 | 原生可编辑 |
| 全幅实景底幕（`[data-layer="backdrop"]` 摄影/羽化光影） | 作为高分幻灯片背景图嵌入，不挡前景文字改写 | 实景视觉底幕（前景文字完全可编辑） |
| 内联 SVG 架构/数据图 | 默认 2×/3× 真透明 PNG；加 `--embed-svg` 后 PowerPoint 2019+/365 可右键“转换为形状”编辑 | 按编译选项如实注明（均附 SVG/HTML 源稿） |
| 原生 OMML 数学公式 | PowerPoint 原生公式编辑器双击可改；旧阅读器显示 Unicode 回退 | 原生可编辑 OMML 公式 |
| Matplotlib 复杂科学图 / 论文原图裁切 | 高分图形资产，保留绘图脚本与原始数据可重绘 | 高分图形资产（附源稿与数据） |
