---
name: frontend-craft
description: 设计、改版或精修 Web 页面及局部界面时使用，覆盖分析平台、空间预约、专业工作台、数据新闻、品牌发布页与 3D 展陈。通过内置成品级厚母本、零依赖出版级图表积木与题材心智色卡，帮助多模态代理、Claude 桌面端会话及纯文本模型稳定做出高完成度、反模板、零 AI 科技味的前端页面。适用于“页面平庸、像学生管理系统、AI 科技味重、单屏堆叠显乱、配色不对味、中文难读”等请求；平台和核心流程依据不足时衔接 product-design。纯后端、仅改文案、PDF 与原生 App 不在此列。
metadata:
  version: "2.0.0"
---

# Frontend craft

做出高完成度前端最可靠的路径，不是从空白 `<style>` 靠抽象形容词瞎猜，而是**先认领最对口的成品级厚母本（`examples/`），直接继承其经过实机验证的空间骨架、顶层分视图、呼吸留白与出版级图表积木（`assets/kit/`），再彻底换入当前任务的真实对象、数据与交互**。85 分精良基底是下限；代表作质感靠**1 个紧扣内容的焦点主舞台或交互机制**立住，绝不靠堆砌卡片、炫光特效或模板外壳。

## 确定本次范围

项目里有开工确认单（`docs/briefs/`）或上游《空间与分视图蓝图》时，先读并直接沿用。先看清当前对象、核心判断、真实内容长度与允许调整范围；当前用户要求优先于技能默认，已认可的品牌与行为优先于母本起点。

新建平台、调整核心流程或跨页关系且依据不足时，衔接宿主可用的 `product-design` 先定《空间与分视图蓝图》；单页、局部面板或样式精修直接在本技能内完成。

## 工作过程

### 1. 一步路由：认领唯一厚母本与锁死色卡（严禁空白起手）

不要从零手搓“左蓝侧栏 + 4 张等宽白底 KPI 卡 + 搜索条 + CRUD 表”或“白底大字 + 3 张图标卖点卡”。先按下表选定 **1 个最匹配的厚母本**，**完整读取该目录的 `brief.md` 与 `index.html`**，直接继承它的布局网格、顶栏架构、字号阶梯与图表重绘方式：

| 这一页是 | 优先完整读取的厚母本（`examples/`） | 锁定题材色卡（[themes.css](assets/kit/themes.css)） | 关键防呆与补充积木 |
| --- | --- | --- | --- |
| 严肃数据、预算、财务或经营分析平台 | [analytical-console](examples/analytical-console/brief.md) · [源码](examples/analytical-console/index.html) | **`lab-crisp`**（冷白石板 + 深靛蓝，附哑光暗色切） | 顶层 3–4 个视图 Tab 分流，单屏只留 1 个主舞台；图表用 [charts.js](assets/kit/charts.js)；严禁 4 张 KPI 盒子与淡绿文创色 |
| 物理空间、工位、场馆或设备态势预约 | [spatial-floorplan](examples/spatial-floorplan/brief.md) · [源码](examples/spatial-floorplan/index.html) | **`mineral-mist`**（矿物青雾 + 实心白面 + 墨青） | 交互式 SVG 平面画布占 ≥60% 视口，点击原位联动右侧检查面板与 `<dialog>` 预约 |
| 音视频剪辑、多轨时间轴与批注工作台 | [timeline-workbench](examples/timeline-workbench/brief.md) · [源码](examples/timeline-workbench/index.html) | **`industrial-black`**（哑光工业黑 + 单一信号橙，附白图切） | 强制保留外圈 `1rem+` 呼吸留白与分栏缝隙，绝不贴死四边；零霓虹外发光 |
| 论文精读、长报告核对与条款批注 | [dual-pane-reader](examples/dual-pane-reader/brief.md) · [源码](examples/dual-pane-reader/index.html) | **`mist-warm`**（晨雾暖石 + 象牙稿纸 + 宋体） | 坚决双栏（35 字舒适正文 × `sticky` 同步批注），绝不硬拆拥挤三栏 |
| 消费硬件、桌面软件与温暖品牌发布页 | [framed-showcase](examples/framed-showcase/brief.md) · [源码](examples/framed-showcase/index.html) | **`mist-warm`**（暖象牙 + 衬线大字，附暮蓝皮肤） | 全幅框景首屏 + 四角轻 HUD + 场景氛围切换 + 非对称 Bento 实测曲线 |
| 精密硬件、机械、建筑与立体空间展示 | [spatial-3d-stage](examples/spatial-3d-stage/brief.md) · [源码](examples/spatial-3d-stage/index.html) | **默认瑞士冷白展台**（附暗室工业黑切换） | 100vh 相机轨 4 镜 + 轴向爆炸 + 钢轴对齐；书封/唱片等简单六面体另见 [gallery-3d](assets/starters/gallery-3d/index.html)；细节见 [3D 空间指南](references/3d-web-craft.md) |
| 当代数据新闻、地理图谱与交互原理长文 | [scrolly-atlas](examples/scrolly-atlas/brief.md) · [源码](examples/scrolly-atlas/index.html) | **`editorial-ink`**（纯白印报 + 2px 浓黑硬框 + 朱红/钴蓝） | 零 WebGL `sticky` 样本底墙滚动叙事 + 文内 60fps Canvas 物理模拟器，彻底跳出暖米纸同质化 |
| 单人高频派单队列 / 复杂设置表单 / 大规模图鉴检索 | [queue](assets/starters/queue/index.html) / [settings](assets/starters/settings/index.html) / [catalog](assets/starters/catalog/index.html) | 按题材选 `lab-crisp` 或 `mist-warm` | 高频队列第一屏必须直接露出多条待办，绝不用口号横幅压顶 |

完整母本导航见 [examples/README.md](examples/README.md)；独立局部招式见 [assets/moves/README.md](assets/moves/README.md)。

### 2. 写代码前，把 4 项决定写进页面开头注释

尽早装入真实或脱敏业务数据（含真实长度差异、异常态与边界值）。写代码前在主页面开头注释里写清四件事：

1. **选定母本与反模式红线**：认领哪 1 个 `examples/` 母本、档位（稳健精良 / 惊艳代表作），明确拒绝什么（如拒绝 4 等宽 KPI 卡、拒绝三栏杂乱、拒绝默认暗色）。
2. **顶层视图与唯一主舞台**：如果页面包含多类图表、试算与流水，说明顶层如何拆成 3–4 个视图 Tab，以及首屏最抓眼的主舞台画什么。
3. **锁定色卡、字族与素材边界**：说明从 [themes.css](assets/kit/themes.css) 选哪套皮肤、展示标题用无衬线还是衬线（跟题材走，**绝不把所有浅色页都做成暖米纸 + 宋体**）。若涉及摄影/艺术底图，遵守**表达边界闸门**：绝不用粗糙 2D 色斑或幼稚 SVG 假装自然摄影或精细版画；无真实图片条件时，走程序大气光影、精密几何/机理 Canvas、活体界面或印报排版路线。
4. **内容的形状怎么决定版式**：至少三条“因为……所以……”（写数据与任务里的具体事实，换题也能成立的空话不算）。

### 3. 明暗表面、题材心智与视觉纪律

- **绝大多数页面默认浅色打开**：系统、看板、阅读页、品牌落地页与建筑/文化展览一律默认浅色起步，把暗色做成右上角切换钮；只有音视频暗房或用户显式要求时才默认开深色。
- **色相必须贴合题材心智**：严肃科研/财务/经营分析平台锁死 `lab-crisp`（冷白石板 + 深靛蓝），绝不套淡绿文创色；当代数据新闻与建筑展用 `editorial-ink`（高反差纯白浓黑）；空间与环境用 `mineral-mist`；人文阅读与温暖硬件才用 `mist-warm`。更多搭配见 [配色方向](references/color-directions.md) 与 [当代标杆实测索引](references/exemplars.md)。
- **暗色严守三大原型与七条红线**：凡涉暗色必读 [深色模式与反 AI 科技感指南](references/dark-mode-craft.md)。**禁用**蓝紫赛博黑底 + 极光背景雾、点阵底叠毛玻璃、彩色霓虹外发光 `box-shadow`、亮色 1px 悬空描边、发光脉冲圆点、彩虹荧光标签墙。
- **3D 诚实选型**：书封、唱片等简单六面体用纯 CSS 3D；复杂建筑、硬件或机械体块用 [spatial-3d-stage](examples/spatial-3d-stage/brief.md) 的透视/Three.js PBR 方案或高精 SVG 轴测，绝不拿简陋 CSS 拼方块冒充精细 3D。

### 4. 用代表性内容完整落实（零外链自包含优先）

按所选母本的 `brief.md` 替换全部业务数据、交互状态与图标（图标成套画法见 [图标与示意图](references/icons-diagrams.md)，局部多控件组织见 [局部界面组织](references/local-interfaces.md)）。图表直接内联 [charts.js](assets/kit/charts.js) 的 `ResizeObserver` 按容器像素重绘逻辑，保证桌面与手机端永不缩字变形。交付单文件 HTML 时零外链 CDN 并附内联 SVG favicon。

### 5. 双通道质量验证（兼容本地浏览器与 Claude 桌面端 / Pi 盲写）

**通道 A · 无论有无浏览器，交付代码前必过《8 条纯代码数字硬栅栏》**（专治纯文本模型与无 Playwright 会话的盲写翻车）：
1. **单屏信息上限**：单个视图内主图表/主交互面板 ≤ 2 个；超过时必须拆进顶层 3–4 个视图 Tab，禁止把曲线、柱图、滑块与明细表堆死在同一屏。
2. **反学生管理界面**：严禁一排 4 张等宽白底 KPI 盒子配大表格；汇总指标改用单行竖线分隔 `metric-strip`，明细优先降级为独立 Tab 或右侧 `<dialog>` 抽屉。
3. **强制呼吸留白**：整页外框 `padding >= 1rem`，主区块间隙 `gap >= 0.85rem`；即便音视频/代码工作台也不贴死浏览器四边。
4. **图表永不缩字**：所有 SVG 图表按 `container.clientWidth` 动态重绘（`font-size >= 12`），严禁把宽 `viewBox` 硬塞进 390px 窄屏缩放。
5. **字体与对比度底线**：全部 `font-size` 用 `rem`（零 `px` 字号规则）、全页不同字号阶梯 ≤ 8 级；所有正文、次级灰字与实底按钮文字对比度 ≥ 4.5:1；全部按钮/标签/滑块 `min-height: 2.5rem`。
6. **现代 Web 工程基线**：`:root` 与 `<meta name="color-scheme">` 声明 `color-scheme`；带文字元素只用 `min-height` 不写死 `height`；对话框用 `<dialog>` + `showModal()`；`@media (forced-colors: active)` 补边框；动效尊重 `prefers-reduced-motion`。
7. **零廉价模板特征**：暗色表面 `box-shadow` 严禁含彩色霓虹发光值；中文页面严禁装饰性全大写英文眉标（如 `OVERVIEW / 总览`、`SYSTEM 01`）。
8. **真实闭环**：零 `NaN` / `undefined`、零破图、所有按钮/筛选/滑块/弹窗均真实驱动状态变化，数据账目横纵自洽。

**通道 B · 宿主有浏览器环境时，必跑实机检测并做二轮精修**：
运行 `node <skill>/scripts/pagecheck.mjs <页面>` 检查桌面/平板/手机/320px 四宽截图、强制颜色与深色截图，处理每一类报错；打开截图按 [看图与修订](references/review.md) 做至少一轮肉眼挑刺（25% 缩略看整体气质 + 100% 核对留白、对齐与中文字重）再收敛交付。

## 按需阅读

| 当前决策 | 阅读 |
| --- | --- |
| 7 套完整成品级厚母本与改装说明（**优先读这里**） | [examples/README.md](examples/README.md) |
| 零依赖题材锁死色卡与永不缩字 SVG 图表积木 | [assets/kit/README.md](assets/kit/README.md) · [themes.css](assets/kit/themes.css) · [charts.js](assets/kit/charts.js) |
| 可独立拆借的 6 个双皮肤局部单招 | [assets/moves/README.md](assets/moves/README.md) |
| 深色模式三大原型与反 AI 科技风七条红线 | [深色模式指南](references/dark-mode-craft.md) |
| 3D 空间交互网页：CSS 3D 与实机 PBR 相机轨避坑 | [3D 空间工艺指南](references/3d-web-craft.md) |
| 12 个当代标杆实测参数与选用原则 | [范例索引](references/exemplars.md) · [参考选用](references/reference-selection.md) |
| 内容取舍、局部多控件组织、布局与中文排版 | [内容编排](references/content.md) · [局部界面组织](references/local-interfaces.md) · [构图与布局](references/layout.md) · [中文排版](references/cjk-typography.md) |
| 视觉样式、成套图标画法、更多配色方向与场景说明 | [视觉样式](references/visual-style.md) · [图标与示意图](references/icons-diagrams.md) · [配色方向](references/color-directions.md) · [场景](references/scenarios.md) |
| 传统队列/设置/图鉴起步样例与实机检查脚本 | [起步样例](assets/starters/) · `scripts/pagecheck.mjs` · [看图与修订](references/review.md) |

## 交付

写明选用的厚母本与色卡、开头注释四项决定、实际实现的交互与数据闭环、通道 A 八条硬栅栏或通道 B `pagecheck.mjs` 的核验结果，以及未验证项。运行技能只保留执行所需规则与资产，评测记录留在维护目录。
