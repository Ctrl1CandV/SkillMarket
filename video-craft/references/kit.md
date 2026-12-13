# 工具包

`kit/` 里有两类文件。

- **浏览器里用的模块**：
  - `kit.js`：缓动、弹簧、随机数、颜色、字体、注册函数，以及跟随录音的 `songAt`、`envAt`、`pulse`。
  - `lesson.js`：课程、讲题与硬核科普 SVG 引擎：支持五套开放起手色板（`ivory`/`paper`/`blueprint`/`chalk`/`slate`）与任意自定义语义主题 `resolveTheme`、离线同步 MathJax v3 公式编译（`\id{key}{expr}` 子项寻址、`role: 'label'` 图内短标豁免）、跨步弧线平滑变形 `morphFormula`、子项信号框 `highlightPart`、词级旁白时间线 `buildTimeline`、无重影分幕序列器 `actAt`、2D/3D 焦点相机、坐标系与函数曲线、工程标尺 `svgRuler`、力矢量剥离闭合 `svgMorphArrow`、极坐标轨迹扇 `svgLocusFan` 及可选具象参考模具（`svgMediaTank`/`svgStepColumns`/`svgCard`/`svgNodeBox`/`svgArray`）。详见[课程与讲题制作指南](course-and-stem.md)。
  - `stage.js`：第一档产品演示、软件界面与空间转场的纯函数调度原语（无绑定配色）：零过冲微弧线指针与定点点击波纹（`cursorAt`、`drawCursor`）、计入圆角安全内接框的无漏边穿屏相机（`throughScreen`、`cssStageTransform`、`applyStageCamera`）、两阶段原地形变与轨迹移位（`morphMoveRect`、`lerpRect`、`arcPoint`）及防跳位跳字格式化（`rollNumber`）。详见[产品宣传与软件演示](explain-and-demo.md)。
  - `stage3d.js`（+ `kit/vendor/three/` 离线 Three.js r160）：**第二档重装绚丽视效引擎**——线性浮点帧缓冲、5 级 Karis 防闪烁 HDR 泛光 + `ACESFilmic` 色调映射 + 边缘微色散后期合成器 `createStage3D`、程序化摄影棚柔光箱 `studioEnv`、动态掠光灯组 `addStudioRig`、物理材质 `pbrMaterial`（金属/钛合金/折射水晶玻璃/薄膜虹彩/清漆陶瓷/自发光灯丝）、多段平滑倒角实体 `roundedSlab`、千枚三维实例场 `instancedField` 与窄焦环绕推拉相机 `orbitCamera`。详见[第二档：重装绚丽视效指南](spectacle-3d.md)。
  - `scene3d.js`：一份场景模块两种出图。`liveScene` 在 `stage3d` 里实时搭起来，秒级预览构图、机位和节奏；`cyclesPlates` 把同一场景经 Cycles 路径追踪渲出的线性帧接回同一条后期链。要照片级真实的镜头用后者出母带，见[下文](#scene3djs实时预览与-cycles-母带)。
  - `draw.js`：分层、噪声、光晕与 bloom、侧边羽化体积光束 `lightBeam`、预缓存幂律散景 `bokeh`、山脊剪影、视差相机、纯函数手持呼吸 `handheld`/`withHandheld`、逐渐画出的线、暗角和颗粒。
  - `graphic.js`：版面式动态设计的零件：纸面、网格、色条、角标、逐字解出的标签、大字进场、卡片、刻度圆环、波形、平面着色的 3D 形体，以及三种遮罩转场。
  - `shader.js`：把一段 GLSL 片元着色器变成一张可叠加的画布，画星云、极光、烟和液态光；传 `{ sdf: true }` 额外注入 3D 光线步进（Raymarching SDF）与薄膜虹彩/ACES 调色函数库。
  - `sound.js`：自然高频阻尼房间/大厅混响与可选磁带柔饱和混音台、合成乐器（含 FM 电钢 `epiano`、单声道泛音超低音 `subBass`、通透钟琴 `glass`）、触感界面拟音（确定性微点击 `uiClick`、空气滑擦 `swipe`）、独立侧链呼吸 `sidechain` 与人声避让 `duck`，测响度并编 Opus/WebM。
- **Python 工具**：`gpu.py` 采样显卡利用率、空闲显存并解析本地离线模型缓存；`songmap.py` 给歌曲做地图；`shotlist.py` 给成片列镜头表并标出可疑剪辑（支持 `--mode lesson` 讲题模式与 `--song` 唱词起音/重复乐段比对）；`narrate.py` 生成旁白并导出逐词时间戳 `words.js`；`blender_bridge.py` 为本机已装 Blender 时的第二档无头渲染提供跨版本（3.6/4.2+/5.x，5.2 LTS 实测）摄影棚、材质、AgX 泛光与 `songmap` 拍点采样桥接；`cycles_render.py` 在 Blender 里重建 `scene2blend.mjs` 导出的场景并用 Cycles 渲出线性 `.hdr` 帧；`texgen.py` 用频域噪声生成可无缝平铺的石材、拉丝、指纹污迹、木纹、墙灰、书页贴图，实时和 Cycles 两边读同一组 PNG。需要 Python 3.9+、NumPy 和 FFmpeg。
- **Node 命令行工具**：渲染、版面碰撞检查（`boardcheck.mjs`）、出音轨。它们通过 Playwright 驱动无头 Chromium 打开场景页，逐帧调用 `__seek(t)` 截图，再交给 ffmpeg 编码。
- 图片、录屏或其他引擎的镜头已有文件时，可单独用 `cut.mjs` 做有声动态分镜或最终组装，只依赖 Node 与带 libx264 的 FFmpeg。格式和可复制的命令见[剪辑单](editing.md)。

## 安装与环境

在项目里装上 playwright-core 和浏览器：

```text
npm i -D playwright-core
npx playwright install chromium        # 或 chromium-headless-shell
```

找不到工具时，用环境变量指定：

| 变量 | 作用 |
|---|---|
| `VC_NODE_MODULES` | 含 `node_modules/playwright-core` 的目录（默认依次找当前目录、kit 目录） |
| `VC_CHROME` | Chromium 或 chrome-headless-shell 的可执行文件 |
| `VC_FFMPEG` | ffmpeg 路径（默认用 PATH 里的） |
| `VC_FFPROBE` | ffprobe 路径（默认取 ffmpeg 旁边的同名文件），供 `shotlist.py` 与 `mux_original.py` |
| `VC_PYTHON` | doctor 检查的 Python（默认 `python`）；装了 VoxCPM 的环境另建时指向它 |
| `VC_VOXCPM` | VoxCPM 模型目录或 Hugging Face id（默认优先离线发现本机 ModelScope/HF 缓存中的 `VoxCPM1.5`） |
| `VC_WHISPER` | faster-whisper 模型目录或名字（默认优先离线发现本机缓存中的 `large-v3-turbo`），供 `songmap.py --lyrics` 与 `narrate.py` 词级对齐 |
| `VC_BLENDER` | Blender 可执行文件路径，供 `doctor.mjs` 优先探测。运行 Cycles 命令时，若 `blender` 不在 PATH，把命令里的 `blender` 换成带引号的可执行文件路径。 |
| `VC_SOFTWARE_GL` | 设为 `1` 时强制无头浏览器走 SwiftShader 软件渲染，避开高占用物理显卡 |

有些沙箱需要额外设置 `LD_LIBRARY_PATH`（缺系统库时）和 `FONTCONFIG_FILE`（没有中文字体时）。`node kit/doctor.mjs` 会报告浏览器、WebGL、WebCodecs、语音与 FFmpeg 编码器。它按 `VC_BLENDER`、PATH、系统常见安装位置的顺序试运行 `blender --version`。找不到时会提示如何指定可执行文件；不需要 Cycles 时可继续用内置渲染器。

Ubuntu/WSL 上 `sudo apt install ffmpeg` 就够了（22.04 的 4.4.2 自带 libx264 和 aac）。目标文件名写成 `.mp4` 时，`render.mjs` 输出 H.264（yuv420p、faststart），合入音轨时转成 AAC 192k。实测 28 秒的 DOM 宣传片在 crf 18 下约 19 MB；带颗粒的片子码率更高，59 秒约 41 MB，用于网络分享时可以用 `--crf 20`–`23`。

只有最简 ffmpeg 时（只有 libvpx），交付 WebM：VP9 视频加 Opus 音频，Chrome、Edge、Firefox、VLC 都能播。需要 MP4 时，在有完整 ffmpeg 的机器上转一下：

```text
ffmpeg -i film-av.webm -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart film.mp4
```

## 显卡忙或查不到时

`doctor.mjs` 会报告显卡状态并给出提示，照它的提示处理：

- `gpu.state === "present_but_inaccessible"` 表示查不到，不等于没有显卡。请用户在普通终端运行 `nvidia-smi` 核实。
- `gpu.busy === true`（占用 75% 以上）或 `!gpu.voxcpm15_safe`（空闲显存不足 4096 MiB）时，先向用户说明占用，再请用户选：用 `--device cpu --takes 1` 跑本地 VoxCPM1.5，用 `--engine edge` 配音，等待，或明确允许 `--force-gpu`。无人可问时走 `--device cpu --takes 1` 并在交付里说明。
- 显卡忙时无头渲染设 `VC_SOFTWARE_GL=1`，加 `--draft` 只做构图预览；重度三维或 Cycles 母带等显卡空出来再渲染，不用软件渲染硬跑 1080p 三维。
- 显卡忙时不在后台调起本机的生图（imagecraft、ComfyUI）；生图、配音和 Cycles 一个一个来。
- `--engine edge` 的音色对应：`teacher` 用 `zh-CN-XiaoxiaoNeural`，`promo` 用 `zh-CN-YunxiNeural`，`story` 用 `zh-CN-YunjianNeural`，英文用 `en-US-AriaNeural`。

## 场景页的约定

```html
<div id="stage"><canvas id="cv" width="1920" height="1080"></canvas><div id="caps"></div></div>
<script type="module" src="scene.js"></script>
```

```js
import { register, loadFonts } from '<kit>/kit.js';
function seek(t) { /* 根据 t 画出这一帧 */ }
await loadFonts([['Noto Sans SC', 'fonts/NotoSansSC-Bold.otf', { weight: '700' }]]);
register({ duration: 28, fps: 30, width: 1920, height: 1080, seek, meta: { events } });
seek(0);
```

- 逐帧导出会按任意顺序调用 `seek(t)`。同一个 `t` 要得到同一帧，由它直接计算并更新 DOM、SVG 或画布。不要用 CSS `transition`、`animation` 或 `@keyframes` 驱动视频画面：无头截图会禁用浏览器动画，跳序取帧也不能依赖上一帧。
- 有异步素材时让 `seek(t)` 返回 Promise，完成取帧和绘制后再 resolve，截图会等待。长录屏、实拍和其他已经渲染的片段直接放进剪辑单更省资源。
- 画布、DOM、SVG、WebGL 可以混用。WebGL 在软件 GL（SwiftShader）上很慢，按 1/3 分辨率渲染再放大到 2D 画布上，天空就是这样做的。
- 页面用 `file://` 打开，取媒体文件时 `fetch` 会失败。字体用 `FontFace` 加载；音频交给 Node 读成 base64 再传给页面（`--vo` 已经处理好）。

## kit.js

| 名称 | 用途 |
|---|---|
| `clamp, lerp, inv` | 基础插值；`inv(a,b,x)` 把 x 映射到 0–1 |
| `ease.{linear,out,outSoft,in,inOut,inOutSoft,back}`、`bezier()` | 缓动曲线 |
| `seg(t, t0, dur, ease)` / `span(t, t0, t1, ease)` | 持续 `dur` 或绝对区间 `[t0, t1]` 的 0–1 进度 |
| `uiMotion.{decel,std,snap,spring}` / `macroFocus(ctx, W, H, fx, fy, scale, p)` | 控件响应的缓动曲线和平滑局部放大。放大尺度以[操作可读性](explain-and-demo.md#二四条制作底线)为准 |
| `kf(t, keys, log)` | 关键帧轨道：`[[t, v, ease?], …]`，`log=true` 时在对数空间插值 |
| `spring(s, {stiffness, damping})` | 弹簧阶跃响应，s 是开始后经过的秒数 |
| `rng(seed)` | 带种子的随机数（mulberry32） |
| `hex, mixHex, rgba` | 颜色工具 |
| `loadFonts(list)`、`FONT_STACK` | 预加载字体，失败时只警告；CSS 后备字体栈 |
| `register({...})` | 注册 `window.__video` 和 `window.__seek`；加 `captions: true`（或 `{ size, bottom, maxChars, style }`）把 `meta.cues` 烧成底部单行字幕：按逐词时间换行，逗号句号换成空格、保留问号叹号，1080p 默认 48 px、离底 81 px，白字压半透明深色底板（浅底深底都读得清，`style` 可改），元素 `#captions`，`textcheck`/`boardcheck` 都会检查。`captionChunks(cues)` 可单独拿来排字幕 |
| `frameTime(t, fps?)` | t 所在输出帧的起始时间（fps 默认取 `register` 的值）；读数、计数和逐字文字用它取值，开 `--shutter` 运动模糊时不叠重影 |
| `songAt(map, t)` | 歌曲 t 秒处的拍、小节及相位，所在段落和段内进度，响度、低频、高频，低频重音 `kick`、高频 `snap`（取自 `accents`，约每小节一次），正在唱的那句 `line`。`map` 来自 `songmap.js` |
| `envAt(curve, fps, t)`、`pulse(hits, t, decay, minStrength)` | 读逐帧曲线；最近一次击打后衰减的脉冲 |

## stage.js

用法与分镜示例见[产品宣传与软件演示](explain-and-demo.md)。所有函数只返回纯状态或按调用方传入色值绘制，不预设任何设备外观或固定配色。

| 名称 | 用途 |
|---|---|
| `arcPoint([x0,y0], [x1,y1], k, {bend})` | 两点间的微弧二次贝塞尔插值，起止严格落点、零过冲 |
| `lerpRect(a, b, k)`、`morphMoveRect(from, to, kMorph, kMove, {midW, midH, bend})` | 矩形插值；“先原地形变、再沿弧线飞入目标位”两阶段平滑过渡 |
| `cursorAt(t, waypoints, {pressDur, rippleDur, bend, moveEase})` | 根据路标 `[{t, x, y, click?, travel?, settle?, dwell?}]` 计算指针位置、按压缩放与钉在点击处的波纹 `{x, y, press, clicking, ripple}` |
| `drawCursor(ctx, state, {kind, size, fill, stroke, accent})` | 在 Canvas 上画指针（`'arrow' \| 'dot' \| 'ring'`）与定点波纹；DOM 场景可直接读 `cursorAt` 状态 |
| `throughScreen(k, screenRect, viewport, {borderRadius, pose0, origin, safety})` | 对数缩放 + 提前展平三维倾角 + 圆角安全内接框对齐，`k=1` 时四边与圆角完全越出画幅不漏黑边 |
| `cssStageTransform(state, {perspective})`、`applyStageCamera(ctx, state, fn)` | 将 `throughScreen` 状态分别应用到 DOM `transform` 或 Canvas 2D |
| `rollNumber(v0, v1, k, {decimals, prefix, suffix, locale, padStart})` | 滚动读数格式化（配合等宽数字字体防抖动） |

## draw.js

[用代码画出完成的画面](drawing.md)讲什么时候用哪一个；颜色参数同时支持 `[r, g, b]` 数组与 `'#rrggbb'` 字符串。

| 名称 | 用途 |
|---|---|
| `layer(w, h)` | 离屏画布：光层、人物层、缓存的静态背景 |
| `noise(seed)` → `n(x, y)`、`n.fbm(x, y, oct)` | 0–1 的平滑噪声与分形和：雾、云、山脊、抖动 |
| `bloom(ctx, src, {base, amount, radii})` | 把光层叠加两层模糊副本，让光像光 |
| `glow(ctx, x, y, r, color, alpha)` | 柔和的径向光 |
| `lightBeam(ctx, x0, y0, x1, y1, w0, w1, color, alpha, {layers, blend})` | 侧边自然羽化的体积光束（窗光、路灯锥、舞台光柱；亮底传 `blend: 'source-over'`） |
| `bokeh(ctx, seed, count, cam, t, {w, h, color, depth, rMin, rMax, alpha, blend})` | 预缓存幂律散景光斑，支持相机视差与无缝循环漂移（无需逐帧 `ctx.filter`，软件渲染极快） |
| `ridge(seed, width, {base, amp, scale, steps})`、`fillRidge(ctx, ys, fill, {dx, bottom})` | 山脊、沙丘；`steps` 给出平顶，成为屋顶和城市 |
| `view(ctx, cam, depth, fn)` | 对一层套相机 `{x, y, z, rot}`；depth 越小越远，相机动时产生视差 |
| `handheld(t, {amp, rot, speed, seed})`、`withHandheld(cam, t, opts)` | 纯函数手持相机有机微呼吸，让停留长镜头保持生命力（背景层注意留出血边距） |
| `strokeTo(ctx, pts, k)` | 按长度画出折线的前 k（0–1），返回笔尖位置 |
| `finish(ctx, frame, {vignette, grain})` | 收尾的暗角与逐帧颗粒 |
| `mix(a, b, k)`、`css(c, a)` | `[r,g,b]` 颜色混合与转成 CSS |

## graphic.js

零件表、可试时长和用法见[版面式动态设计](graphic.md)，完整用法见[地铁图示例](../examples/transit-map/scene.js)。约定：

- 画出来的零件（`grid`、`rule`、`ring`、`ruler`……）收 `k`，0–1 的线性进度，零件自己缓动；有自己节奏的零件（`label`、`headline`、`card`）收 `s`，开始后经过的秒数，负数时不画，可选 `exit` 是开始退场后的秒数。
- 转场 `wipe`、`iris`、`halftone` 收线性的 `k` 和一个画下一镜的函数 `(ctx) => …`：先画上一镜，再调用转场。
- `MONO`、`SANS` 是等宽和中文黑体的字体栈。颜色写成 `#rrggbb`。收尾的 `finish` 在 draw.js 里。

## stage3d.js（第二档重装 3D PBR 与 HDR 泛光引擎）

材质、用光与分镜见[第二档：重装绚丽视效指南](spectacle-3d.md)。在 `--draft` 下自动半分辨率快渲，`VC_SOFTWARE_GL=1` 下自动关闭多重采样避开软件光栅化退化。

| 名称 | 用途 |
|---|---|
| `THREE, GLTFLoader` | 直接重导出离线 `kit/vendor/three/` 模块，支持 `file://` 无映射直接加载 `.glb` |
| `createStage3D(w, h, {fov, bg, scale, exposure, bloom, bloomThreshold, bloomRadius, dispersion, vignette, grain, dof, ao})` | 创建带线性浮点帧缓冲、5 级 Karis 防闪烁泛光、`ACESFilmic` 色调映射与边缘微色散的三维舞台；`seek(t)` 内调 `stage.render(t)` 后把 `stage.canvas` 画入主画布或直接挂载。可选后期（默认关，开了多一遍深度渲染）：`dof: {focus, fStop, sensor = 24, maxRadius = 24, maxSamples}` 是和 Blender/Cycles 同一模型的镜头景深（`focus` 为沿视轴的米数，每帧可改 `stage.post.dof`），微距产品镜头用 f/8–f/11 才不像微缩模型。每个像素只在可能照到它的虚化半径内采样，约每 2 像素一个采样、上限 `maxSamples`（显卡 512，软件渲染 64），采样图案每个子帧都换，`--shutter` 的平均顺带把噪声也平均掉；`ao: {radius, intensity}` 是屏幕空间环境光遮蔽（`radius` 按场景尺度取，手机约 0.004、房间约 0.03），补按键缝、物体压在桌面的暗线，但从正上方看进深凹腔时遮不住，这类地方要把材质的 `envMapIntensity` 压低当烘焙遮蔽。物体设 `userData.afterPost = true`（对焦处的玻璃）会在景深和 AO 之后再画：透过它看到的背景照常虚化，它自己保持清晰，仍挡得住后面的东西、仍投影 |
| `studioEnv(stage, panels, {domeTop, domeBottom, domeIntensity, feather})` | 在注册前**一次性**用 `PMREMGenerator.fromScene` 烘焙 HDR 摄影棚柔光箱与环灯反射环境（严禁在 `seek(t)` 里每帧调用）。`feather`（全局或单个灯板，0–0.5）让灯板边缘像柔光箱一样渐隐，并自动放大面积保持总光量；只在近镜面表面（水晶、玻璃、清漆、抛光金属，粗糙度 ≲ 0.1）上看得出差别。平整的大面反射一个灯板时会整面同时亮，要一条光带扫过就用窄条灯板 |
| `addStudioRig(stage, {keyColor, keyIntensity, rimColor, rimIntensity, ...})` | 添加实时方向/轮廓光组，在 `seek(t)` 里调 `rig.sweep(angleRad, lift)` 让高光沿倒角流动 |
| `pbrMaterial(presetOrOpts, overrides)` | 构建物理材质（预设起点 `'metal'` / `'titanium'` / `'glass'` / `'crystal'` / `'iridescent'` / `'ceramic'` / `'matte'` / `'emissive'`，可覆盖全部颜色与物理参数） |
| `roundedSlab(w, h, d, {radius, bevel, segments})` | 生成多段平滑圆角与切面法线的三维实体（替代生硬直角 `BoxGeometry`） |
| `instancedField(geo, mat, count, (i, obj, col, t, extra) => ...)` | 驱动成百上千枚三维实例随 `t` 与音乐 `kick`/`energy` 矩阵及颜色更新 |
| `orbitCamera(camera, {target, radius, azimuth, elevation, roll, fov})` | 纯函数球面推拉、荷兰角倾斜与变焦相机控制 |
| `loadGLB(url, {scale, fitSize, center, ground, aoIntensity, emissiveIntensity, envMapIntensity, materials})` | 异步载入 `.glb`/`.gltf`（如 `meshcraft` 导出的多部件/烘焙 AO/骨骼动画模型），支持用 `fitSize` 将任意单位（如 Sculta `mm` 转米后的 `0.09`）自动归一到目标场景尺寸、归中贴地、接好 `aoMap`、将带自发光的材质提亮至 HDR 泛光阈值，并支持按具名部件传 `materials: { 部件名: pbrMaterial(...) }`（用于给过完 Hullyeah AO 烘焙的玻璃或灯珠恢复透射/泛光），返回 `{root, parts, animations, mixer, update(t, clipIndex), gltf}`（`update(t)` 确定性驱动 `AnimationMixer.setTime(t)`） |

## scene3d.js（实时预览与 Cycles 母带）

什么时候该用 Cycles 出母带，见[第二档指南](spectacle-3d.md#五要照片级真实就用-cycles-出母带)。这里只讲接口。

一个场景模块 `scene.mjs` 只写数据和纯函数，实时和 Cycles 两边读同一份，所以构图、机位、灯位、节奏在实时预览里定好，Cycles 渲出来就是同一个镜头：

| 导出 | 内容 |
|---|---|
| `META` | `{ duration, fps, width, height }` |
| `ENV` | `{ hdri, intensity, rotation, background, panels: [{ name, pos, target, size: [w, h], color, strength }] }`：HDRI 只管照明和反射，镜头里看到的背景是纯色 `background`；`panels` 是单面发光的矩形灯板 |
| `POST` | 两边共用的 `createStage3D` 后期（`exposure`、`bloom`、`vignette`、`grain` 等） |
| `MATERIALS` | `{ 名字: { color, metalness, roughness, ior, transmission, thickness, clearcoat, iridescence, map, roughnessMap, normalMap, uvScale, attenuationColor, ..., three: {…}, blender: {…} } }`，`three`/`blender` 里写只对一边生效的覆盖 |
| `build(THREE)` | 返回 `{ nodes: [{ name, parent?, geometry?, material?, pos?, rot? }], lights: [{ name, type: 'spot', color, intensity, angle, penumbra, radius, shadowMap?, shadowRadius? }] }`；只支持聚光灯，单位米，强度按 Three.js 单位写，导出时换算成瓦 |
| `pose(t)` | 返回 `{ camera: { pos, target, fov, focus, fStop, maxBlur }, nodes: { 名字: { pos, rot, scale } }, lights: { 名字: { pos, target, intensity } } }`，每帧调用 |
| `THREE_EXTRAS` | 可选，只给实时那边：`ao`、`contact`（接触阴影）、`fills`（按时间手调的半球补光，充当反弹光）、`shadowType`（`'vsm'` 默认，柔边按每盏灯的 `shadowRadius` 模糊；`'pcf'` 见下）。拿来让预览不飘，不要拿来追 Cycles 的效果 |

| 名称 | 用途 |
|---|---|
| `liveScene(S, sceneUrl)` | 实时页：`import * as S from './scene.mjs'; await liveScene(S, new URL('./scene.mjs', import.meta.url))`，之后照常 `render.mjs` 出静帧、联系表、`--draft` 预览或成片 |
| `cyclesPlates(S, framesDir, base)` | Cycles 页：把 `framesDir/f_0001.hdr…` 当画面，走和实时同一条泛光、ACES、暗角、颗粒；`render.mjs` 出片时不加 `--shutter`，Cycles 帧自带 180° 运动模糊 |
| `loadEnv`、`makeMaterials`、`buildScene`、`applyPose`、`contactShadow`、`platePlayer` | 上面两个入口的零件，自己拼页面时用 |

```bash
node <kit>/scene2blend.mjs scene.mjs out/cycles                       # → scene.json + mesh.bin
blender -b --factory-startup --python <kit>/cycles_render.py -- --scene out/cycles --out out/cycles/frames \
  --samples 256 --noise 0.01 --still 60,240,420                         # 先渲几张静帧核对
blender -b --factory-startup --python <kit>/cycles_render.py -- --scene out/cycles --out out/cycles/frames \
  --samples 256 --noise 0.01                                            # 再渲整段（或 --frames 1-240）
node <kit>/render.mjs b.html video out/shot.mp4
python <kit>/texgen.py assets/tex stone wood                            # 可选：生成可平铺贴图
```

流程：先用实时页出联系表和 `--draft` 预览，把构图、机位运动、光扫过的时机定下来（几秒一张，不要在 Cycles 上试错）；再导出、`--still` 渲三四张关键帧，经 `cyclesPlates` 页核对亮度、焦点和材质；最后渲整段出片，字幕和标题照常在网页里叠 2D，抽帧验收首尾帧和光扫过的几帧。HDRI 可从 Poly Haven（CC0）下载，下载前先征得用户同意，放在项目外的资源目录。

先按目标设置用 `--still` 渲代表帧，按耗时、帧大小和总帧数估算时间及磁盘空间，再安排整段渲染。定剪前留住线性 `.hdr` 帧。Cycles 渲染会占用显卡，与需要显卡的配音或生图串行。

实时那边的三个坑：VSM 阴影只认单面几何的正面，会被灯从背后照到的墙、隔板要用有厚度的盒子，不然光直接穿过去；一个物体站在另一个物体投下的光影图案里（百叶窗、树叶条纹里的杯子），VSM 会让它自己的影子漏光消失，这时写 `shadowType: 'pcf'`，`shadowRadius` 取 2–4 保持条纹清晰；实时玻璃写 `three: { transmission: 0, color: '#000000', fresnelAlpha: [0.03, 0.65, 3] }`，正面几乎全透、边缘更密，并自动放到景深之后再画。

## shader.js

| 名称 | 用途 |
|---|---|
| `shader(w, h, frag, {scale, uniforms, sdf})` → `{canvas, draw(t, extra)}` | 全屏片元着色器。默认注入 `t`、`res`、输出 `o` 及 `hash`、`noise`、`fbm`；传 **`sdf: true`** 时额外注入 3D 光线步进与光学函数（`rot2`、`smin`、`sdSphere`、`sdRoundBox`、`sdTorus`、`sdCapsule`、`opRep`、`thinFilm`（风格化的 cos 虹彩调色）、`thinFilmRGB(nm, cosTheta, ior)`（按 640/540/455 nm 三个波长算的物理薄膜干涉反射率，像真实肥皂膜、油膜和阳极氧化）、`aces`、`toSrgb`）。`extra` 的每个键成为一个 `float` 或 `vecN` uniform（勿与预定义名冲突），缺席帧自动置 0。示例见[着色器层](drawing.md#着色器层)与[重装绚丽视效指南](spectacle-3d.md) |

## sound.js

| 名称 | 用途 |
|---|---|
| `NOTE('F#5')` | 音名 → 频率 |
| `epiano, piano, subBass, bass, glass, pluck, warmPad, pad, tone, chime, glide` | 乐音（含 FM 电钢、笔记本外放清晰的单声道泛音超低音、通透玻璃钟琴） |
| `kick, clap, snare, hat, crash, impact` | 鼓与冲击 |
| `uiClick, swipe, pop, tick, whoosh, riser, rewind, thud, wind` | 触感界面拟音（确定性微点击、卡片空气滑擦）与环境音效 |
| `voice(m, t, id)`、`duck(bus, regions, {depth})`、`sidechain(...)` | 配音、闪避与节拍侧链。尾声相关参数见[片尾怎么收](sound.md#片尾怎么收) |
| `install(score, {reverb, irSec, irPow, irDamp, preDelay, warmth})` | 在乐谱页注册渲染入口；内置早期反射与高频阻尼混响，`warmth` 开启柔和磁带饱和（默认 `0` 透明直通）；`m.music / m.sfx / m.voice` 是三条总线 |
| `lufs, momentary, peakDb, normalize, encodeWebmOpus, toWav` | 测量与输出（工具内部使用） |

乐谱页只需要一行：`<script type="module" src="score.js"></script>`。

已有歌曲、对白或最终混音可直接传给 `render.mjs … video picture.mp4 --audio song.wav --mux final.mp4`。播放带声音的 `final.mp4`。制作局部试片时加 `--from 8 --to 12`，画面和这条全长母带都从第 8 秒取。歌曲选段如果另有源入点，先裁成从项目零点开始的音频，或用[剪辑单的音轨入点](editing.md)。检查最终母带可运行 `audiocheck.mjs final.mp4 page.html check.png`，无需配乐页。片段从场景第 8 秒开始时给检查命令加 `--scene-offset 8`，事件线会对齐到片段本地时间。

## 命令

| 工具 | 用法 | 说明 |
|---|---|---|
| `cut.mjs` | `edit.json final.mp4` | 静帧、已有镜头和可选成品音轨，按剪辑单出 MP4 |
| `captions.mjs` | `source.srt cues.mjs [--from a --to b] [--no-overlap] [--allow-draft]` | 把已核对的定时字幕转为场景模块；自动拦截未校对的 `*.draft.srt` 与 `(repeated, check by ear)` 占位词，MV 单槽字幕加 `--no-overlap` 拦截叠句，见[字幕示例](timed-text.md) |
| `render.mjs` | `page stills <dir> t… [--scale 0.5] [--jpg] [--crop x,y,w,h] [--brief brief.md]` / `sheet <jpg> [--every s] [--times a,b] [--cols n] [--w px] [--still s]` / `strip <jpg> --at t… [--offsets f…]` / `video <out.webm\|.mp4> [--draft] [--scale 0.5] [--fps n] [--crf n] [--shutter 16 [--angle 180]] [--from a --to b] [--audio track] [--srt subs.srt] [--mux out]` | `stills` 默认存 1080p PNG；给自己看图时加 `--scale 0.5 --jpg`（960 宽，一张几十 KB），查细节用 `--crop` 截 1:1 局部，不要成批读 1080p PNG（一张 1–2 MB，会撑爆模型的图片上限）；`--draft` 以 `960×540@15fps` 快渲预览（保持 `1920×1080` 场景坐标不变，严禁用于最终交付）；`--shutter k` 每帧拍 k 个子帧、取前 k·angle/360 个平均，得到只向后看的运动模糊（见[运动模糊](motion.md#快镜的运动模糊)），采集时间约乘 k；`--srt` 在合入 MP4 时封装 `mov_text` 可开关软字幕轨，只在用户要可开关字幕时用（抖音、B 站不显示它；讲题与科普的字幕用 `register({ captions: true })` 烧进画面） |
| `audio.mjs` | `page score\|- out.webm [--vo dir] [--srt out.srt] [--stems] [--target -16] [--wav out.wav]` | `score` 传 `'-'` 时无需乐谱页，直接按场景 `meta.cues` 干声与 `meta.sfx`（支持 `uiClick`/`click`/`swipe`/`glass`/`epiano`/`tick`/`pop`/`pluck`/`chime`/`thud`/`whoosh`/`glide`）合成 `-16 LUFS` 音轨；`--srt` 导出对齐字幕文件 |
| `mixcheck.mjs` | `page score out.png [--vo dir] [--from a --to b]` | 各轨瞬时响度曲线 + 事件线 |
| `audiocheck.mjs` | `media page out.png [--from a --to b] [--scene-offset s]` | 从成片解码，画频谱、包络和事件线 |
| `vo.mjs` | `dir out.js` | 量配音片段长度，写成可 import 的模块 |
| `songmap.py` | `song.m4a out/song [--lyrics] [--language en] [--bpm n] [--device auto\|cuda\|cpu]` | 歌曲地图：拍点、小节、段落、重击、能量曲线、带时间的歌词；显卡繁忙时自动切 CPU `int8` 转写 |
| `shotlist.py` | `film.mp4 [--mode general\|lesson\|mv\|promo] [--song songmap.json [--offset T0]] [--json out.json]` | 成片镜头表：`--mode lesson` 采用局部 `8×4` 网格动态感知与 4.5 秒阅读静止阈值；`--song` 识别唱词乐句起音切镜（`vocal_onset`）并预警重复乐段的画面雷同 |
| `narrate.py` | `cues.json voice-dir [--voice teacher] [--style auto\|lesson\|free] [--takes 2] [--engine voxcpm\|edge] [--device auto\|cuda\|cpu] [--force-gpu] [--readings-checked]` | 逐句旁白 WAV + `vo.js` + 逐词时间戳 `words.json`/`words.js`；内置讲稿口语流畅度门禁（拦截三四字蹦词腔、分号排比、顿号报数与 AI 报幕套话，退出码 `2`）、多音字门禁（列出“第一行”“一模一样”“长出来”这类常被读错的字和该读的音，退出码 `2`，逐处改写或确认后加 `--readings-checked`）与显卡负载护栏（占用 ≥75% 或空闲显存 <4GB 时退出码 `3`，可改传 `--device cpu` 或 `--engine edge`），见[人声](voice.md) |
| `boardcheck.mjs` | `page [--every 3] [--times a,b] [--margin 48] [--min-px 18] [--max-formulas 3] [--min-active 0.008]` | 版式无偏置的几何与视觉密度体检：检测同屏展示公式堆积（`formula_crowding`）、文字公式重叠、无底衬实线穿字（`line_crosses_label`，自动豁免带底色遮罩的标尺标签）、边距越界、过小字及过空帧，并对多框碎片化（`card_soup`）与稀疏草图（`low_visual_substance`）给出预警 |
| `gpu.py` | `[--json]` | 多次采样 `nvidia-smi` 探测显卡状态、利用率、空闲显存与 VoxCPM 安全阈值 |
| `listen_pair.py` | `old.mp4 a0 a1 new.mp4 b0 b1 pair.wav` | 从两个版本分别取完整句子，匹配响度，输出先旧后新的 PCM 听样 |
| `mux_original.py` | `picture.mp4 song.m4a final.mp4` | 从完整母带生成 MV，检查时长；兼容的音频格式直接复制，需 FFmpeg 与 FFprobe |
| `textcheck.mjs` | `page [--margin 80] [--sel '#caps .cap, #lyric, #captions']` | 自动抽检常见字幕与歌词选择器边距与最小字号（`min(W,H)/30`） |
| `montage.mjs` | `out.jpg width img…` | 几张图横排缩小 |
| `scene2blend.mjs` | `scene.mjs out-dir [--fps n] [--duration s]` | 把 `scene3d` 场景模块的几何、材质、灯、环境和逐帧位姿导成 `scene.json` + `mesh.bin`，聚光灯强度和柔边按标定换算成 Blender 的瓦数与 `spot_blend` |
| `cycles_render.py` | `blender -b --factory-startup --python cycles_render.py -- --scene dir --out frames [--samples 256] [--noise 0.01] [--frames a-b \| --still f1,f2] [--percent 100] [--blend out.blend]` | 在 Blender（5.2 LTS 实测）里重建场景，Cycles GPU 路径追踪 + 降噪，输出线性 `.hdr` 帧；1080p 每帧约 5 MB |
| `texgen.py` | `out-dir [names…]` | 生成 2048² 可平铺 PBR 贴图（石材、拉丝、指纹污迹、木纹、墙灰、书页） |
| `doctor.mjs` | — | 环境、显卡占用率与 kit Python/JS 脚本编译检查 |
| `direction.mjs` | `<brief.md> [--own look-a.html] [--exclude 03,11]` | 先检查 `brief.md` 写全了、自己的那一版定妆帧 `look-a.html` 已经做好，再从[画面方向牌](look-deck.md)里适合这种用途的牌中随机抽一张，带一个主色起点，并把抽牌结果记进 `brief.md` |
| `lookpick.mjs` | `<look-a.html> <look-b.html> [--at 秒] [--brief brief.md] [--out 目录]` | 把自己做的和照牌做的两版定妆帧取出来并排成一张图，打印选择时要回答的问题 |

速度参考（软件渲染）：DOM 场景约每秒 10 帧；带 WebGL 天空的画布场景约每秒 6 帧。

## 配合其他引擎

- **Remotion**：时间来自 `useCurrentFrame()`，原则相同。用 `npx remotion still` 渲染关键帧，用 `npx remotion render` 出成片。事件表可以写成一个 TS 常量，供 `<Audio>` 和 `<Sequence>` 共用。kit 的 `sound.js` 能在单独的页面里合成音轨，再作为 `<Audio>` 素材放进去。
- **HyperFrames、Motion Canvas、Manim**：用各自的命令出成片后，从成片截取联系表和切点帧：`ffmpeg -ss t -i film.mp4 -frames:v 1 …`，再用 `montage.mjs` 拼起来。审查顺序和问题清单照用。
- 这些引擎的 API 细节以官方文档和它们自带的技能为准（Remotion 有 `remotion-dev/skills`，HyperFrames 自带技能）；本技能只负责内容、画面、节奏、声音和审查。
