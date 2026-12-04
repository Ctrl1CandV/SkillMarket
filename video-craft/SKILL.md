---
name: video-craft
description: 用代码制作可交付的视频。用户说“做个视频”“讲题视频”“动画”“MV”“宣传片”“讲解视频”或“短视频”时使用，也适用于需要电影感或三维效果的片头。不为视频生成模型写提示词，不做实拍素材的剪辑或调色，也不做纯音频制作。
metadata:
  version: "1.7.0"
---

# Video craft

参考样例时，借能解决当前问题的镜头或节奏，不照用原片的版式和外观。用户已有脚本、品牌规范或已确认的要求时优先沿用，包括 `docs/briefs/` 里的文件。

## 第 0 步：环境探测与表达边界

动手前先跑 `node <kit>/doctor.mjs`（见[工具包](references/kit.md)）。核对以下两项。遇到当前环境无法满足的要求时，说明原因和替代做法：

1. **显卡与渲染**：
   - `gpu.state === "present_but_inaccessible"` 表示无法查询，不等于没有显卡。提醒用户在普通终端运行 `nvidia-smi` 核实。
   - `gpu.busy === true`（占用 ≥75%）或 `!gpu.voxcpm15_safe`（空闲显存 `< 4096 MiB`）时，在线对话先说明占用，再请用户选择用 `--device cpu --takes 1` 跑本地 VoxCPM1.5、用 `--engine edge` 配音、等待或明确允许 `--force-gpu`。无人值守时优先走 `--device cpu --takes 1` 并说明。显卡忙时无头渲染设 `VC_SOFTWARE_GL=1`，重度 3D 或 Cycles 母带等显卡释放再渲染。
   - 改稿可以用 `--draft`（`960×540 @ 15 fps`）。最终交付按下文的母带规格核对。
2. **代码与素材的分工**：代码适合绘制公式、几何、系统状态、界面和光影。遇到写实人物、复杂肢体动作或真实现场质感，不要用简笔人形硬凑。可以用剪影、器物、真实录屏或[分层素材](references/drawing.md#混合制作本地与云端底版)。生成图片用 `imagecraft`，生成视频片段用 `clipgen`，生成音乐和语音用 `soundgen`。不清楚手上有什么可用时看 `capability-route`。没有外部素材时，画面可改用代码能做好的表达，配乐见[声音指南](references/sound.md)。

---

## 制作三步

### 一、设计：确定观众要看到什么

把设计决定写进 `brief.md` 和 `scene.js` 顶部。

1. 谁会在什么场合观看？前两秒用什么吸引这群人？确定片子最想让他们记住的一件事。缩减次要内容，把主要篇幅留给能看见的证据。
2. 把抽象原理或主张变成可见的变化。产品片要能看见麻烦、动作和结果；讲题先演出现象或直觉碰壁的地方，再引出公式。盖住字，看看观众能否认出对象并跟上变化。
3. 用户没有给美术要求、品牌规范或参考片，片子也不属于已有外观的系列时，先运行 `node <kit>/direction.mjs`。它从[画面方向牌](references/look-deck.md)里随机抽出一张，抽到哪张做哪张。牌决定图形怎么画、用几种颜色、表面是什么质感、运动像什么，脚本同时给出主色的起点；牌上和脚本输出里写明不用的东西，这支片子就不用。记下编号，并写明牌上的每一句落在哪些镜头里。不要跳过抽牌凭第一联想定美术，也不要自己从整副牌里挑：同一份需求每次这样得到的是同一支片子。环境做不了这张牌或它和观众明显冲突时可以重抽一次，原因记下。
4. 在抽到的方向里，从[题材和观看场合](references/inspiration.md#二从题材和观看场合推导风格)推导字体、节奏和落版；没抽牌时色相也从这里推导。不要把别的题材的样片当模板。

### 二、定妆：检查三张静帧

写完主视觉后，用 `render.mjs index.html stills out/styleframes <t1> <t2> <t3> --scale 0.5 --jpg` 导出开头、高潮和收尾的静帧。先打开检查，再渲染整片：

- 盖住全部文字后，主体是否仍认得出，构图、光影和材质是否可信？
- 色调是否贴合题材和场合？此刻要读的内容是否完整而清楚？
- 这三帧是不是同一个版面只换了字？整支片子是不是只是一个会动的网页落地页？任一答案为是，就先改版面再往下做。其他静帧问题也在整片渲染前修好。

### 三、实施：节奏变化、视线衔接与声音

- 镜头长短由动作和阅读决定。铺陈太匀、重点看不出来时，拉开铺陈与重点的节奏。换镜时留意视线能否从上一镜的焦点接到下一镜。
- 检查[操作与结果是否看得清](references/explain-and-demo.md#二四条制作底线)，再决定是否需要局部放大。
- 控件响应和大幅运镜分别安排时长。逐帧导出时用 [`seek(t)` 场景约定](references/kit.md#场景页的约定)，保证任意时刻都能取到同一帧。
- 画面和拟音需要同步时共用 `meta.events` 或同一数据文件。结尾需要明确收束时，按[片尾情绪](references/sound.md#片尾怎么收)选择做法。

---

## 按任务选参考

先读对应体裁的指南，底层技法和镜头样例可以跨体裁借用。

| 轨道 | 适用任务 | 必读指南 |
|---|---|---|
| A · 课程、讲题与科普 | 数学推导、物理、算法、工程机制和定量科普 | [课程与讲题](references/course-and-stem.md)、[工具包](references/kit.md)。讲题用 `register({ captions: true })` 烧录底板字幕。`narrate.py` 默认去句首吸气，并提示核对多音字。 |
| B1 · 软件演示与产品宣传 | 软件操作、产品发布、硬件或空间系统演示 | [产品与演示](references/explain-and-demo.md)、[版面](references/graphic.md)、[声音](references/sound.md)、[审查](references/review.md)。需要三维或光追时加读[三维视效](references/spectacle-3d.md)。 |
| B2 · 歌曲 MV | 叙事、声画同步和三维 MV | 先跑 `songmap.py`，再读 [MV](references/music-video.md)、[绘制](references/drawing.md)、[审查](references/review.md)。需要三维时加读[三维视效](references/spectacle-3d.md)。切点可落在重拍、唱词起音或乐句呼吸处，不必每拍都切。 |
| B3 · 短片与片头 | 氛围短片、材质视效、栏目或发布会片头 | [短片与片头](references/cinematography.md)、[三维视效](references/spectacle-3d.md)、[版面](references/graphic.md)、[声音](references/sound.md)、[审查](references/review.md)。 |

| 表达难题 | 参考 | 可以借的做法 |
|---|---|---|
| 界面字小，看不清操作和结果 | [镜头手法](references/inspiration.md)、[局部证据](examples/moves/macro-evidence-dual/brief.md)、[悬浮控件](examples/moves/popout-card/brief.md) | 让关键操作和它改变的对象同时看得清。 |
| 抽象原理只剩换标签 | [连续变化](examples/moves/anchor-critical-dual/brief.md)、[天空](examples/sky/brief.md) | 保留观众认得出的参照，让相关变量的变化看得见。 |
| 开头像匀速翻页 | [杂志快切](examples/moves/editorial-cuts/brief.md) | 看短镜和长镜怎样分担铺陈、强调与阅读。 |
| 空间层次和时间线像平铺网页 | [图层展开](examples/moves/exploded-layers/brief.md)、[景深时间轴](examples/moves/depth-timeline/brief.md)、[地铁图](examples/transit-map/brief.md) | 看前后关系怎样通过展开、焦点或连续变形说明。 |
| 想摆脱同一套美术外观 | [画面方向牌](references/look-deck.md)、[风格推导](references/inspiration.md#二从题材和观看场合推导风格)、[画面质感](references/look.md)、[声音](references/sound.md) | 抽一张牌定画法，再根据当前题材决定观众该看见什么、听见什么。 |

另有：[人声生成与声音卡](references/voice.md)、[运动与缓动曲线](references/motion.md)、[核心画面构思](references/pictures.md)、[外部素材剪辑单](references/editing.md)、[已有 SRT 字幕导入](references/timed-text.md)。

---

## 命令速查

| 目的 | 命令 |
|---|---|
| 环境与显卡负载探测 | `node <kit>/doctor.mjs` |
| 抽画面方向 | `node <kit>/direction.mjs [--exclude 03,11]` |
| 生成旁白 | `python <kit>/narrate.py cues.json vo/ --voice teacher --style lesson --takes 2`（显卡忙时用 `--device cpu --takes 1` 或 `--engine edge`） |
| 合成音轨与检查响度 | `node <kit>/audio.mjs index.html -\|score.html out/audio.webm [--vo vo/] [--srt output/captions.srt]` · `node <kit>/mixcheck.mjs index.html score.html out/mix.png` |
| 三帧定妆 / 1:1 局部 / 联系表 / 切点条 | `node <kit>/render.mjs index.html stills out/styleframes 1.5 10.0 18.5 --scale 0.5 --jpg` · `stills … --crop x,y,w,h --jpg` · `sheet out/sheet.jpg --every 2` · `strip out/strip.jpg --at 9.8` |
| 草稿和正式母带 | `node <kit>/render.mjs index.html video out/pic.mp4 [--draft] [--fps n] --audio out/audio.webm --mux output/final.mp4` |
| 版面、字幕与成片镜头检查 | `node <kit>/boardcheck.mjs index.html [--every 3]` · `node <kit>/textcheck.mjs index.html` · `python <kit>/shotlist.py output/final.mp4 [--mode lesson]` |
| 歌曲地图 / 歌词导出 / 原声合片 | `python <kit>/songmap.py song.m4a out/song --lyrics` · `node <kit>/captions.mjs out/song/lyrics.srt lyrics.mjs --no-overlap` · `python <kit>/mux_original.py out/pic.mp4 song.m4a output/final.mp4` |

---

## 交付前核对

- [ ] 说明显卡降档、抽象替代和没有亲耳试听的部分。只测了响度（如 `-16 LUFS`）和频谱，就写明实际测过的项目。
- [ ] 抽了牌时，牌上和脚本输出里写明不用的东西没有出现在成片里，牌上要求有的东西在定妆帧里看得到。
- [ ] 看过三张定妆帧并处理发现的问题。首帧是完整构图，没有意外黑屏、帧号或调试线。
- [ ] 画面和旁白里的因果与物理量一致。讲题有底板字幕，大标题不复读口播。逐处确认多音字，检查有无明显句首吸气声。
- [ ] 主体认得出，此刻要读的内容不被裁切、遮挡或模糊。没有照用其他题材的色板或版式。
- [ ] `boardcheck.mjs` 和 `textcheck.mjs` 未发现碰撞或越界。`shotlist.py` 的标记已处理或在 `brief.md` 里写明理由。用 `ffmpeg` 解码抽帧检查实际交付文件。
- [ ] 母带为 `1920×1080`，不交 `--draft` 文件。讲题和沉稳叙事用 `30 fps`。快速运动或界面微交互在 `30 fps` 下不够流畅时，优先用 `60 fps`，不按体裁硬套。
