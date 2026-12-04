# 从哪里借镜头

[先播放三条带讲解的参考片](screening.html)。每条可以从关键时刻起播。读文件时，直接打开下面相应的拆镜页，成片帧上标了秒数。各工程可以分别渲染，也可以只借某一个动作。

| 工程 | 看什么 | 从哪里改 |
|---|---|---|
| [斜拉极值与摩擦角](stem-lesson/brief.md) · 36 秒理工讲题 | 无框深空舞台上滑块匀速运动与热摩擦光晕、极坐标轨迹扇相切涌现、MathJax 公式跨步变形，以及三力从物块剥离飞入空中闭合成直角三角形 | 换 `data.js` 的物理/数学函数、`cues.json` 的口语讲稿与 `scene.js` 的 `\id{key}{...}` 公式及矢量坐标；做法见[课程与讲题制作指南](../references/course-and-stem.md) |
| [九枚硬币，只称两次](worked-lesson/brief.md) · 70 秒教学 | 观察天平，排除六枚，用另一组称量结果自行解题 | 改 [四字段变体卡](worked-lesson/variant.json) 的称量结果、问句或思考时间，即可重算旁白与画面 |
| [纸鸟](sung-mv/brief.md) · 23 秒歌曲 MV。工程 1440×900、24 fps；随附预览 864×540、24 fps。规格不作参照。 | 听两句“飞呀”的音高和时值，观察同一只鸟在两次呼唤时占多大画面 | 从[命名镜头剪辑](sung-mv/excerpt.mjs)选“第二次飞呀”到“落在掌心”，或用自己的母带替换[逐字旋律](sung-mv/song.mjs) |
| [开场，提前十五分](product-spot/brief.md) · 26 秒软件广告。工程 1536×864、24 fps；随附预览 960×540、24 fps。规格不作参照。 | 一个临时变更如何影响后台全组；真实下载的台本兑现片尾承诺 | 只把原时刻和提前量交给[改期工具](product-spot/retime.mjs)，再打开[实际软件](product-spot/product.html)核对重排结果 |
| [starter](starter/) · 一杯水里有多少个分子 | 旁白长度如何决定字幕、数字和声音事件 | `scene.js` 里的台词、数据和时间线。有逐句录音时，放到 `vo/01.wav` 等文件，先运行 `vo.mjs vo vo/vo.js`，导出音轨时加 `--vo vo` |
| [图上挨着的两站](transit-map/brief.md) · 18 秒版面式科普 | 不画场景、靠版面完成画面：纸面、网格、大字、等宽标签、地图卡片；街道上弯曲的线路被拉直，1.6 km 缩成“1 格” | `scene.js` 里 `LINES` 的站点坐标、`T` 的时间和三个镜头函数；零件在 [`kit/graphic.js`](../kit/graphic.js)，做法见[版面式动态设计](../references/graphic.md) |
| [sky](sky/brief.md) · 59 秒横屏科普 | 从山谷进入空气，再到地球尺度。蓝光与红光的强度差在动作与声音中都能辨认 | `atmo.js`、`micro.js`、`space.js` 各管一种尺度的画面，`scene.js` 排镜头 |
| [单招样例](moves/README.md) · 六支 6–9 秒镜头 | 杂志快切、界面拆层、悬浮控件、景深时间轴、局部证据、连续变量越过临界点 | 各文件夹的 `scene.js` 和 `brief.md`。按要解决的问题借用。 |
| [promo](promo/brief.md) · 28 秒横屏产品宣传 | 群聊里的票据进入手机，20 笔转账变成 4 笔，数字来自同一组示例支出 | `scene.js` 的支出、界面和时间常量；真实产品另走[录屏与演示](../references/explain-and-demo.md) |
| [最后一盏灯](last-light/brief.md) · 55 秒横屏 MV，只靠录音的歌曲地图 | 镜头切在 `downbeats` 上，长度随段落变；对岸的窗随重音亮、随桥段的钢琴音灭；歌的态度决定结局：他自己熄灯，银河升起 | 对自己的录音跑 `songmap.py` 换掉 `map/`，改 `scene.js` 里 `SHOTS` 的小节号和各画面函数 |
| [music-film](music-film/brief.md) · 20 秒竖屏器乐 MV | 旋律重现时，构图和镜头怎样回应；一轮月亮在岸边与水中有两种拍法 | 先听曲，再改 `phrases.js` 的乐句；有现成歌曲可直接用其录音合片 |
| [short-film](short-film/brief.md) · 22 秒叙事短片 | 雾夜海岸的全景、手部动作、灯具特写如何共同说明一次转向 | `timeline.js` 给动作、景别切换与声音标时，`scene.js` 调度镜头 |
| [iridescence](iridescence/brief.md) · 特效片头《显色》 | 从鳞片的微距高光拉到完整蝶形，同时看材质、遮挡和投影 | WebGL2 镜头及材质可拆作独立镜头 |
| [layers](layers/brief.md) · 10 秒山谷入夜 | 只用 Canvas 2D 画出完成的画面：天空、四层山脊加雾、一盏主光、湖面倒影、渐次亮起的村灯和萤火、视差相机、bloom、暗角和颗粒 | 复制 `scene.js` 换题材；工具函数在 [`kit/draw.js`](../kit/draw.js)，做法见[用代码画出完成的画面](../references/drawing.md) |

从本目录运行下面的命令可生成示例。先输出联系表也会建立输出目录。仓库未随示例附带中文字体。[单招样例的字体目录](moves/fonts/)包含拉丁字体及许可；选中文字体见[画面质感](../references/look.md#字)。

```text
node ../kit/render.mjs sky/index.html sheet out/sky.jpg --every 2
node ../kit/audio.mjs sky/index.html sky/score.html out/sky-audio.webm
node ../kit/render.mjs sky/index.html video out/sky.mp4 --audio out/sky-audio.webm --mux out/sky-final.mp4
```

[工具环境与接口](../references/kit.md) · [将已有片段、图片与音轨剪在一起](../references/editing.md)
