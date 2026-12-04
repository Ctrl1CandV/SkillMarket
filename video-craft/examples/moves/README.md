# 单招样例

这里有六个 6–9 秒的镜头样例。先看哪一项能解决当前镜头的问题，再打开对应的 `brief.md`。部分页面有切换方式，可以对照它们的构图或运动差别。

| 样例 | 解决什么问题 | 借走什么 |
|---|---|---|
| [editorial-cuts](editorial-cuts/brief.md) | 片子像匀速翻页的幻灯片 | 0.25 秒节拍硬切与慢速点亮的反差、三种字体分工、荧光笔扫涂、镜头在纸面上走但不裁正在读的信息 |
| [exploded-layers](exploded-layers/brief.md) | 平面截图看不出结构，展开图又认不出是刚才那个界面 | 平面 → 等轴测展开 → 定稿一镜到底、被讲的层升到最顶、引线锚近角 |
| [popout-card](popout-card/brief.md) | 软件整屏截图字太小、不知道看哪 | 控件原地放大成悬浮卡、光标同步放大、背景退后但结果保持清晰、读数按整帧取值 |
| [depth-timeline](depth-timeline/brief.md) | 时间线、步骤做成横排卡片像网页 | 假厚度底板、按深度模糊且焦平面跟镜头、翻色走陡峭曲线 |
| [macro-evidence-dual](macro-evidence-dual/brief.md) | 界面字小，看不清操作和结果 | `macroFocus` 放大操作区，同时保留读数；`?skin=swiss\|industrial` 可以对照两种画法 |
| [anchor-critical-dual](anchor-critical-dual/brief.md) | 讲题/机制片易退化成静态卡片或模板壳 | 固定参照层 + 单参数连续越临界点，双皮肤 `?skin=ivory\|blueprint` |

前四项使用 DOM（含 CSS 3D 或 SVG 等），后两项使用 Canvas。[`fonts/`](fonts/) 仅含拉丁字体及 OFL 许可。中文用本机字体。在本目录运行：

```text
node ../../kit/render.mjs popout-card/index.html sheet out/popout.jpg --every 1
node ../../kit/render.mjs popout-card/index.html video out/popout.mp4 --fps 60 --shutter 16
```

`--shutter 16` 每帧拍 16 个子帧、取前 8 个平均，相当于 180° 快门的运动模糊，快速平移时细衬线不出阶梯叠影。
