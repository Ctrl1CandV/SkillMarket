---
name: video-craft
description: 用代码做出能直接发布的视频：硬核课程与考研讲题（专业公式变形、工程物理与力学分析、计算机算法与系统机制）、科普与数据故事、软件演示与产品宣传、歌曲 MV、电影感短片与片头。遵循「张力物化 → 三帧定妆 → 能量换挡与声画同源」的片场四层架构：先析受众与业务本质再跨样例拆借手艺，锁住工程与感知底线、释放跨题材原创上限。自带离线 MathJax SVG 公式变形引擎、Three.js PBR/HDR 摄影棚与光线步进视效引擎（有 Blender 时支持 Cycles 光追母带）、微交互/微距相机原语、自然混响与尾声骤静合成、默认去句首吸气的本地神经旁白与逐词同步、歌曲拍点地图及自动化版面/镜头检查。用户说“做个视频/讲题视频/动画/MV/宣传片/讲解视频/短视频”，或要求“视觉震撼、画面绚丽、大片感、Blender 级效果”时使用。不用于给 Sora、可灵等视频生成模型写提示词，也不用于实拍素材的精剪调色或纯音频制作。
metadata:
  version: "1.5.1"
---

# Video craft

核心原则：**「锁底线、放上限；借技法、不借外壳」**。参考样例与技法库用来打开视野、拆借可迁移的镜头与时间机制，绝不是一对一填空的固定模具。用户已有脚本、品牌规范或开工确认单（`docs/briefs/`）时优先沿用；未指定时，从当前题材的受众与物性独立长出专属作品。

## 第 0 步：环境探测与表达边界（开工必做）

动手前先跑 `node <kit>/doctor.mjs`（完整参数见[工具包](references/kit.md)），完成两项硬闸门；做不到之处如实告知并给替代方案，绝不硬凑：

1. **显卡与渲染分档**：
   - `gpu.state === "present_but_inaccessible"`：提醒用户在普通终端运行 `nvidia-smi` 核实，绝不谎报无显卡。
   - `gpu.busy === true`（占用 ≥75%）或 `!gpu.voxcpm15_safe`（空闲显存 `< 4096 MiB`）：在线对话先汇报占用，请用户选择 ① `--device cpu --takes 1` 跑本地 `VoxCPM1.5`、② `--engine edge` 零显存配音、或 ③ 等待/显式允许 `--force-gpu`；无人值守批处理优先 `--device cpu --takes 1` 并说明。显卡忙时无头渲染设 `VC_SOFTWARE_GL=1`，第二档重度 3D/Cycles 母带须等显卡释放。
   - 帧率与预览：改稿用 `--draft`（`960×540 @ 15fps`）；最终母带一律 `1920×1080`（**界面微交互、产品宣传与高节奏片头优先 `60 fps`**，讲题与沉稳叙事 `30 fps`），严禁拿 `--draft` 交付。
2. **表达边界与混合素材路由**：代码擅长公式变形、几何物理场、算法/系统状态、真实界面与精密排版、光影粒子与材质；不擅长写实人脸、复杂人体/动物动作与真实现场质感。遇不擅长对象绝不用 Canvas 硬画火柴人或简笔积木，改用二维剖面、矢量几何、剪影、器物隐喻、真实录屏，或按需衔接宿主可用的 `google-ai-ultra`（云端零显存生图/Lyria 原创纯乐/极克制有机切片，先走其体检与费用确认）或本机 `imagecraft` 分层垫底（见[混合底版](references/drawing.md#混合制作本地与云端底版)与[云端配乐](references/sound.md#六云端原创配乐接入)）；未配置时无痛回退纯代码与内置合成。

---

## 片场三阶生成流（遇到全新冷门题也不慌）

不要从文字需求一步硬写几百行 `seek(t)`。无论什么题材，严格走完下面三个低认知负荷台阶：

### 一、设计阶段：受众处境与「张力物化」命题（先写进 `brief.md` 与 `scene.js` 头部）
1. **受众、语境与唯一带走判断**：谁在什么场景下看、前 2 秒靠什么停住目光、看完只记住哪唯一一句话？主动砍掉次要功能与“报菜名”，把 **60–70% 篇幅押在 1–2 个可亲眼验证的高潮证据时刻**。
2. **张力物化（Tension-to-Physics）**：把抽象业务或原理转译成一个**关掉全部文字也能看懂的动态物理/空间系统**——商业片走「失控摩擦 ↔ 可验证因果动作 ↔ 秩序释放」；讲题/复盘必先演「直觉碰壁或反常痛点（Necessity）」再出公式与通解。写清画面中央到底是什么具体物件在堆积、挤压、分流、聚焦、舒展或越过临界点（换道无关题仍成立的套话不算）。
3. **从物性推导视听世界（禁套封闭模板）**：底色、材质、字族、声音职能（无鼓微拟音 / 器乐呼吸 / 滤波脉冲 / 人声+实景声效）从本题真实物性与时辰生长。**暗色系较难做好，默认优先低眩光高质感亮调**（仅在光学辉光、暗房或强戏剧反差时谨慎启用暗底并严守去霓虹纪律）；结尾落版随世界气质自由收束，不必千篇一律切黑尾卡。

### 二、定妆阶段：3 张美术静帧门禁（Styleframe-First Gate）
写完主视觉绘制层后、渲染整片视频前，必须先用 `render.mjs index.html stills out/styleframes <t1> <t2> <t3> --scale 0.5 --jpg` 导出代表 **「起势张力 / 核心高潮 / 收尾落版」** 的 3 张定妆帧并亲眼自审：
- 盖住全部文字，主体构图、光影与材质像一张能单独发在设计网站上的剧照，还是像简笔画/平庸监控后台？
- 色调是否自洽于本题物性，没有滑回廉价暗黑发光框或千篇一律暖米白？
- 此刻唯一要读的主角信息是否完整、锐利，其余背景是否主动退后？**静帧不过关当场重写画法，绝不带病进整片渲染。**

### 三、实施阶段：密度换挡、视线顺接与声画同源
- **松紧换挡（拒绝匀速翻页）**：高密快切或并发状态流（`0.2–0.45 s`）须与 **`3.5–7 s` 慢呼吸微距深潜**（可用 `kit.js` 的 `macroFocus` 做 `≥1.8×` 局部放大，结果刷新后留稳 `0.8–1.5 s` 阅读期）成对形成节奏反差；换镜时用**视线顺接（Eye-Trace）**让上一镜视觉焦点自然落到下一镜焦点。
- **双时间尺度与纯函数时间**：微观控件响应走 `70–350 ms`（`kit.js` `uiMotion` + `span(t,a,b)`），宏观运镜 `0.5–1.8 s`；一切运动由 `seek(t)` 纯函数驱动，**严禁 CSS `transition` / `@keyframes`**。
- **声画同源与收束**：同一张 `meta.events`（或 `data.js`）同时驱动画面与 `sound.js`；宣传片、片头等高能段结尾前 `2–3 s` 抽空主律动或调 `tailDrop(m.music, tDrop, { targetDb: -18 })` 使响度骤降 `≥12 dB`，留余韵托住落版。

---

## 按轨道分流与按难题拆借工艺架

进入一条轨道后不混读另一轨道体裁话术，但底层工艺与手法库跨轨道按需拆借：

| 轨道 | 适用任务 | 必读指南 |
|---|---|---|
| **轨道 A · 课程、讲题与硬核科普** | 数学公式推演、物理与力学分析、算法/工程机制复盘、定量科普 | **[course-and-stem.md](references/course-and-stem.md)**、[kit.md](references/kit.md)（讲题默认 `register({ captions: true })` 烧录底板字幕，`narrate.py` 默认去句首吸气 + 多音字门禁） |
| **轨道 B1 · 软件演示与产品宣传** | 真实软件操作、产品发布片、硬件/空间系统演示（需 3D PBR/光追大片时加读 [spectacle-3d.md](references/spectacle-3d.md)） | **[explain-and-demo.md](references/explain-and-demo.md)**、[graphic.md](references/graphic.md)、[sound.md](references/sound.md)、[review.md](references/review.md)（产品须在真实使用载体里出镜并兼顾母题动效） |
| **轨道 B2 · 歌曲 MV** | 叙事 MV、声画通感与三维奇观 MV（第二档加读 [spectacle-3d.md](references/spectacle-3d.md)） | 先跑 `songmap.py`，再读 **[music-video.md](references/music-video.md)**、[drawing.md](references/drawing.md)、[review.md](references/review.md)（大段落对齐音乐结构，切点可落重拍、唱词起音或乐句呼吸，不机械每拍硬切） |
| **轨道 B3 · 电影感短片与片头** | 氛围短片、材质奇观、播客/栏目/发布会高节奏片头 | **[cinematography.md](references/cinematography.md)**、[spectacle-3d.md](references/spectacle-3d.md)、[graphic.md](references/graphic.md)、[sound.md](references/sound.md)、[review.md](references/review.md) |

**按表达难题跨样例拆借（借镜头与时间机制，绝不抄原题色板与外壳）**：

| 你正在解决什么表达难题 | 去哪拆借手艺 | 核心机制（附反抄皮提醒） |
|---|---|---|
| 复杂界面/系统字太小、看不清因果动作 | [inspiration.md · 微距证据](references/inspiration.md) · [macro-evidence-dual](examples/moves/macro-evidence-dual/brief.md) · [popout-card](examples/moves/popout-card/brief.md) | `macroFocus` `≥1.8×` 放大核心控件与结果，其余背景虚化退后；双皮肤示范如何换掉原色板 |
| 抽象原理或机制容易退化成静态 PPT 换标签 | [inspiration.md · 固定参照越临界](references/inspiration.md) · [anchor-critical-dual](examples/moves/anchor-critical-dual/brief.md) · [sky](examples/sky/brief.md) | 锁定一层跨镜不动的物理/空间参照系，拨动单参数连续越过临界点；不用 `stem-lesson` 固定外壳 |
| 多卖点或片头容易平铺匀速、前 3 秒抓不住人 | [inspiration.md · 定锚快切与尺度反转](references/inspiration.md) · [editorial-cuts](examples/moves/editorial-cuts/brief.md) | `0.22–0.25 s` 定锚硬切 / `88%→4%` 极巨到极微反差，紧接慢呼吸深潜段 |
| 画面层次拆解或时间线容易画成扁平网页盒 | [exploded-layers](examples/moves/exploded-layers/brief.md) · [depth-timeline](examples/moves/depth-timeline/brief.md) · [transit-map](examples/transit-map/brief.md) | 平面→等轴测拆层→合拢一镜到底；焦平面随镜头推进与假厚度深度虚化 |
| 想跳出“单一模板味”、拓宽开放美学方向 | [inspiration.md · 开放美学光谱](references/inspiration.md) · [look.md](references/look.md) · [sound.md](references/sound.md) | 观摩社论纸感、瑞士网格、日光玻璃、拉丝金属、自然人文与克制暗房如何各自自洽，再按本题物性重写 |

另有：[人声生成与声音卡](references/voice.md)、[运动与缓动曲线](references/motion.md)、[核心画面构思](references/pictures.md)、[外部素材剪辑单](references/editing.md)、[已有 SRT 字幕导入](references/timed-text.md)。

---

## 命令速查

| 目的 | 命令 |
|---|---|
| 环境与显卡负载探测 | `node <kit>/doctor.mjs` |
| 生成旁白（默认自动去句首吸气 + 多音字门禁） | `python <kit>/narrate.py cues.json vo/ --voice teacher --style lesson --takes 2`（显卡忙时 `--device cpu --takes 1` 或 `--engine edge`） |
| 讲题纯净音轨 / 配乐合成与响度体检 | `node <kit>/audio.mjs index.html -\|score.html out/audio.webm [--vo vo/] [--srt output/captions.srt]` · `node <kit>/mixcheck.mjs index.html score.html out/mix.png` |
| 三帧定妆静帧 / 1:1 局部 / 联系表 / 切点条 | `node <kit>/render.mjs index.html stills out/styleframes 1.5 10.0 18.5 --scale 0.5 --jpg` · `stills … --crop x,y,w,h --jpg` · `sheet out/sheet.jpg --every 2` · `strip out/strip.jpg --at 9.8` |
| 草稿快渲 / 1080p 正式母带 | `node <kit>/render.mjs index.html video out/pic.mp4 [--draft] [--fps 60] --audio out/audio.webm --mux output/final.mp4` |
| 版面碰撞、字幕与成片镜头表检查 | `node <kit>/boardcheck.mjs index.html [--every 3]` · `node <kit>/textcheck.mjs index.html` · `python <kit>/shotlist.py output/final.mp4 [--mode lesson]` |
| 歌曲地图 / 歌词导出 / 原声合片 | `python <kit>/songmap.py song.m4a out/song --lyrics` · `node <kit>/captions.mjs out/song/lyrics.srt lyrics.mjs --no-overlap` · `python <kit>/mux_original.py out/pic.mp4 song.m4a output/final.mp4` |

---

## 交付前硬核对清单

- [ ] **诚实披露**：显卡降档、未亲耳试听（仅核对 `-16 LUFS` 与频谱）、或抽象替代之处均在回复中如实说明。
- [ ] **三帧定妆与首帧完整**：确实审过起势/高潮/落版 3 张定妆静帧并迭代；首帧即完整构图（非黑屏），画面无帧号或调试线。
- [ ] **话画一致与纯净口播**：画面兑现所述因果与物理量；讲题烧录底板字幕且大标题不复读口播；多音字逐处确认，无句首重吸气声。
- [ ] **质感与视线焦点**：主体一眼可辨且过质感关；此刻要读的信息完整不被裁挡虚化，其余背景退后；未跨题照抄示例色板或固定外壳。
- [ ] **自动化检查与解码抽帧全过**：`boardcheck.mjs` / `textcheck.mjs` 清零碰撞与越界；`shotlist.py` 标出项已处理或有明确理由；最终交付确为 `1920×1080`（宣传/片头优先 `60fps`，讲题 `30fps`）并经 `ffmpeg` 解码抽帧核验。
