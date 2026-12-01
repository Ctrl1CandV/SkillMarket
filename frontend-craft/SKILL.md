---
name: frontend-craft
description: 设计、改版或精修 Web 页面及局部界面时使用，覆盖工具、阅读、数据、内容展示与落地页。依据真实任务和内容，选用可见参考与实测单招，完成整体构图、局部信息与控件组织、文字系统、明暗表面材质、素材边界、响应式和交互，并查看实际结果。适用于“页面不好看、像学生管理系统、AI 科技味太重、窗口信息和功能散乱、主次不明、像套模板、中文难读、操作时画面混乱”等请求；平台和核心流程依据不足时衔接 product-design。纯后端、仅改文案、PDF 与原生 App 不在此列。
metadata:
  version: "1.0.1"
---

# Frontend craft

让内容、空间结构、表面材质与交互共同成立。用户的任务决定哪些关系需要被看见；字体分工、表面明暗、焦段节奏、真实素材与克制机制让这些关系成为完整作品。清晰的 85 分精良基底是下限；需要“让人停住”的代表作页面，靠**一个与内容紧扣的焦点舞台或交互机制**立住，而不是靠堆砌特效、霓虹发光或模板卡片。

## 确定本次范围

项目里有开工确认单（`docs/briefs/`，由 dev-kickoff 写成）时，先读它：其中已定的审美参考、展示要求与验收条目直接沿用。先读用户要求、真实内容、现有界面和项目约定，识别当前对象、要完成的判断或操作、需要共同可见的内容、已认可的视觉关系与允许调整的范围。当前用户要求优先于项目默认；已认可的品牌与行为优先于本技能起点，偶然形成的 CSS 不自动成为品牌。

新建平台、调整核心流程或跨页关系且依据不足时，衔接宿主可用的 `product-design` 先定核心空间原型；已有依据足够则直接设计。区分结构工作与样式精修：精修保留内容语义、主要信息关系与锁定结构；若问题必须靠改变主要分区或阅读顺序解决，先说明属于结构调整再动手。卡片、侧栏或窗口的局部重排，在任务依据足够时直接在本技能内完成。

## 工作过程

### 1. 认出页面类别与工艺档位

类别决定尺度、密度、颜色归属与起步样例；工艺档位决定是守住稳健高效的 85 分精良基底，还是在基底之上投入 1 个焦点机制冲击代表作质感。

| 这一页是 | 读它的人在做什么 | 最大字 : 正文 | 颜色给谁 | 最常见的错 | 起步样例与常用单招 |
| --- | --- | --- | --- | --- | --- |
| 一个人高频处理的队列、工作台 | 找到一条、处理一条，手眼都很忙 | 约 2.5 倍（远看视图可到 6 倍） | 容易出错、必须被看见的那一样 | 顶部口号压住待处理项；成排实心彩钮；三栏塞满互挤 | [workbench](assets/starters/workbench/index.html) / [queue](assets/starters/queue/index.html) |
| 多人各自来用的系统：平台、预约、财务、内部工具 | 找自己的东西、做判断、办一件事 | 约 2.5–3 倍 | 品牌色给框架与主操作；状态另用一两种克制色 | **“学生管理界面”**（左蓝栏 + 4 张等宽白底 KPI 卡 + 搜索条 + CRUD 表）；或过素像线框稿 | [system](assets/starters/system/index.html) · 反 CRUD 单招 [anti-crud-console](assets/moves/anti-crud-console.html) |
| 数据看板 | 自己分析，反复来看 | 约 2.5 倍 | 数据系列；基线用中性灰 | 替读者下结论；线条贴框；荧光发光图表 | [dashboard](assets/starters/dashboard/index.html) |
| 设置与表单 | 改几项，想知道改完会怎样 | 约 2 倍 | 当前选中与可操作控件 | 一墙开关；看不出依赖；不知道保存没有 | [settings](assets/starters/settings/index.html) |
| 图鉴、目录、检索 | 按样子或名字找东西 | 约 3 倍 | 藏品本身，界面不抢色 | 筛选项全是术语；筛到 0 条才知走错；搜不到俗名 | [catalog](assets/starters/catalog/index.html) |
| 深度阅读、交互长文、研究发布 | 从头读到尾，偶查注释或验证原理 | 约 2.5–3.5 倍 | 链接、证据高亮与图内数据 | 行宽过长；三栏杂乱；纯文字墙缺少可验证图示 | [editorial](assets/starters/editorial/index.html) · [scrolly-evidence-wall](assets/moves/scrolly-evidence-wall.html) / [inline-mechanism-widget](assets/moves/inline-mechanism-widget.html) |
| 品牌落地页、产品发布、活动页 | 第一次来，决定要不要深入了解 | 4–7 倍以上 | 1–2 个主色与底色轮换，越少越有辨识度 | 主视觉只是装饰；“居中大字 + 三张圆角卖点卡”套模板；暗底滥用蓝紫极光 | [landing](assets/starters/landing/index.html) · [framed-hud-hero](assets/moves/framed-hud-hero.html) / [pixel-reveal-grid](assets/moves/pixel-reveal-grid.html) |
| 作品、书目、器物与艺术展示 | 观看、品味、切换比较 | 视作品定 | 作品本身与克制细线 | 一屏堆 12 张等大缩略图；页面控件喧宾夺主；用荧光线框假装高级 3D | [gallery-3d](assets/starters/gallery-3d/index.html) · [css-3d-showcase](assets/moves/css-3d-showcase.html) / [3D 空间指南](references/3d-web-craft.md) |

**两档工艺分级**：
- **稳健精良档**（工具、业务系统、表单、高频队列默认）：暖调/晨雾浅色基底 + 清晰字族分工 + 贴合内容的图标/示意图 + 实机零缺陷。
- **惊艳代表作档**（品牌落地页、深度交互长文、作品展台，或用户明确要求出彩/惊艳时）：在 85 分精良基底上，从[单招库](assets/moves/README.md)与[当代标杆拆解](references/exemplars.md)里挑选 **1 个（最多 2 个）** 与题材强绑定的焦点舞台或交互演进机制，绝不叠加互抢焦点的杂烩特效。

任务里每一页先定类别与档位。有起步样例的类别，**打开对应 `index.html` 读完开头注释与结构再改造成真实内容**；只看目录不算。各场景展开说明见[场景](references/scenarios.md)。

### 2. 写代码前，把 4 项视觉总监决定写进开头注释

尽早使用真实或脱敏内容；同一区域信息与功能混杂时先读[局部界面组织](references/local-interfaces.md)与[内容编排](references/content.md)。写代码之前，在每一页（多页系统写在主页面）开头注释里写清四件事：

1. **页面类别、工艺档位与红线**：谁在什么时候用它；所以不要什么（例如明确拒绝“左栏 + 四张等宽 KPI 卡 + 静态表格”或“三栏均分”）。
2. **焦点舞台与拆借来源**：本页最抓眼的主体是什么；从[范例索引](references/exemplars.md)或[单招库](assets/moves/README.md)借用哪 1 个空间或交互机制；若涉及摄影、艺术底图或复杂插画，确认是否通过**表达边界闸门**（见下）。
3. **表面配方、字族分工与明暗选择**：从[表面配方](assets/recipes/surfaces.css)选哪套底色与层级（工具与业务系统**默认浅色**；凡用深色必须先读[深色模式与反 AI 科技感指南](references/dark-mode-craft.md)，明确锁定 `warm-charcoal` / `exhibition-dark` / `industrial-black` 三种原型之一），并说明展示衬线、正文无衬线与等宽数字（`tabular-nums`）各管什么、图标与示意图画在哪里（画法见[图标与示意图](references/icons-diagrams.md)）。
4. **内容的形状怎么决定版式**：至少三条“因为……所以……”。“因为”后面写具体数据或任务事实，“所以”后面写具体空间与控件做法。换个题目也能成立的空话（“简洁大气”“层次分明”）不算。

### 3. 选择标杆、单招并守住表达边界

从起步样例和[单招库](assets/moves/README.md)出发，借用**空间骨架、物理质感与交互节奏**，严禁照搬原样例的题材文案与固定配色。需要拓展视野或寻找特定关系时，读[参考选用](references/reference-selection.md)与[范例索引](references/exemplars.md)（含 12 个四轨道当代标杆实测参数）；需要系统化配色参考时读[配色方向与模板](references/color-directions.md)。用可用的图像或浏览器能力查看实际画面，文件路径与文字描述不等于看过图。

**表达边界闸门（代码 vs 真实视觉素材）**：
- 绝不用粗糙的 2D Canvas 色斑、渐变圆或极简几何 SVG 假装自然摄影、油画、人物肖像或精细版画——糊弄人的手绘底图会瞬间毁掉整页质感。
- 需要高质量摄影、自然光影或艺术封面时，优先使用真实素材，或调用宿主可用的图像生成能力准备真实资产；缺少真实图像条件时，主动转向纯排版编辑风（Zed / Anthropic Research）、活体界面展示（Mercury / Stripe）、纯 HTML 证据叙事（Pudding）或实时物理/几何机理图（Ciechanowski）。

### 4. 联合决定构图、材质与明暗

先让主要内容达到舒适的观看、阅读或操作尺寸，再分配导航与辅助区域；不平均用力，保证视觉焦点清晰。字号、字族、底调、邻接面、阴影与边界在同一画面里联动决策：

- **浅色默认优先且色相贴合题材心智**：绝大多数系统、看板、阅读页与展览落地页都应**默认浅色打开**（双主题把深色作为可选切换，仅音视频暗房或用户指定时默认暗色）。按题材在[surfaces.css](assets/recipes/surfaces.css)四种浅色家族与[配色方向](references/color-directions.md)里精准选色：严肃数据与财务分析平台用 `lab-crisp` 冷白石板 + 深蓝/深灰，数据新闻与当代展陈用 `editorial-ink` 纯白硬框，空间/环保/生活类用 `mineral-mist`，人文与有机品牌才用 `mist-warm` 暖石。避免既把所有浅色页做成“暖米纸 + 宋体”，也避免给严肃分析平台套文创淡绿。
- **高频工作台与分析平台都要保留白、分视图去乱**：高频编辑/音频工作台也必须在视口外围与区块间保留清晰呼吸留白（外边距 ≥ `12–20px`、区块间距 ≥ `12–16px`），切忌贴死四边塞满零空隙；严肃分析平台不要把所有图表、模拟滑块与台账全堆在单一首屏，保留清晰的顶层分视图导航栏（3–4 个视图切换），每屏只突出 1 个主分析舞台。
- **暗色严守三大原型与七条红线**：做深色必须读[深色模式与反 AI 科技感指南](references/dark-mode-craft.md)。**禁用**蓝紫赛博黑底 + 极光背景雾、点阵底叠毛玻璃、彩色霓虹外发光阴影、亮色 1px 浮窗描边、发光脉冲圆点、彩虹荧光胶囊墙。
- **字族分工跟随题材，拒绝千篇一律**：根据题材决定主标题走衬线（出版/人文/温暖展示）还是无衬线（工程/硬核硬件/当代杂志），正文保持清爽无衬线或长文宋体，编号/金额/参数用等宽字体并开 `font-variant-numeric: tabular-nums`。避免全页默认微软雅黑平铺，也避免不管什么题材都强行套宋体。细节见[构图与布局](references/layout.md)、[视觉样式](references/visual-style.md)、[中文排版](references/cjk-typography.md)。

### 5. 用代表性内容落实，再完成范围

先在目标工程里把代表性核心页面与关键状态做透：长文本、真实数量差异、图表曲线、加载/空态/出错与焦点连续都放进实际画面。动手前落实以下平台工程底线（检查脚本量不出部分项，事后返工成本高）：

- **对话框与浮层**：对话框用 `<dialog>` + `showModal()`，不可撤回确认框将 `autofocus` 放在安全按钮上；菜单、提示用 `popover`；一组操作按钮不滥用 `role="menu"`。
- **表单**：格式说明写在输入框**上方**并用 `aria-describedby` 关联；离开输入框才报错、改对即消并同步 `aria-invalid`；提交失败焦点移到首个错误；本人信息写规范 `autocomplete`，代填才写 `off`。
- **深浅色与强制颜色**：在 `:root` 与 `<meta name="color-scheme">` 声明 `color-scheme`（支持深色写 `light dark`）；仅靠颜色区分的选中/出错状态在 `@media (forced-colors: active)` 补轮廓或边框。
- **尺度与动效**：字号一律用 `rem`；带文字的容器用 `min-height` / `min-block-size` 而不写死高度；装饰或显影动效必须尊重 `@media (prefers-reduced-motion: reduce)`。

### 6. 实机看图、硬核检测与润色修订

有浏览器环境时，每一页运行 `node <skill>/scripts/pagecheck.mjs <页面>`。它会在桌面、平板、手机与 320px 四种宽度截图并量化问题：横向溢出、脚本报错、`NaN`/`undefined` 断裂值、文字压叠、字号过小（含缩放 SVG）、对比度不足、标点行首、一字一行、移动端小点按区、字号阶梯过多、放大间距后溢出（WCAG 1.4.12）、`px` 字号、缺 `color-scheme`、中文页装饰性全大写英文眉标，以及**暗色彩色霓虹外发光**预警；并额外保存强制颜色与深色模式截图。**报告里每一类问题都要处理：改掉，或在交付说明里写明保留理由。** 专属业务流程检查从 `scripts/flow-template.mjs` 改写。

打开每一张截图做两轮肉眼挑刺（不要只看脚本数字通过）：
1. **远看整体气质（缩到 25% 宽度）**：像不像为这件事做完的成品？有没有滑向“学生管理界面”或“廉价 AI 科技模板”？若选了代表作档，首屏有没有一个能让人停住的焦点主体？
2. **并排对照与细节润色**：与选定标杆/单招核对主次比例、留白节奏、中文字重断行与边界质感；若含深色模式，逐条过[暗色 30 秒自检](references/dark-mode-craft.md#3-暗色交付前-30-秒自检)。每修一处都重新截多宽复看，避免修桌面带坏手机。细节见[看图与修订](references/review.md)。

## 内容与操作的底线

正文、导语、叙述与依据按用途编排；辅助说明只在帮助选择、输入、理解或恢复时出现，功能性重复不必机械删除（见[内容编排](references/content.md)）。保存、连接、收费与数据去向以真实能力表达；示例数据标明身份，绝不伪造评测、评价、统计或功能。素材、字体与代码遵守来源授权。

## 按需阅读

| 当前决策 | 阅读 |
| --- | --- |
| 内容关系、判断路径、信息取舍 | [内容编排](references/content.md) |
| 卡片、面板或窗口中的多信息、多功能组织 | [局部界面组织](references/local-interfaces.md) |
| 整体空间、密度、滚动与窗口变化 | [构图与布局](references/layout.md) |
| 字体、颜色、素材与表面如何共同成立 | [视觉样式](references/visual-style.md) |
| 深色模式选型、三种原型与反 AI 科技风七条红线 | [深色模式指南](references/dark-mode-craft.md) |
| 开箱即用的浅/暗表面材质与字族 CSS 变量配方 | [surfaces.css](assets/recipes/surfaces.css) |
| 可独立拆借的 6 个实测交互/视觉单招 | [单招库索引](assets/moves/README.md) |
| 3D 空间交互网页：CSS 3D 与 PBR 相机轨、爆炸微距避坑 | [3D 空间工艺指南](references/3d-web-craft.md) |
| 图标与示意图语气及成套画法 | [图标与示意图](references/icons-diagrams.md) |
| 中文字形、混排、断行与回退 | [中文排版](references/cjk-typography.md) |
| 选用标杆与 12 个当代标杆实测参数 | [参考选用](references/reference-selection.md) · [范例索引](references/exemplars.md) |
| 原创样张与更多配色模板 | [样式样张](references/style-samples.md) · [配色方向与模板](references/color-directions.md) |
| 各类页面的展开说明与完整起步样例（8 类齐备） | [场景](references/scenarios.md) · [起步样例](assets/starters/) |
| 四宽截图检测脚本与业务流检查模板 | `scripts/pagecheck.mjs` · `scripts/flow-template.mjs` |
| 实现后看图诊断与修订流程 | [看图与修订](references/review.md) |

## 交付

说明每一页认作哪一类与档位、从哪个样例/单招与表面配方起步、开头注释的四项决定、实际查看的画面与交互、`pagecheck.mjs` 最后一次结果与保留理由，以及未验证部分。制作记录与评测留在项目维护材料；运行技能仅保留执行所需规则、参考与资产。
