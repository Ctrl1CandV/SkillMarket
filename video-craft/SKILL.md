---
name: video-craft
description: 用代码制作可交付的视频。用户说“做个视频”“讲题视频”“动画”“MV”“宣传片”“讲解视频”或“短视频”时使用，也适用于需要电影感或三维效果的片头。先把片子赖以成立的那一个画面写下来，再做两版定妆帧（自己的一版和随机抽一个画面方向的一版）看图选更好的，整片渲染前看静帧批评并升级一轮。不为视频生成模型写提示词，不做实拍素材的剪辑或调色，也不做纯音频制作。
metadata:
  version: "2.1.2"
---

# Video craft

目标是让人记住的片子：有一个只属于这个题材的画面，每一段的画法都是为这一段要说的意思选的。画面清楚、声音干净、不出错是起点，不是目标。

一口气写完的场景定型在第一联想上，后面只剩修小毛病。所以下面每一步都落在一个文件或一条命令上，前两步在写整片的场景代码之前做完。

用户已有脚本或确认过的要求（包括 `docs/briefs/` 里的确认单）时先读，已定的受众、时长和内容直接沿用，不重复问。其中把外观定下来了的（品牌规范、参考片、指定的风格）：第 1 步照做，第 2 步不抽牌，在已有外观里做一版定妆帧，其余照常。只定了受众、时长和内容、没有定外观的，第 2 步照常做两版。

## 0. 看环境

```text
node <kit>/doctor.mjs
```

照它的提示处理浏览器、编码器、语音和显卡；显卡忙或查不到时怎么办见[工具包](references/kit.md#显卡忙或查不到时)。题材需要、硬件也允许时用最强的路线（三维、HDR、Cycles 母带），否则用当前条件下最好的，并在交付里说明。

代码擅长画公式、几何、系统状态、界面、光影和材质。写实人物、复杂肢体动作和真实现场不要用简笔人形硬凑：改用剪影、器物、真实录屏，或用生成的素材做[分层底版](references/drawing.md#混合制作本地与云端底版)。生成图片用 `imagecraft`，视频片段用 `clipgen`，音乐和语音用 `soundgen`，轻量三维建模、烘焙 AO 与机构动画用 `meshcraft`，不清楚有什么可用时看 `capability-route`。

## 1. 定主意，写进 `brief.md`

写场景代码之前，在项目里建 `brief.md`，填这几行：

```text
用途：
（explain 讲解与演示 / promo 宣传与预告 / mood 氛围与叙事，只写一个词）
谁在什么场合看：
一件事：
（看完只记住一件事，是什么）
那一个画面：
（片子赖以成立的那个画面或声画关系，写到能画出来：画面里有什么，什么在变）
分段：
（片子分几段，每段要让人看到什么。段和段说的意思不一样时，写明各段用什么来画）
不做：
（同类片子常有、这一支不要的两三样）
```

那一个画面从题材里找：观众真正会看到的对象，和它身上值得看的那个变化。抽象的原理要变成看得见的变化；产品片要看得见麻烦、动作和结果；讲题先演出现象或直觉碰壁的地方，再引出公式。怎样找见[核心画面](references/pictures.md)，别人怎样做到的见[作品拆解](references/inspiration.md)。“节奏明快、画面精致”不是主意，它放到任何题材上都成立。

## 2. 做两版定妆帧：自己的一版，抽牌的一版，看图选

先做 `look-a.html`：不看任何牌，按你对这支片子最好的判断，把那一个画面做成一版定妆帧，做到成片的完成度。主体先做真：它是一件东西时，部件、比例和材料经得起放大看。

```text
node <kit>/direction.mjs brief.md
```

脚本确认 `brief.md` 写全、`look-a.html` 已经在了，才按用途去掉不合适的牌，随机抽出一张[画面方向牌](references/look-deck.md)和一个主色起点。照打印的另做一版 `look-b.html`：同一个画面，换成这张牌的画法，认真做，让它有机会赢。

```text
node <kit>/lookpick.mjs look-a.html look-b.html --at <秒> --brief brief.md
```

打开它存下的图，回答它打印的问题，选更好的一版，在 `brief.md` 里记一行“选择：……”。看着图选，不凭牌面文字选。牌的用处是给出一个自己想不到的画法来比一比：它赢了就用它，没赢就留下它身上更好的那一两处。

## 3. 把选中的那一版做足

在选中的画法里做完整片。时间先花在那一个画面上，再花在别处。

- **画法跟着每一段的意思走。** 一支片子不必从头到尾一种画法。段和段说的是不同的东西时（比如先是一个麻烦，再是它的原理，最后是解决之后的样子），每段用最能说清这一段的画面；全片靠主体、一两种颜色、标志或同一种运动串起来。选中的是照牌做的那一版时，牌是起点，不是每一段的规定。
- **镜头。** 镜头长短由动作和阅读决定。铺陈和重点的节奏要拉开，匀速翻页的片子没有重点。换镜时让视线从上一镜的焦点接到下一镜。相邻两镜的构图不要一样：整支片子不能是一个会动的网页落地页。
- **字体、节奏和落版**从[题材和观看场合](references/inspiration.md#二从题材和观看场合推导风格)推导，不把别的题材的样片当模板。
- **操作和结果要看得清。** 见[制作底线](references/explain-and-demo.md#二四条制作底线)；看不清时用局部放大。
- **取帧。** 逐帧导出按任意顺序调用 `seek(t)`，同一个 `t` 要得到同一帧，见[场景页的约定](references/kit.md#场景页的约定)。
- **声音。** 画面和拟音要同步时共用 `meta.events` 或同一份数据。配乐来源、编曲和[片尾怎么收](references/sound.md#片尾怎么收)见[声音](references/sound.md)。

按体裁读对应的指南，底层技法和镜头样例可以跨体裁借用：

| 体裁 | 适用任务 | 指南 |
| --- | --- | --- |
| 课程、讲题与科普 | 数学推导、物理、算法、工程机制和定量科普 | [课程与讲题](references/course-and-stem.md)、[人声与声音卡](references/voice.md)、[工具包](references/kit.md)。讲题用 `register({ captions: true })` 烧录底板字幕。 |
| 软件演示与产品宣传 | 软件操作、产品发布、硬件或空间系统演示 | [产品与演示](references/explain-and-demo.md)、[版面](references/graphic.md)、[声音](references/sound.md)。要三维或光追时加读[三维视效](references/spectacle-3d.md)。 |
| 歌曲 MV | 叙事、声画同步和三维 MV | 先跑 `songmap.py`，再读 [MV](references/music-video.md)、[绘制](references/drawing.md)。切点可以落在重拍、唱词起音或乐句呼吸处，不必每拍都切。 |
| 短片与片头 | 氛围短片、材质视效、栏目或发布会片头 | [短片与片头](references/cinematography.md)、[三维视效](references/spectacle-3d.md)、[版面](references/graphic.md)、[声音](references/sound.md)。 |

| 卡在哪里 | 可以借的做法 |
| --- | --- |
| 界面字小，看不清操作和结果 | [局部证据](examples/moves/macro-evidence-dual/brief.md)、[悬浮控件](examples/moves/popout-card/brief.md)：让关键操作和它改变的对象同时看得清。 |
| 抽象原理只剩换标签 | [连续变化](examples/moves/anchor-critical-dual/brief.md)、[天空](examples/sky/brief.md)：保留观众认得出的参照，让变量的变化看得见。 |
| 开头像匀速翻页 | [杂志快切](examples/moves/editorial-cuts/brief.md)：短镜和长镜怎样分担铺陈、强调和阅读。 |
| 空间层次和时间线像平铺的网页 | [图层展开](examples/moves/exploded-layers/brief.md)、[景深时间轴](examples/moves/depth-timeline/brief.md)、[地铁图](examples/transit-map/brief.md)。 |
| 质感立不住 | [画面质感](references/look.md)、[运动与缓动](references/motion.md)。 |

另有：[外部素材剪辑单](references/editing.md)、[已有 SRT 字幕导入](references/timed-text.md)、[全部样例](examples/README.md)。

## 4. 看静帧，先写批评，再升级一轮

整片渲染之前，导出开头、高潮（那一个画面）和收尾三帧：

```text
node <kit>/render.mjs index.html stills out/frames-1 <t1> <t2> <t3> --scale 0.5 --jpg --brief brief.md
```

脚本导出静帧后会打印一组要看着图回答的问题。打开这几帧，把回答写成 `brief.md` 里的“批评：”一段，从里面挑最弱的一帧重做。是重做那一帧，不是每帧都调一点；重做可以是拿掉东西，不一定是加东西。改完导到另一个目录（`out/frames-2`），新旧放在一起看，新的不如旧的就退回去。至少做一轮。

然后渲染整片，按[审查](references/review.md)看一遍成片：静音看画面，再只听声音，再合在一起看。

## 5. 交付

- 首帧是完整构图，没有意外的黑屏、帧号或调试线。此刻要读的内容不被裁切、遮挡或模糊。
- 画面和旁白里的因果与物理量一致。讲题有底板字幕，大标题不复读口播，多音字逐处确认。
- `boardcheck.mjs` 和 `textcheck.mjs` 没有报碰撞或越界；`shotlist.py` 标出的地方已处理，或在 `brief.md` 里写明理由。用 `ffmpeg` 解码抽帧看过实际交付的文件。
- 母带 `1920×1080`，不交 `--draft` 文件。讲题和沉稳叙事 `30 fps`；快速运动或界面微交互在 `30 fps` 下不够顺时用 `60 fps`。
- 向用户说明：那一个画面是什么，两版定妆帧选了哪一版、为什么（抽到的是哪张牌），升级的那一轮改了什么；显卡降档、用抽象替代的地方，以及没有亲耳听过的声音（只测了响度和频谱就照实写）。

## 命令速查

| 目的 | 命令 |
| --- | --- |
| 环境与显卡 | `node <kit>/doctor.mjs` |
| 抽一个画面方向（先有自己的 `look-a.html`） | `node <kit>/direction.mjs brief.md [--exclude 03,11]` |
| 两版定妆帧并排对比 | `node <kit>/lookpick.mjs look-a.html look-b.html --at <秒> --brief brief.md` |
| 静帧 / 1:1 局部 / 联系表 / 切点条 | `node <kit>/render.mjs index.html stills out/frames 1.5 10.0 18.5 --scale 0.5 --jpg --brief brief.md` · `stills … --crop x,y,w,h --jpg` · `sheet out/sheet.jpg --every 2` · `strip out/strip.jpg --at 9.8` |
| 生成旁白 | `python <kit>/narrate.py cues.json vo/ --voice teacher --style lesson --takes 2` |
| 合成音轨与检查响度 | `node <kit>/audio.mjs index.html -\|score.html out/audio.webm [--vo vo/] [--srt output/captions.srt]` · `node <kit>/mixcheck.mjs index.html score.html out/mix.png` |
| 草稿和正式母带 | `node <kit>/render.mjs index.html video out/pic.mp4 [--draft] [--fps n] --audio out/audio.webm --mux output/final.mp4` |
| 版面、字幕与成片镜头检查 | `node <kit>/boardcheck.mjs index.html [--every 3]` · `node <kit>/textcheck.mjs index.html` · `python <kit>/shotlist.py output/final.mp4 [--mode lesson]` |
| 歌曲地图 / 歌词导出 / 原声合片 | `python <kit>/songmap.py song.m4a out/song --lyrics` · `node <kit>/captions.mjs out/song/lyrics.srt lyrics.mjs --no-overlap` · `python <kit>/mux_original.py out/pic.mp4 song.m4a output/final.mp4` |
