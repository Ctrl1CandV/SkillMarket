# 标杆站点的实测参数

十二个公开站点在浏览器里量到的底色、标题尺度和材质做法。用来校准“做足”到什么程度：标题可以多大、字重可以多轻、字距可以收多紧、一处材质做到几层。数值描述的是原站，不是新页面的参数；借的是关系，颜色和版式按本次题材另定。带链接的做法在[单招库](../assets/moves/README.md)里有可以打开的实现。

| 类型 | 站点 | 实测参数（底色 / 标题尺度 / 材质） | 可以借的做法 | 什么时候不要用 |
| --- | --- | --- | --- | --- |
| 落地页与展示 | [Daylight Computer](https://daylightcomputer.com/) | 底 `#faf5f2`、墨 `#17190f`、琥珀 `#ff9d00`；H1 `60px` 轻字重 `300` 紧字距 `-4.2px`；`blur(16px)` 四角 HUD + 4 段 `sticky` 时辰转场 | 全幅框景首屏 + 四角浮层 HUD + 滚轮时辰光影：[framed-hud-hero.html](../assets/moves/framed-hud-hero.html) | 缺少能说明光线和材质的影像时；高频录入工作台 |
| 落地页与展示 | [basement.studio](https://basement.studio/) | 底 `#000`、字 `#fff`；H1 `87px` `w=600` 紧字距 `-3.48px` 行高 `0.90`；`4px` 锐利圆角 + `1px` 细线网格 + Canvas 像素显影 | 用 Canvas 2D 让图像逐步显现：[pixel-reveal-grid.html](../assets/moves/pixel-reveal-grid.html) | 需要立即读图时直接显示；减少动态效果时跳过动画 |
| 落地页与展示 | [Apple MacBook Air 中文](https://www.apple.com.cn/macbook-air/) | 纯白 `#fff` + 深炭 `#1d1d1f`；中文正文 `17px / 1.55`；不对称大圆角 Bento 规格网格与短句中文大字节奏 | 中文短句节奏、大字 Bento 卡片与干净胶囊切控 | 缺乏明确核心卖点或超密集监控看板 |
| 业务系统与看板 | [Mercury](https://mercury.com/) | 柔和多层投影与大呼吸空间；H1 `~49px` `w=480`；财务视图突出当前判断所需的数据 | 观察决策条件与图表怎样关联：[anti-crud-console.html](../assets/moves/anti-crud-console.html) | 单人高频一秒一条的纯派单队列 |
| 业务系统与看板 | [Stripe](https://stripe.com/en-us) | H1 `44px` `w=300` `-0.88px`；带色相多层柔影 `rgba(50,50,93,0.22)`；左步进规则与右活体微界面联动 | 规则滑块/步骤控制器实时驱动右侧真实业务视图变化：[anti-crud-console.html](../assets/moves/anti-crud-console.html) | 无实时联动因果的静态报表 |
| 高频工具与工作台 | [Zed](https://zed.dev/) | 燕麦暖纸中性底 + 深石板墨字；H1 `44.8px` 轻字重 `340` 衬线；衬线标题 / 无衬线 UI / 等宽标签三元分工 + 微凹触感按钮 | 不靠特效的“素而高级”暖纸编辑风与精简双栏工作台 | 需要强视觉冲击的活动宣传页 |
| 高频工具与工作台 | [Craft](https://www.craft.do/) | 暖象牙底 `#fcf9f7` + 墨黑 `#030302`；H1 `66px` `w=400` `-1.98px`；三层大气扩散柔影与 `20–26px` 温润大圆角 | 柔化生硬灰框线的多层扩散投影与消费级精致触感 | 超紧凑工程参数表或高密度日志台 |
| 高频工具与工作台 | [Raycast](https://www.raycast.com/) | 深墨 `#07080a` + `rgba(255,255,255,0.08)` 发丝边 + `inset 0 1px 1px rgba(255,255,255,0.15)` 顶边高光 + 克制单向局部光场 | 键盘优先命令台与有物理高光的暗色窗口 | 长时间连续阅读长文或常规业务后台 |
| 深度阅读与图鉴 | [Stripe Press](https://press.stripe.com/) | 深梅底 `rgb(41,36,50)` + 暖金发丝/点线 `rgba(219,200,149,0.45)`；纯 CSS 6 面体 3D 书封 + 滚轮切幕与氛围色渐变 | 纯 CSS `preserve-3d` 实体展台 + 顶部标题轨 + 典藏暗/石膏浅双皮：[css-3d-showcase.html](../assets/moves/css-3d-showcase.html) | 超过 30 条需要多条件快速过滤排序的表格型目录 |
| 深度阅读与图鉴 | [The Pudding · WNBA](https://pudding.cool/2026/11/wnba-politics/) | 暖新闻纸 `#fcfaf7` + 墨黑框线 `1.6px solid #222`；H1 `45.4px` `w=500`；零 WebGL 的 `sticky` 低透明度底墙 + 滚动弹出叙事浮卡 | 零 WebGL 做出沉浸式数据叙事与图谱长文：[scrolly-evidence-wall.html](../assets/moves/scrolly-evidence-wall.html) | 纯 API 速查手册或高频 `Ctrl+F` 检索文档 |
| 深度阅读与图鉴 | [Mechanical Watch](https://ciechanow.ski/mechanical-watch/) | 浅灰纸面 `#f8f8f8` + 炭灰正文 `#444`；`640–720px` 舒适单栏阅读宽度；文内直接嵌入 60fps 滑块联动机理图 | 把枯燥原理长文激活为文内可把玩的实时 Canvas 机理模型：[inline-mechanism-widget.html](../assets/moves/inline-mechanism-widget.html) | 对象没有明确物理或数学因果参数时不要硬造控件 |
| 深度阅读与图鉴 | [Anthropic Research](https://www.anthropic.com/research) | 暖米纸 `#faf9f5` + 暖墨 `#141413`；极克制衬线/无衬线学术排版 + 清晰研究目录层级 | 学术发布、研究博客与长文目录的冷静纸面节奏 | 需要强交互动效或复杂工作流操作的工具页 |
