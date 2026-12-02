# 单招样例

这里每个文件夹只做一个镜头招式，6–9 秒，全部经过 studio 的单变量 A/B，由用户看片选出。招式来自对一支高水准产品宣发片的拆解（快闪蒙太奇与长镜慢推的节奏反差、杂志混排、浮出放大控件、界面炸开成图层栈、带厚度的时间轴）。默认显示用户选中的那一版，页面变量能切到被比下去的那一版，便于看出差别在哪。

| 样例 | 解决什么问题 | 借走什么 |
|---|---|---|
| [editorial-cuts](editorial-cuts/brief.md) | 片子像匀速翻页的幻灯片 | 0.25 秒节拍硬切与慢速点亮的反差、三种字体分工、荧光笔扫涂、镜头在纸面上走但不裁正在读的信息 |
| [exploded-layers](exploded-layers/brief.md) | 平面截图看不出结构，展开图又认不出是刚才那个界面 | 平面 → 等轴测展开 → 定稿一镜到底、被讲的层升到最顶、引线锚近角 |
| [popout-card](popout-card/brief.md) | 软件整屏截图字太小、不知道看哪 | 控件原地放大成悬浮卡、光标同步放大、背景退后但结果保持清晰、读数按整帧取值 |
| [depth-timeline](depth-timeline/brief.md) | 时间线、步骤做成横排卡片像网页 | 假厚度底板、按深度模糊且焦平面跟镜头、翻色走陡峭曲线 |
| [macro-evidence-dual](macro-evidence-dual/brief.md) | 界面字小看不清因果、又怕抄单一皮肤 | `macroFocus` `1.85×` 局部微距 + 高调落版，双皮肤 `?skin=swiss\|industrial` 切断抄皮 |
| [anchor-critical-dual](anchor-critical-dual/brief.md) | 讲题/机制片易退化成静态卡片或模板壳 | 固定参照层 + 单参数连续越临界点，双皮肤 `?skin=ivory\|blueprint` |

四个都用 DOM/CSS 3D 写，字保持矢量锐利。字体在 `fonts/`（OFL 许可，许可文本随附）。在本目录运行：

```text
node ../../kit/render.mjs popout-card/index.html sheet out/popout.jpg --every 1
node ../../kit/render.mjs popout-card/index.html video out/popout.mp4 --fps 60 --shutter 16
```

`--shutter 16` 每帧拍 16 个子帧、取前 8 个平均，相当于 180° 快门的运动模糊，快速平移时细衬线不出阶梯叠影。
