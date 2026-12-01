# 前端单招库（Moves）

本目录沉淀了经过真实网页拆解、亲手临摹与实机视觉验收的**可独立拆借局部招式**。借用的是**空间机制、交互节奏与物理质感**，**严禁照搬原样例的题材文案与固定配色**；每个单招均内置或说明了至少两套外观切换方式。

| 单招文件 | 解决什么问题 / 适合哪条轨道 | 核心机制 | 什么时候不要用 |
| --- | --- | --- | --- |
| [framed-hud-hero.html](framed-hud-hero.html) | 落地页与展示 · 打破平庸“居中大字+三张圆角卖点卡” | 全幅摄影/光影画框 + 四角锚定毛玻璃 HUD + 滚轮驱动时辰光影渐变 | 高频录入工作台或缺少高质量摄影/生成底图时（切勿用纯色圆斑假装摄影） |
| [css-3d-showcase.html](css-3d-showcase.html) | 展示与图鉴 · 让书目、唱片、器物拥有立体存在感 | 纯 CSS 6 面体 `preserve-3d` 实体展台 + 顶部标题轨 + 滚轮/键盘切幕 + 双皮肤 | 超过 30 条需要快速过滤排序的表格目录 |
| [pixel-reveal-grid.html](pixel-reveal-grid.html) | 硬件与创意展示 · 做出零 AI 味的硬核工业暗色 | Canvas 2D 阶梯像素显影入场 + `2px` 锐利细线网格 + 单一工业高亮标色 | 政务/医疗严肃表单；遇 `prefers-reduced-motion` 自动跳过像素动画 |
| [anti-crud-console.html](anti-crud-console.html) | 业务系统与看板 · 彻底摆脱“学生管理界面” | 统一焦点曲线舞台 + 滑块实时联动比例堆叠条 + 细线流水与右侧抽屉（浅色/哑光炭黑双皮） | 单人高频一秒一条的纯派单队列（该场景走 `starters/queue/`） |
| [scrolly-evidence-wall.html](scrolly-evidence-wall.html) | 深度阅读与数据叙事 · 零 WebGL 做出沉浸视觉长文 | 全屏 `position: sticky` 低透明度样本底墙 + 滚动同步弹出高反差印报叙事卡（纯白印报/石板暗双皮） | 纯 API 参考手册或高频 `Ctrl+F` 检索文档 |
| [inline-mechanism-widget.html](inline-mechanism-widget.html) | 硬核科普与原理阅读 · 把静态长文变成可把玩的活模型 | 精密冷白实验手册栏内嵌 60fps 实时 Canvas 2D 蓝图滑块模型（冷白/暗室仪器双皮，区别于文艺暖纸风） | 对象没有明确因果演化参数时不要硬造控件 |

## 借用步骤

1. 先按当前页面的轨道挑 1 个（最多 2 个）真正贴合内容的单招，打开对应 HTML 读开头注释与核心 CSS/JS 结构。
2. 替换成当前任务的真实对象、数据与色调（借助 [surfaces.css](../recipes/surfaces.css) 换掉原样例皮肤）。
3. 跑 `scripts/pagecheck.mjs` 并打开截图与真实交互核对，确认没有残留原样例配色或文案痕迹。
