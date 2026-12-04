---
name: frontend-craft
description: 设计、改版或精修 Web 页面及局部界面时使用，覆盖分析平台、空间预约、专业工作台、数据新闻、品牌发布页与 3D 展陈。遵循“上游处境分析 + 开放工艺参考架 + 硬工程底线”原则：通过成品级参考样例、零依赖图表积木与多元配色方向启发原创设计，而非套用死模板，帮助强模型释放创造力、轻量纯文本模型守住高下限。适用于“页面平庸、像学生管理系统、AI 科技味重、单屏堆叠显乱、久读刺眼、风格撞车”等请求；平台和核心流程依据不足时衔接 product-design。纯后端、仅改文案、PDF 与原生 App 不在此列。
metadata:
  version: "2.2.0"
---

# Frontend craft

核心原则是**「锁底线、放上限；借技法、不借外壳」**。本技能内置的成品样例（`examples/`）、局部招式（`assets/moves/`）、配色方向（`references/color-directions.md`）与零依赖积木（`assets/kit/`），全部是**实操工艺参考架**，不是必须一对一填空的死模具。

先读透本次任务的受众、使用场景、停留时长与核心对象物性，再从参考架里**跨样例观摩与拆借真正有用的手艺**（信息怎么分流、字阶留白怎么呼吸、动效阻尼怎么自然、SVG 图表怎么永不缩字、暗色怎么克制高级），最后为当前题目长出最贴切、甚至超越样例的专属设计。

## 确定本次范围

项目里有开工确认单（`docs/briefs/`）或上游 `product-design` 产出的《产品处境与体验命题》时，先读并直接兑现其中的受众、停留时长与信息关系判断。当前用户要求优先于技能默认，已认可的品牌与行为优先于参考起点。

新建平台、调整核心流程或跨页关系且依据不足时，先衔接宿主可用的 `product-design` 把人、事、物、场分析清楚；单页、局部面板或样式精修直接在本技能内完成。

## 工作过程

### 1. 按处境找灵感：从工艺参考架里“借技法、不借外壳”

不要从零退回“左蓝侧栏 + 4 张等宽白底 KPI 卡 + 搜索条 + CRUD 表”或“白底大字 + 3 张图标卖点卡”；但也**不要把某个样例整页换皮照搬**。动手前先按当前任务最关键的挑战，**实际打开并读完 1–2 个相关样例的 `brief.md`**（必要时查看其 `index.html` 的布局、动效与图表关键段），把高工艺机制吸收到本次原创设计里：

| 你正在解决什么设计难题 | 推荐观摩的实操样例（`examples/`） | 重点借什么手艺（**不抄原样例色号与固定外壳**） |
| --- | --- | --- |
| 多维数据、预算或经营分析容易堆满一屏显乱 | [analytical-console](examples/analytical-console/brief.md) · [源码](examples/analytical-console/index.html) | 顶层多视图 Tab 分流、单行竖线指标带、`ResizeObserver` 永不缩字 SVG 图表（见 [charts.js](assets/kit/charts.js)）、账面/试算隔离与 `<dialog>` 抽屉 |
| 对象有真实位置、席位、机房或场馆拓扑关系 | [spatial-floorplan](examples/spatial-floorplan/brief.md) · [源码](examples/spatial-floorplan/index.html) | 交互式 SVG 空间态势画布占主导、多断点自适应重绘、原位点选联动检查面板与即时预约 |
| 多轨时间轴、波形或高密度专业编辑工具 | [timeline-workbench](examples/timeline-workbench/brief.md) · [源码](examples/timeline-workbench/index.html) | 高 DPI Canvas 波形与播放头交互、同步批注跳转、外圈 `1rem+` 呼吸留白与无霓虹工业暗房工艺 |
| 长文精读、论文核对或条款批注怕三栏拥挤 | [dual-pane-reader](examples/dual-pane-reader/brief.md) · [源码](examples/dual-pane-reader/index.html) | 舒适行宽正文 × `sticky` 同步批注双栏双向定位、微凹按键手感与长文护眼节奏 |
| 品牌/产品发布页想打破“大字+三张圆角卡” | [framed-showcase](examples/framed-showcase/brief.md) · [源码](examples/framed-showcase/index.html) | 全幅框景聚焦、四角轻浮层 HUD、状态/光影随交互演进与非对称 Bento 实测曲线 |
| 硬件、机械、建筑或立体展品需要三维空间表达 | [spatial-3d-stage](examples/spatial-3d-stage/brief.md) · [源码](examples/spatial-3d-stage/index.html) | 100vh 四镜平滑相机轨、轴向爆炸与对齐轴线、浅/暗双光场切换；书封等简单六面体另见 [gallery-3d](assets/starters/gallery-3d/index.html) 与 [3D 工艺指南](references/3d-web-craft.md) |
| 数据新闻、专题图鉴或原理科普想做出记忆点 | [scrolly-atlas](examples/scrolly-atlas/brief.md) · [源码](examples/scrolly-atlas/index.html) | 零 WebGL `sticky` 样本底墙滚动叙事、实证散点与文内 60fps Canvas 因果模拟器的联动闭环 |
| 单人高频派单队列 / 复杂设置表单 / 大规模检索目录 | [queue](assets/starters/queue/index.html) / [settings](assets/starters/settings/index.html) / [catalog](assets/starters/catalog/index.html) | 高频队列首屏直露条目、依赖清晰的表单分区、多维筛选零死胡同 |

鼓励**跨样例组合灵感**（例如：借 `analytical-console` 的分视图逻辑 + 借 `scrolly-atlas` 的物理因果交互 + 按当前题材全新提炼视觉风格）。当弱模型或时间紧张需要稳妥保底时，可以较接近的样例为起点，但仍必须重写主舞台形态与专属配色。完整参考目录见 [examples/README.md](examples/README.md) 与 [assets/moves/README.md](assets/moves/README.md)。

### 2. 写代码前，先做三候选发散（淘汰默认众数）再落定 4 项决定

尽早装入真实或脱敏业务数据（保留真实长度差异、异常态与边界值）。写第一行 HTML 之前，先在主页面开头注释里完成**反坍缩发散与四项原创决定**：

0. **三候选正交发散与淘汰第一直觉（必做，防模式坍缩）**：用极短的 3 行列出 **A / B / C 三个空间骨架完全不同的页面结构候选**（在开屏拓扑、图文是否叠压、导航形态与段落节奏上互相正交）。立刻对最先想到的高频候选 A 做**换题反证**：*“如果把标题和图片换掉，A 的骨架是不是能直接拿去卖耳机、卖茶具和做美术馆？”* 只要答“是”，**当场淘汰 A**，从贴合本题独特物性的 B 或 C 中选定落笔。若同一会话或同一项目正在连续做第 2 个及以上页面，额外写一行前序页面已用的「开屏拓扑 × 图文关系 × 导航形态 × 明暗基调」，强制新页面在这四维上正交错开。
1. **受众、停留时长与视觉力度定调**：谁在什么场景下看、预计停留多久（2–5 分钟快览冲击 vs >5 分钟久读/高频工作），由此决定表面柔和度、对比度力度与动效克制度，并写明拒绝什么反模式。
2. **核心对象的原创主舞台与跨段落异构节奏**：基于对象自身物性（如温度频谱、高差剖面、时间轴、物理平面、账目流向）设计什么主舞台，从参考架里借用了哪些局部技法，以及**相邻大段落如何切换空间拓扑**（严禁默认滑向“圆角大横框左字右图 + 双按钮三指标 → 左右双栏面板 → 底部三列等宽卡”的万金油三段论）。
3. **专属配色、字族与素材边界**：说明色彩如何从当前题材或 [配色方向](references/color-directions.md) / [表面起点](assets/kit/themes.css) 独立推导（**严禁机械照搬样例里的蓝/绿/赤橙/赭黄固定四色**）；说明展示标题与正文字族分工；若题材确需真实摄影、产品静物、材质肌理或微动背景视频，优先按 [影像与视频素材工艺](references/media-assets.md) 衔接宿主可用的 `google-ai-ultra` 或 `imagecraft` 生成匹配构图与画幅的资产（遵守其成本确认与多文件引用规范）；无可用通道或纯代码更合适时遵守**表达边界闸门**（绝不用粗糙 2D 色斑或幼稚 SVG 假装自然摄影或版画，改走程序光影、精密几何/机理图形、3D 或排版路线）。
4. **内容的形状怎么决定版式**：至少三条“因为……所以……”（写任务与数据里的具体事实，换题也能成立的空话不算）。

### 3. 护眼舒适度、首屏活舞台、配色多样性与暗色/3D 纪律

- **按停留时长管住对比度与眩光，同时守住工艺质感（柔和 ≠ 苍白太素）**：
  - 凡需要 **超过 5 分钟连续阅读或高频停留** 的页面（长文、分析系统、工作台、研究工具、详尽展品档案），底色应选用**低眩光柔和浅底**（如柔冷灰 `#f3f5f8`、柔暖纸 `#f5f3ee`、柔陶灰 `#f1efeb`、柔青雾 `#edf3f1`、柔亚麻等），边框退到 `1px` 低透明度细线（`0.10–0.16`），让眼睛久看不累。
  - **高反差纯白浓黑印报风**（`#ffffff` 纯白底 + `2px solid #111` 粗黑框 + `6px` 实黑偏移影）属于**短时冲击型特种画报风格**，仅限 2–5 分钟强视觉专题、海报式导览或特定数据新闻按需选用，**绝不作为所有展览、专题或长文的默认皮肤**。
  - **首屏必须立住高工艺活舞台（反“太素”线框感与简笔画占位）**：克制护眼绝不等于“大片空白大字 + 右边放一张 5 根线的幼稚几何简笔画”。展示页、硬件发布页、数据图志与交互长文的首屏，应把 50–70% 的视觉重心直接交给**可立即交互或数据驱动的核心主舞台**（如精密测绘/剖面画布、实时物理/光学模拟器、高密度交互图谱或 3D 展台），不要把真正精彩的交互器藏到第三屏之后；同时通过画布底与卡片面的明度分层、精准主色锚块、比例尺/坐标刻度与细腻微交互撑起高级质感。
- **彻底打破配色偏科与单一风格化**：
  - 不把所有浅色页都做成“暖米纸 + 宋体”，也**不把所有页面都做成“冷白/纯白 + 蓝/墨绿/赤橙/赭黄固定四色”**。
  - 主动依据题材物性取色（如瓷器取天青/釉褐、园林取苔绿/亚麻、金融取石板蓝/石墨、文艺取浆果/暖陶、工业取钛灰/信号橙），并善用 [配色方向与模板](references/color-directions.md) 的九组色板与 [当代标杆实测索引](references/exemplars.md) 拓展审美广度。
- **默认浅色优先 + 暗色三大原型与七条红线**：绝大多数系统、看板、阅读页、品牌落地页与文化展览均默认浅色开屏（可配暗色切换钮）；仅音视频暗房或用户显式要求时默认暗色。凡涉暗色必读 [深色模式指南](references/dark-mode-craft.md)，严禁蓝紫赛博黑底 + 极光背景雾、点阵叠毛玻璃、彩色霓虹外发光 `box-shadow`、亮色 1px 悬空描边、发光脉冲圆点与彩虹荧光胶囊墙。
- **3D 诚实选型**：书封、唱片等简单六面体用纯 CSS 3D；复杂建筑、硬件或机械体块走 [spatial-3d-stage](examples/spatial-3d-stage/brief.md) 的透视/Three.js PBR 方案或高精 SVG 轴测，不用粗糙 CSS 方块冒充精细 3D。

### 4. 用代表性内容完整落实

保留真实业务复杂度、完整状态闭环与细腻微交互（局部多控件组织见 [局部界面组织](references/local-interfaces.md)，成套线描图标见 [图标与示意图](references/icons-diagrams.md)）。数据图表推荐借鉴或内联 [charts.js](assets/kit/charts.js) 的 `ResizeObserver` 按容器像素重绘机制，避免窄屏缩字。含生成图片或视频时优先多文件相对路径引用（见 [影像与视频素材工艺](references/media-assets.md)）；纯代码单文件交付时零外链 CDN 并附内联 SVG favicon。

### 5. 双通道质量验证（只锁硬底线，不绑死创意）

**通道 A · 交付前必过《8 条纯代码硬底线》**（兼容 Claude 桌面端无 Playwright 会话与 Pi 纯文本模型盲写）：
1. **单屏认知上限**：单个视图内主图表/主交互舞台 ≤ 2 个；信息维数高时拆进顶层分视图或按需抽屉，绝不把曲线、柱图、滑块与明细表堆死在一屏。
2. **反平庸与反克隆模板（含 CSS 实证自查）**：严禁“左蓝侧栏 + 4 张等宽白底 KPI 盒子 + 搜索条 + CRUD 大表”，也严禁把不同展示页套进“圆角大横框左字右图 + 双按钮三指标 → 双栏面板 → 三列规格卡”的万金油三段论；汇总数字用紧凑指标带或融入主舞台，相邻区块须变化空间拓扑；若开头注释声明了非左右双栏首屏或非顶栏导航，须逐行核对实际 CSS 是否真删掉了默认双列 `.hero` 与顶栏，杜绝“注释说换骨架、CSS 照写左文右图”的言行脱节。
3. **呼吸留白**：整页外框 `padding >= 1rem`，主区块间隙 `gap >= 0.85rem`，即便高频专业工作台也不贴死浏览器四边。
4. **久读护眼与反撞色**：若页面面向 >5 分钟阅读或高频使用，确认未滥用刺眼纯白配 `2px` 粗黑框；确认强调色与数据色系是为当前题材独立挑选，没有机械照抄参考样例原色号。
5. **图表不缩字 & 字体对比度达标**：所有含文字的 SVG 图表、剖面图与示意图都按容器像素宽 `ResizeObserver` 重绘（或改用 HTML 叠加标注，绝不靠宽 `viewBox` 等比缩放把文字压到 `< 12px`）；全部 CSS `font-size` 用 `rem`（零 `px`）且全页不同字号阶梯 ≤ 8 级；正文、次级说明、表格标签与按钮对比度全部 ≥ 4.5:1；交互控件 `min-height: 2.5rem`。
6. **现代 Web 工程基线**：`:root` 与 `<meta name="color-scheme">` 声明 `color-scheme`；含文字容器（含甘特条、排程块与芯片标签）只写 `min-height` 不写死窄 `height` 且不产生文字重叠；对话框用 `<dialog>` + `showModal()`；`@media (forced-colors: active)` 补边界；动效尊重 `prefers-reduced-motion`；压字图片/视频配护字遮罩保 ≥ 4.5:1，背景视频必带 `muted` + 同帧 `poster` + 降动效静帧回退，且不把二进制或 base64 读进上下文。
7. **零廉价 AI 模板味**：暗色表面 `box-shadow` 严禁含彩色霓虹发光值；中文页严禁装饰性全大写英文眉标（如 `OVERVIEW / 总览`）。
8. **真实闭环**：零 `NaN` / `undefined`、零破图、所有筛选/滑块/切换/弹窗真实联动，数据横纵自洽。

**通道 B · 宿主有浏览器环境时，必跑实机检测并做二轮精修**：
运行 `node <skill>/scripts/pagecheck.mjs <页面>` 检查四宽、强制颜色与深色截图，处理每一类报错；打开截图按 [看图与修订](references/review.md) 做至少一轮肉眼挑刺再收敛交付。

## 按需阅读

| 当前决策 | 阅读 |
| --- | --- |
| 7 套成品级实操参考与技法拆解 | [examples/README.md](examples/README.md) |
| 表面材质起点与永不缩字 SVG 图表积木 | [assets/kit/README.md](assets/kit/README.md) · [themes.css](assets/kit/themes.css) · [charts.js](assets/kit/charts.js) |
| 9 组原创配色方向与完整搭配模板（**选色首选拓展库**） | [配色方向与模板](references/color-directions.md) |
| 可独立拆借的 6 个双皮肤局部单招 | [assets/moves/README.md](assets/moves/README.md) |
| 深色模式三大原型与反 AI 科技风七条红线 | [深色模式指南](references/dark-mode-craft.md) |
| 3D 空间交互网页：CSS 3D 与实机 PBR 相机轨避坑 | [3D 空间工艺指南](references/3d-web-craft.md) |
| 为展示页、品牌页或暗场展陈生成真实摄影、同机位改图或微动背景视频 | [影像与视频素材工艺](references/media-assets.md) |
| 12 个当代标杆实测参数与选用原则 | [范例索引](references/exemplars.md) · [参考选用](references/reference-selection.md) |
| 内容取舍、局部多控件组织、构图布局与中文排版 | [内容编排](references/content.md) · [局部界面组织](references/local-interfaces.md) · [构图与布局](references/layout.md) · [中文排版](references/cjk-typography.md) |
| 视觉样式、成套图标画法与各场景展开说明 | [视觉样式](references/visual-style.md) · [图标与示意图](references/icons-diagrams.md) · [场景](references/scenarios.md) |
| 队列/设置/图鉴参考样例与实机检查脚本 | [起步样例](assets/starters/) · `scripts/pagecheck.mjs` · [看图与修订](references/review.md) |

## 交付

写明受众与停留时长定调、原创主舞台与拆借的局部技法、专属配色推导、开头注释四项决定、实际实现的交互闭环，以及通道 A 八条硬底线或通道 B `pagecheck.mjs` 的核验结果。
