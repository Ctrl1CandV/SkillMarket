---
name: frontend-craft
description: 设计、改版或精修 Web 页面、工作台和局部界面，处理构图、排版、配色、素材和交互，并检查可读性、响应式与可访问性。适用于页面平庸、像学生管理系统、AI 科技味重、首屏显乱、久读刺眼或风格撞车等请求。新建平台或调整核心流程且依据不足时先用 product-design；不处理纯后端、仅改文案、PDF 或原生 App。
metadata:
  version: "2.4.1"
---

# Frontend craft

先了解受众、场景、停留时长和核心对象，再决定页面怎么组织。样例、局部示例、配色参考和零依赖组件用来查看具体做法，不决定新页面的结构或外观。

## 确定本次范围

项目里有开工确认单（`docs/briefs/`）或 `product-design` 产出的《产品处境与体验命题》时，先读并落实其中对受众、停留时长和信息关系的判断。用户当前要求优先于技能默认；已认可的品牌与行为优先于参考。

新建平台、调整核心流程或跨页关系且依据不足时，先用可用的 `product-design` 梳理用户、任务、对象和场景。单页、局部面板或样式精修直接在本技能内完成。

## 工作过程

### 1. 按本次任务找参考

动手前打开并读完与当前难题最相关的样例简报。必要时看对应源码，弄清局部做法在原题材上为何成立，再判断能否借用。

| 当前难题 | 参考样例 | 可以观察什么 |
| --- | --- | --- |
| 多维数据、预算或经营分析 | [analytical-console](examples/analytical-console/brief.md) · [源码](examples/analytical-console/index.html) | 按判断分配信息，区分账面与试算，按容器重绘图表 |
| 对象有实际位置或拓扑关系 | [spatial-floorplan](examples/spatial-floorplan/brief.md) · [源码](examples/spatial-floorplan/index.html) | 将状态、详情和预约关联到空间中的对象 |
| 多轨时间轴、波形或高密度编辑 | [timeline-workbench](examples/timeline-workbench/brief.md) · [源码](examples/timeline-workbench/index.html) | 高 DPI 波形、播放头与批注时间的同步 |
| 长文精读、论文核对或条款批注 | [dual-pane-reader](examples/dual-pane-reader/brief.md) · [源码](examples/dual-pane-reader/index.html) | 保持正文连续，并让证据与相关段落双向定位 |
| 品牌或产品发布 | [framed-showcase](examples/framed-showcase/brief.md) · [源码](examples/framed-showcase/index.html) | 让展品保持视觉主次，用光线变化解释材料表现 |
| 硬件、机械、建筑或立体展品 | [spatial-3d-stage](examples/spatial-3d-stage/brief.md) · [源码](examples/spatial-3d-stage/index.html) | 用视点变化和拆解解释部件关系；简单六面体另见 [gallery-3d](assets/starters/gallery-3d/index.html) |
| 数据新闻、专题图鉴或原理科普 | [scrolly-atlas](examples/scrolly-atlas/brief.md) · [源码](examples/scrolly-atlas/index.html) | 叙事与对应证据保持联系，样本数据可用于检验机理 |
| 高频派单、复杂设置或检索目录 | [queue](assets/starters/queue/index.html) / [settings](assets/starters/settings/index.html) / [catalog](assets/starters/catalog/index.html) | 让当前操作就地可达，显示表单依赖，支持更改筛选条件 |

可以从不同样例借用局部做法。即使时间紧，也按本次内容重定结构与配色。更多参考见 [样例索引](examples/README.md) 和 [局部示例](assets/moves/README.md)。

### 2. 写代码前抽形式方向，记录四项决定

尽早放入真实或脱敏的数据，保留长度差异、异常状态和边界值。写代码前把抽到的方向和下列决定记在主页面开头的源码注释中。

0. 用户没有指定外观、品牌或参考，项目里也没有既有设计系统时，先运行 `node <skill>/scripts/draw-direction.mjs`。它从[形式方向牌](references/form-directions.md)里随机抽出一张，抽到哪张做哪张。牌决定层级靠什么建立、用哪些形状、用几种颜色，脚本同时给出主色的起点；牌上和脚本输出里写明不用的东西，这一页就不用。内容、功能和下文的工程要求照常。记下编号，并写明牌上的每一句在这一页落在哪里。不要跳过抽牌凭感觉定外观，也不要自己从整副牌里挑：同一份需求每次凭感觉得到的是同一个页面。牌和受众或停留时长明显冲突时可以重抽一次，原因记下。连续做多个页面时用 `--exclude` 排除已用过的编号。
1. 说明谁在什么场景下使用、停留多久。按快览、久读或高频操作选择对比、表面和动效力度。
2. 说明内容如何组织，核心对象要怎样呈现。写清借用了哪种局部做法，以及相邻段落是否因任务变化需要调整组织方式。首屏每个元素都应支持读者理解、判断或行动，没有作用就拿掉。
3. 说明配色如何从题材推导，以及标题和正文字族如何分工。抽了牌时，颜色的数量和用法按牌，主色按抽到的起点。

   需要生成图片时用 `imagecraft`，按可用情况选本机、GPT 订阅或 Gemini 通道。生成视频片段用 `clipgen`。不清楚可用能力时看 `capability-route`。

   可以尝试参考图改图或图生视频，结果要打开核对。按[影像与视频素材工艺](references/media-assets.md)处理成本确认、画幅和文件引用。缺少适合的影像时，用光影、几何或机理图、三维或排版表达，不把示意图当摄影。
4. 用“因为……所以……”写出具体内容怎样决定版式。只写能用本次任务和数据核对的理由。

### 3. 按停留时长、题材和内容选择表现方式

- 久读或高频工作优先用低眩光表面和克制的边界。高反差的表现适用于需要短时视觉冲击的场景，不作为久读默认。软化表面时仍要保持正文、次级说明、表格标签与按钮对比度 ≥ 4.5:1。
- 只有数据或机理题材需要读者自己调参数、观察变化时，才把交互作为主要呈现方式。若它承载首要任务，就在需要作判断的位置露出。展示、叙事和图录不需要交互主舞台。三数字行、眉标、参数模拟器和暗色切换钮都是可选手法，题材不需要就不用。
- 没抽牌时，从题材的实物、材质和场所光线取色；抽了牌时主色按抽到的起点。先定背景、表面、文字和强调的明度关系，再选色相，并用实际组合检查可读性。[配色方向](references/color-directions.md)和[范例索引](references/exemplars.md)供比较，不是题材与颜色的对应表。
- 通常从浅色考虑；用户明确要求深色或媒介需要暗场时，深色可以是主要方案。采用暗色时读[深色模式指南](references/dark-mode-craft.md)，按表面明度、真实素材与状态关系分配对比。
- 简单六面体可用 CSS 3D。复杂结构用三维透视、材质渲染或精确轴测图表达，选型见[3D 空间工艺指南](references/3d-web-craft.md)。

### 4. 用代表性内容完整落实

保留真实业务的状态、边界和操作结果。控件组织见[局部界面组织](references/local-interfaces.md)，图形见[图标与示意图](references/icons-diagrams.md)。图表可借用 [charts.js](assets/kit/charts.js) 的 `ResizeObserver` 重绘方式，避免窄屏缩字。

页面上的字写给页面读者，只放理解内容、判断和操作所需的信息。技能规则、实现说明和对设计的自我评价留在源码注释或交付说明里，不写进界面。

含生成图片或视频时优先用多文件相对路径引用。纯代码单文件交付时不用外链 CDN，并附内联 SVG favicon。

### 5. 按可用能力验证

**通道 A：交付前做代码自查。** 不能开浏览器或不能看图时，说明核验范围，不把源码核对当作看过页面。

1. 画面同时承载的判断有限。把同一判断所需的内容放在一起，其他内容按需要出现。
2. 核对实际 HTML 和 CSS 是否实现注释里选定的结构。抽了牌时，逐条核对牌上和脚本输出里写明不用的东西确实没有出现，牌上要求有的东西确实在页面上。逐项检查首屏元素是否帮助读者完成任务；只起重复作用的内容可以拿掉。
3. 整页外框 `padding >= 1rem`，主区块间隙 `gap >= 0.85rem`，高频工作台也留出边界空间。
4. 久读面避免眩光，强调色和数据色按本次内容独立选择。
5. 含文字的 SVG 按容器像素重绘，或改用 HTML 标注，保证文字不小于 `12px`。CSS 字号用 `rem`，字号层级不超过八级。正文、次级说明、表格标签和按钮的对比度 ≥ 4.5:1；交互控件 `min-height: 2.5rem`。
6. 在 `:root` 和 `<meta name="color-scheme">` 声明 `color-scheme`。含文字的容器用 `min-height`，检查文字不重叠。对话框用 `<dialog>` 和 `showModal()`。用 `forced-colors` 补清晰边界，尊重 `prefers-reduced-motion`。文字叠在媒体上时用遮罩保障 ≥ 4.5:1。有背景视频时使用 `muted`、同帧 `poster` 和降动效静帧回退。不要把媒体二进制或 base64 读进上下文。
7. 暗面的投影用中性色，不用带色光晕抢占文字和状态的注意力。中文页的标签用读者能直接理解、且有实际作用的文字。
8. 检查有无 `NaN`、`undefined` 或破图。逐项走通控件、弹窗和联动，核对数据一致性。

**通道 B：能开浏览器时运行页面检查。** 用 `node <skill>/scripts/pagecheck.mjs <页面>` 检查四种宽度及强制颜色和受支持的深色状态。处理各类报错。能看图时打开截图，按[看图与修订](references/review.md)检查并修订至少一轮。

## 按需阅读

| 当前决策 | 阅读 |
| --- | --- |
| 找相关的成品样例 | [样例索引](examples/README.md) |
| 查看表面变量与按容器重绘的 SVG 图表 | [组件说明](assets/kit/README.md) · [themes.css](assets/kit/themes.css) · [charts.js](assets/kit/charts.js) |
| 定外观的起点 | [形式方向牌](references/form-directions.md) · [抽牌脚本](scripts/draw-direction.mjs) |
| 比较配色 | [配色方向](references/color-directions.md) |
| 拆借局部做法 | [局部示例](assets/moves/README.md) |
| 安排深色表面、文字和状态 | [深色模式指南](references/dark-mode-craft.md) |
| 为立体对象选择 CSS 3D、透视或材质渲染 | [3D 空间工艺指南](references/3d-web-craft.md) |
| 选择、生成和接入网页媒体 | [影像与视频素材工艺](references/media-assets.md) |
| 选择和观察公开案例 | [范例索引](references/exemplars.md) · [参考选用](references/reference-selection.md) |
| 内容、界面组织、构图和中文排版 | [内容编排](references/content.md) · [局部界面组织](references/local-interfaces.md) · [构图与布局](references/layout.md) · [中文排版](references/cjk-typography.md) |
| 视觉样式、图形和场景 | [视觉样式](references/visual-style.md) · [图标与示意图](references/icons-diagrams.md) · [场景](references/scenarios.md) |
| 查看起步实现或运行检查 | [起步样例](assets/starters/) · [页面检查脚本](scripts/pagecheck.mjs) · [看图与修订](references/review.md) |

## 交付

说明受众与使用时长怎样影响设计、结构和配色怎样从当前题材得来、借用了哪些做法，以及哪些交互已实际走通。抽了牌时说明抽到的牌和主色起点。交代源码注释中的决定和两个核验通道实际覆盖的范围。
