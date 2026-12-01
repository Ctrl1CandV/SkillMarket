# 范例索引

本索引用于按任务选择参考，不是行业模板菜单。实际查看方式和状态含义见[参考选用](reference-selection.md)；可检索条目在[exemplar-index.json](exemplar-index.json)。

Tufte CSS、Tabler、PhotoSwipe 与 Wikipedia 的六个原始页面状态已实际采集并逐张查看，标为 `verified_visual`。Oil UI 条目仍为 `candidate`；其旧版页面及画面再分发范围尚未确认。Linear、Carbon 与 Letterform 的方法资料保持 `documented`。可运行的原创候选另见[样式样张](style-samples.md)。

2026-10-29 增补的局部界面来源均为 `documented`：已核对官方文字与图像入口，没有实际看图、产品操作或本地截图包。按下表选择当前需要的关系，不默认加载全部来源。

## 已核验的本地画面

| 原始页面与本地图 | 实际观察的关系 | 迁移边界 |
| --- | --- | --- |
| [Tufte CSS 旁注章节](https://edwardtufte.github.io/tufte-css/#sidenotes) · [完整视口](../assets/references/tufte-css/desktop.jpg) | 连续正文、较小编号旁注、标题与代码保持同一阅读面 | 英文及一条短旁注，不能证明长 AI 解读或完整证据核验；中文和窄屏需另作判断 |
| [Wikipedia 正文引用](https://en.wikipedia.org/wiki/Attention_Is_All_You_Need#Attention_with_seq2seq) · [完整视口](../assets/references/wikipedia-attention/body-citation.jpg) | 连续正文中的轻量 [21] 编号连接具体来源 | 英文百科的来源定位，不代表已核验科学结论，也没有验证长 AI 解读 |
| [Wikipedia 来源定位](https://en.wikipedia.org/wiki/Attention_Is_All_You_Need#cite_note-:22-23) · [完整视口](../assets/references/wikipedia-attention/source-location.jpg) | 实际点击正文 [21] 后对应书目高亮；第一个回链实际回到第一次引用 | 返回目标贴近视口顶边，迁移时应保留上下文；不照搬三栏、书目双栏或英文尺度 |
| [Tabler DataTables](https://preview.tabler.io/datatables.html#content) · [完整视口](../assets/references/tabler/desktop.jpg) | 实际执行 Name 升序；连续表格、列对齐、低权重分隔与进度强调支撑密集比较 | 锚点已滚过站点导航；只验证排序，长中文、筛选、错误和窄屏尚未验证 |
| [PhotoSwipe 官方画廊](https://photoswipe.com/) · [完整视口](../assets/references/photoswipe/gallery.jpg) | 大竖图与四张横图分配观看次序，细缝、标题及署名衬托照片 | 组件展示页，非完整档案产品；预览裁切不能替代原图查看 |
| [PhotoSwipe 第一图灯箱](https://photoswipe.com/) · [完整视口](../assets/references/photoswipe/lightbox.jpg) | 实际打开第一图；保留照片比例，外围轻量控件与暗背景突出内容 | 与画廊属同一来源；只验证打开，不据此声称已全面测试灯箱行为 |

六图采集于 2026-10-26，CSS 视口均经 DOM 核对为 1440×1000；截图工具保存的原始 JPEG 均为 1425×990，未经改图。Tufte CSS、Tabler、PhotoSwipe、Wikipedia 是四个独立发布主体。前三者的完整 MIT 文本随图保留；Wikipedia 文字的 CC BY-SA 4.0、作者历史、标识使用及截图范围见 [Wikipedia 归属说明](../assets/references/wikipedia-attention/ATTRIBUTION.md)。摄影授权单独见 [PhotoSwipe 归属与素材范围](../assets/references/photoswipe/ATTRIBUTION.md)。机器索引含具体来源、状态、方法与观察限制。Tufte 只补充阅读与短旁注关系，证据来源定位由 Wikipedia 的两个状态支持。

## 当代标杆拆解索引（四条轨道实测参数）

以下 12 个当代标杆于 2026-12-01 通过真实浏览器多屏渲染与 DOM 样式实测拆解（`documented` 状态，不随技能再分发第三方商业站点截图）。按轨道选 1 个作为空间骨架与物理质感参照，再配合对应单招（[moves/](../assets/moves/README.md)）与表面配方（[surfaces.css](../assets/recipes/surfaces.css)）落地，严禁照搬原站题材与文案。

| 轨道 | 标杆站点（实测来源） | 实测关键参数（底色 / 标题尺度 / 材质机制） | 核心可借用机制与本地单招 | 什么时候不要用 |
| --- | --- | --- | --- | --- |
| **落地页与展示** | [Daylight Computer](https://daylightcomputer.com/) | 底 `#faf5f2`、墨 `#17190f`、琥珀 `#ff9d00`；H1 `60px` 轻字重 `300` 紧字距 `-4.2px`；`blur(16px)` 四角 HUD + 4 段 `sticky` 时辰转场 | 全幅框景首屏 + 四角浮层 HUD + 滚轮时辰光影：[framed-hud-hero.html](../assets/moves/framed-hud-hero.html) | 缺少高质量摄影或生成底图时（切勿用纯色圆斑假装摄影）；高频录入工作台 |
| **落地页与展示** | [basement.studio](https://basement.studio/) | 底 `#000`、字 `#fff`；H1 `87px` `w=600` 紧字距 `-3.48px` 行高 `0.90`；`4px` 锐利圆角 + `1px` 细线网格 + Canvas 像素显影 | 零 AI 味的硬核工业暗色 + Canvas 2D 像素显影入场：[pixel-reveal-grid.html](../assets/moves/pixel-reveal-grid.html) | 政务、医疗等严肃录入表单；必须尊重 `prefers-reduced-motion` |
| **落地页与展示** | [Apple MacBook Air 中文](https://www.apple.com.cn/macbook-air/) | 纯白 `#fff` + 深炭 `#1d1d1f`；中文正文 `17px / 1.55`；不对称大圆角 Bento 规格网格与短句中文大字节奏 | 中文短句节奏、大字 Bento 卡片与干净胶囊切控：[landing 起步样例](../assets/starters/landing/index.html) | 缺乏明确核心卖点或超密集监控看板 |
| **业务系统与看板** | [Mercury](https://mercury.com/) | 柔和多层投影与大呼吸空间；H1 `~49px` `w=480`；首屏单一活体财务焦点界面，告别“左栏+4卡+CRUD表” | 反学生管理系统的居中活体控制台与单焦主曲线：[anti-crud-console.html](../assets/moves/anti-crud-console.html) | 单人高频一秒一条的纯派单队列（该场景走 [queue](../assets/starters/queue/index.html)） |
| **业务系统与看板** | [Stripe](https://stripe.com/en-us) | H1 `44px` `w=300` `-0.88px`；带色相多层柔影 `rgba(50,50,93,0.22)`；左步进规则与右活体微界面联动 | 规则滑块/步骤控制器实时驱动右侧真实业务视图变化：[anti-crud-console.html](../assets/moves/anti-crud-console.html) | 无实时联动因果的静态报表 |
| **高频工具与工作台** | [Zed](https://zed.dev/) | 燕麦暖纸中性底 + 深石板墨字；H1 `44.8px` 轻字重 `340` 衬线；衬线标题 / 无衬线 UI / 等宽标签三元分工 + 微凹触感按钮 | 不靠特效的“素而高级”暖纸编辑风与精简双栏工作台：[surfaces.css](../assets/recipes/surfaces.css) (`mist-warm`) | 需要强视觉冲击的活动宣传页；注意勿把所有浅色页都做成暖纸宋体 |
| **高频工具与工作台** | [Craft](https://www.craft.do/) | 暖象牙底 `#fcf9f7` + 墨黑 `#030302`；H1 `66px` `w=400` `-1.98px`；三层大气扩散柔影与 `20–26px` 温润大圆角 | 柔化生硬灰框线的多层扩散投影与消费级精致触感：[surfaces.css](../assets/recipes/surfaces.css) (`mist-warm`) | 超紧凑工程参数表或高密度日志台 |
| **高频工具与工作台** | [Raycast](https://www.raycast.com/) | 深墨 `#07080a` + `rgba(255,255,255,0.08)` 发丝边 + `inset 0 1px 1px rgba(255,255,255,0.15)` 顶边高光 + 克制单向局部光场 | 键盘优先命令台与有物理高光的暗色窗口（注意严守 [暗色规范](dark-mode-craft.md)，绝不滑向霓虹发光） | 长时间连续阅读长文或常规业务后台 |
| **深度阅读与图鉴** | [Stripe Press](https://press.stripe.com/) | 深梅底 `rgb(41,36,50)` + 暖金发丝/点线 `rgba(219,200,149,0.45)`；纯 CSS 6 面体 3D 书封 + 滚轮切幕与氛围色渐变 | 纯 CSS `preserve-3d` 实体展台 + 顶部标题轨 + 典藏暗/石膏浅双皮：[css-3d-showcase.html](../assets/moves/css-3d-showcase.html) | 超过 30 条需要多条件快速过滤排序的表格型目录 |
| **深度阅读与图鉴** | [The Pudding · WNBA](https://pudding.cool/2026/11/wnba-politics/) | 暖新闻纸 `#fcfaf7` + 墨黑框线 `1.6px solid #222`；H1 `45.4px` `w=500`；零 WebGL 的 `sticky` 低透明度底墙 + 滚动弹出叙事浮卡 | 零 WebGL 做出沉浸式数据叙事与图谱长文：[scrolly-evidence-wall.html](../assets/moves/scrolly-evidence-wall.html) | 纯 API 速查手册或高频 `Ctrl+F` 检索文档 |
| **深度阅读与图鉴** | [Mechanical Watch](https://ciechanow.ski/mechanical-watch/) | 浅灰纸面 `#f8f8f8` + 炭灰正文 `#444`；`640–720px` 舒适单栏阅读宽度；文内直接嵌入 60fps 滑块联动机理图 | 把枯燥原理长文激活为文内可把玩的实时 Canvas 机理模型：[inline-mechanism-widget.html](../assets/moves/inline-mechanism-widget.html) | 对象没有明确物理或数学因果参数时不要硬造控件 |
| **深度阅读与图鉴** | [Anthropic Research](https://www.anthropic.com/research) | 暖米纸 `#faf9f5` + 暖墨 `#141413`；极克制衬线/无衬线学术排版 + 清晰研究目录层级，零三栏杂乱 | 学术发布、研究博客与长文目录的冷静纸面节奏：[editorial 起步样例](../assets/starters/editorial/index.html) | 需要强交互动效或复杂工作流操作的工具页 |

## 优先按关系选

| 条目 | 适合研究的关系 | 使用边界 |
| --- | --- | --- |
| [Oil UI reader](https://ui.oiloil.org/works/reader/live/index.html) | 连续正文、页边批注与阅读工具的分工 | 不把深底、宋体、书签丝带当成阅读页必选样式 |
| [Oil UI minutes](https://ui.oiloil.org/works/minutes/live/index.html) | 整理结果与原始依据互相定位 | 真实依据更长或需跨段核对时重定空间与定位方式 |
| [Oil UI mail](https://ui.oiloil.org/works/mail/live/index.html) | 对象列表、选中关系、阅读与回复工作区 | 不把三栏和橙色强调当作工具页通用答案 |
| [Linear 界面改版说明](https://linear.app/now/behind-the-latest-design-refresh) | 丰富信息中的任务主次、导航与主要工作区权重 | 参考其判断及官方画面，不假装查看了登录后的全部产品 |
| [Carbon 排版策略](https://www.carbondesignsystem.com/building-blocks/foundations/typography/style-strategies) | 同一产品中不同区域的文字尺度和表达节奏 | 不直接移植 IBM 的字族、字号或身份 |
| [Carbon 网格](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview) | 看更多条目与看每条更多内容的空间选择 | 网格数值属于原设计系统；这里只学习布局决策 |
| [Letterform Archive 档案设计](https://letterformarchive.org/news/designing-the-online-archive/) | 素材原貌、检索与档案内容的关系 | 不把作品图像丰富度当作所有工具都需要大图的证据 |
| [Oil UI folio](https://ui.oiloil.org/works/folio/live/index.html) | 作品比例、观看顺序和文字辅助关系 | 无真实作品素材时不能只复制空网格证明设计成立 |

## 局部信息、动作与状态

同样包含十多项内容的区域，可能需要配置作用域、共同查看或分步提交等不同关系。先匹配内容形态、动作后果与容器条件，再选来源；组件规范辅助组织，不替代完整产品画面。

| 关系与来源（2026-10-29 文档核验） | 适合研究的组合 | 迁移边界 |
| --- | --- | --- |
| [Open WebUI 连接](https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-openai-compatible/) | 连接列表到编辑窗口；地址、凭据、模型、启停与验证/保存归属同一连接 | 供应商特例及模型发现行为不可照搬；不是所有配置均应常驻 |
| [Dify 模型供应商](https://docs.dify.ai/en/cloud/use-dify/workspace/model-providers) | 供应商共享凭据、单模型凭据、默认模型分层组织 | 没有相应能力时不引入插件、计费或负载均衡层次 |
| [Bruno 继承身份验证](https://docs.usebruno.com/auth/overview) | 有效值、只读状态、来源说明与编辑来源入口同处一个局部区域 | 查看来源不改变继承模式；无继承关系时无需套层级 |
| [VS Code 设置编辑器](https://code.visualstudio.com/docs/configure/settings) | 分类与搜索、作用域、多类输入、改动标记和单项重置共同工作 | 即时生效与提交草稿不同；不复制全部作用域或默认窗口形态 |
| [GitHub PR 审查](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/reviewing-proposed-changes-in-a-pull-request) | 背景链接、逐文件内容、查看进度、待提交评论与最终决定分工 | 只学习局部状态与整体动作关系，不把 diff、折叠或审查机制套给其他业务 |
| [Readwise 文档会话](https://docs.readwise.io/reader/guides/ghostreader/chat) | 主体阅读与会话；选段材料、模型选择、保存回答依附各自操作 | 单文档与全库模式分开判断；未验证长回答、焦点或返回位置 |
| [Zotero 阅读与笔记](https://www.zotero.org/support/pdf_reader) | 正文、注释列表、可编辑笔记及返回来源的关联 | PDF 注释不等于长会话；不预设三栏比例 |
| [Carbon 表单](https://www.carbondesignsystem.com/building-blocks/core/patterns/forms) | 相关字段、组间距、标签与完整动作区；容器内通栏动作组是一种选择 | 贴边、顺序和尺寸属于其系统，不作为通用按钮规范 |
| [Primer 对话框](https://primer.style/product/components/dialog/guidelines/) | 筛选区、滚动主体与右对齐动作页脚；适合有明确结束点的任务 | 不能把整页强塞进弹窗；与 Carbon 是不同整体方案，不逐控件拼贴 |
| [Fluent 抽屉](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) | 并置或覆盖的选择、局部与整体错误、受影响区域的恢复 | 短辅助任务的步数和遮罩建议不直接限制长内容 |

这些条目记录的是来源明确描述的关系；中文长标签、真实数量、组合错误与窗口变化仍需在当前工程验证。图像使用条件尚未核实，不随技能分发外部图片。

## 已有描述与方法依据

### 连续阅读与旁注

reader 的已有说明体现了正文与批注的分工：正文保持连续，旁注通过位置和颜色与正文关联。借鉴前先核对原页面当前画面；当前项目可能是 PDF、长回答或可编辑文档，版心、工具与注释密度都需重新判断。

### 结论与原始依据

minutes 的已有说明使用对应编号连接摘要与转写。可借鉴的是整理内容可追溯，而不是所有证据都要常驻一整栏。以实际的段落长度、引用密度与核查任务决定共同可见的范围。

### 密集工作界面的权重

Linear 官方改版说明讨论在保留信息密度的同时，让导航等支持元素退后、主要工作内容保持突出。该文章包含可核对的前后画面；只继承已经查看并解释清楚的关系，不从一张宣传裁图推断完整交互。

### 文字、网格与作品

Carbon 的资料可以帮助判断同一系统里哪些区域紧凑、哪些需要更舒展的阅读。档案与作品类案例则适合观察素材比例和观看顺序。它们与工具界面的任务不同，选择时核对可用素材、真实文本和交互范围。

## 增补方式

先补足当前任务需要的覆盖，不按数量囤图。一个有完整视口、必要细部、任务状态和迁移说明的案例，比多个只剩小缩略图的网页更有用。将截图与来源信息核实后再更新索引状态；只有文字核验的条目保持 `documented`。

参考库保持来源和表达的多样性，不让一种图库、同一浅色骨架或一个品牌占据全部默认起点。运行任务只加载选中的少量条目。采集与评测记录留在仓库维护目录，技能内保留使用这些参考所需的简短信息与资产。
