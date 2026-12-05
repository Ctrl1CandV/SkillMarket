# 前端单招库（Moves）

六个可以单独借走的局部做法，每个都是能直接打开的页面。借的是机制，版式、配色和文案按本次的主意和方向重做。各自对应的标杆站点见[标杆参数](../../references/benchmarks.md)。

| 单招文件 | 解决什么问题 / 适合哪条轨道 | 核心机制 | 什么时候不要用 |
| --- | --- | --- | --- |
| [framed-hud-hero.html](framed-hud-hero.html) | 展示材料和光线变化 | 光线随观看过程改变，辅助信息不遮住主体 | 高频录入或缺少合适的主视觉素材 |
| [css-3d-showcase.html](css-3d-showcase.html) | 展示与图鉴 · 让书目、唱片、器物拥有立体存在感 | 纯 CSS 6 面体 `preserve-3d` 实体展台 + 顶部标题轨 + 滚轮/键盘切幕 + 双皮肤 | 超过 30 条需要快速过滤排序的表格目录 |
| [pixel-reveal-grid.html](pixel-reveal-grid.html) | 让观众看到图像逐步显现 | Canvas 2D 像素显影 | 需要立即读图时直接显示；减少动态效果时跳过动画 |
| [anti-crud-console.html](anti-crud-console.html) | 在同一任务里比较实绩和试算 | 让条件、结果与相关记录保持对应 | 一秒处理一条的高频派单 |
| [scrolly-evidence-wall.html](scrolly-evidence-wall.html) | 深度阅读与数据叙事 · 零 WebGL 做出沉浸视觉长文 | 全屏 `position: sticky` 低透明度样本底墙 + 滚动同步弹出高反差印报叙事卡（纯白印报/石板暗双皮） | 纯 API 参考手册或高频 `Ctrl+F` 检索文档 |
| [inline-mechanism-widget.html](inline-mechanism-widget.html) | 让读者在原理段落中验证参数与结果的关系 | Canvas 2D 随参数重绘 | 没有可验证的参数关系时可用静态图解 |

## 借用步骤

1. 按当前任务打开相关示例的 HTML，读开头注释和相关 CSS、JS。
2. 只借有帮助的那一处，用本次的对象和数据重新组织页面。
