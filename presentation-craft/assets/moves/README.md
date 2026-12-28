# 高质感幻灯片单招库（Moves · 2.0 去网页化版）

六份可直接用浏览器打开、也可直接经 `scripts/html_to_pptx.mjs` 编译为**轻量且 100% 原生可编辑 PPTX** 的平面/画册/剧场级单招（离线零外链、零圆角网页卡片、零 AI 暗蓝霓虹，含 `data-layer="backdrop"`、`data-math`、`data-step` 与 `data-transition` 示范）。

**借的是空间呼吸感、排印比例与开放画布机制；正式汇报须按 `deck-brief.md` 用真实数据、真实字体与所选方向重做，严禁残留示意文案。**

| 单招文件 | 对应模态 | 解决什么问题 | 核心机制 | 什么时候不要用 |
| --- | --- | --- | --- | --- |
| [stage-editorial-cover.html](stage-editorial-cover.html) | `stage` | 封面塞满段落和 KPI 卡片、像 AI 网页首页 | *Kinfolk* / Pentagram 50/50 锋利对分：暖米纸大留白 + 52 pt 紧字距衬线标题 + 全出血建筑光影底幕（可无缝替换为 `imagecraft`/`image-generator` 零文字实拍） | 需要放复杂数据图表或公式推导的正文页 |
| [stage-monumental-stat.html](stage-monumental-stat.html) | `stage` | 关键结论藏在大表和长段落里，观众 3 秒抓不到重点 | 126 pt `Bahnschrift` 雕塑级大数字 + 65% 留白 + 单句衬线核心判断 + 两条极简瑞士比例标尺（零卡片框） | 需逐行核对 20+ 精确数值或尚无明确量化结论时 |
| [stage-gallery-dark-pivot.html](stage-gallery-dark-pivot.html) | `stage` | 全稿从头白到尾没高潮，或一做暗底就掉进 AI 赛博暗蓝 | Apple / Leica 纯哑光炭黑 `#0E0E0E` + 柔光雕塑静物底幕 + 122 pt 纯白核心数字 + 一句直击本质的归因 | 明亮强日光教室里长时间放密集细字正文时 |
| [diagram-print-architecture.html](diagram-print-architecture.html) | `diagram` | 架构页退回呆板 Visio 灰框或毛玻璃弹窗，且定量代价看不见 | 博朗印刷风无框架构（深墨实块标唯一改动、细线标基线、浅暖沙标冻结）+ **节点正下方按真实毫秒对齐的比例延迟条** + 原生 OMML 与 `data-step` / `morph` | 只有静态要点、无因果流向或定量资源拆解时 |
| [evidence-open-canvas-chart.html](evidence-open-canvas-chart.html) | `evidence` | 把图表塞进圆角白卡壳，或与大表同屏打架让人看累 | 经济学人顶缘信号条 + 零外框开放画布配对跃迁图（空心基线 vs 实心主角 + 阴影误差重叠带 + 线尾直标数值） | 必须让同行逐格核对完整多列均值与标准差时 |
| [evidence-booktabs-plate.html](evidence-booktabs-plate.html) | `evidence` | 完整四方法实验表挤在角落折行、网格杂乱 | 整页静谧开放画布承载原生 Booktabs 三线表（`Bahnschrift` 16.5 pt 紧致单行对齐、稳定领先与噪声带双色诚实区分）+ 表下双栏边界注 | 只需口头点出单一核心趋势差值时 |

## 借用步骤

1. 按当前页面的模态与呼吸节奏打开对应单招 HTML，读 `<style>` 中的字号级差、留白比例与无框结构。
2. 只借解决当前表达难题的机制，替换成本次汇报的真实对象、真实数据与所选方向的色板/字体；封面/暗场页若有条件生成零文字精拍视觉，直接替换 `[data-layer="backdrop"]` 即可。
3. 编译后照常跑 `audit_pptx.py` 与 `render_pptx.py` 逐页检查真实 Office 导出效果。
