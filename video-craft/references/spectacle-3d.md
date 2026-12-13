# 第二档：重装绚丽视效指南（3D 物理材质、光线步进与 HDR 后期 / Blender 桥接）

> 走不走本档（**第二档 · 重装绚丽视效档**），看镜头需要什么、本机硬件跑得动什么。产品宣传片、MV、片头和短片里，镜头需要三维空间、物理材质和真实光照，硬件又允许时，就用最强的路线：三维 PBR、HDR 后期和光线步进，有 Blender 时用 Cycles 出母带。硬件不够时，在本机条件内选能做到最好的那条。
> 目标不是绑定某一款软件，而是兑现真正的电影级三维光影与视听冲击力，同时守住**不锁死固定画风**的创作自由。

---

## 一、双引擎自适应路线（效果达标优先，不强绑单一工具）

开工先看 `node <kit>/doctor.mjs` 的 `three`、`blender` 与 `gpu` 字段，按本机条件与镜头需求选路：

| 路线 | 适用场景 | 核心武器与优势 |
|---|---|---|
| **路线 A · 内建零安装 3D PBR + HDR 泛光 + SDF 光线步进（默认主力）** | 风格化、图形化的三维：千枚三维阵列声画共振 MV、液态金属/虹彩流体奇观、抽象材质与概念揭晓、硬件结构拆解与风格化微缩世界（房屋/船只/森林）、多镜头快节奏宣传；以及所有三维镜头的构图、机位和节奏预览。画面卖点是“像真的”时走路线 B | 直接使用随包内建的 **`kit/stage3d.js`**（Three.js r160 `MeshPhysicalMaterial` 金属/清漆/玻璃透射/薄膜虹彩 + 程序化摄影棚柔光箱 `studioEnv` + 5 级 Karis 防闪烁 HDR 泛光 + `ACESFilmic` 色调映射 + 边缘微色散）与 **`kit/shader.js` `{ sdf: true }`**。遇到需要布尔开孔、多段 CNC 倒角、滚花、渐开线齿轮、实例化场景或骨骼机构动画的资产时，可用 `capability-kit` 的 **`meshcraft`**（纯 Rust Sculta + Hullyeah 烘焙 AO + BoneDry）秒级导出多节点 `.glb`，直接用 `stage3d.js` 的 **`loadGLB()`** 载入驱动。**无需安装 1 GB Blender**，天然兼容 `seek(t)`、`--draft` 秒级快渲、`songmap` 逐帧重音驱动与 2D 锐利排版合成 |
| **路线 B · Cycles 路径追踪母带（本机 `blender.available === true` 或 `gpu-borrow` Colab L4）** | 镜头靠照片级真实打动人：产品主视觉特写（金属、玻璃、镜头模组）、透明与液体（水杯、饮料、香水瓶）、光穿过百叶、窗或玻璃落进室内；用户提供了 `.blend` / 高精度 CAD 资产（也支持导入 `meshcraft` 建好的 `.glb` 进 Cycles 光追）；需要次表面散射、刚体与流体解算 | 用 **`kit/scene3d.js`** 写一份场景模块：路线 A 实时预览定好构图与节奏，**`scene2blend.mjs` + `cycles_render.py`** 渲出线性帧，`cyclesPlates` 接回同一条后期与 2D 排版，见[第五节](#五要照片级真实就用-cycles-出母带)。直接写 `bpy` 脚本的 MV 摄影棚可导入 **`kit/blender_bridge.py`**（自动兼容 Blender 3.6 / 4.2+ / 5.0 的 EEVEE 与 Cycles、AgX 色彩管理、Principled BSDF 节点改名及 `songmap.json` 拍点采样），经 `blender --background --python ...` 渲出纯净无字三维底片，再交由网页或 `cut.mjs` 合成 2D 标题与歌词字幕 |

> 显卡忙或不可用时按 `doctor.mjs` 的提示处理，见[工具包](kit.md#显卡忙或查不到时)。

---

## 二、为什么画面会“震撼绚丽”：五个光学支点与反廉价屏保铁律

普通代码视频显得平庸，是因为停留在 8-bit 平面色块；而拙劣的三维代码又容易退化成“黑底上转圈的霓虹直角方块（2005 屏保感）”。第二档必须同时立住以下五条工艺：

1. **倒角曲率 + 三档粗糙度反差（严禁直角积木与全身塑料）**：
   - 真实高档工业品与雕塑没有绝对锋利的 90° 死角——高光全靠圆角切面（Bevel）捕捉。主角几何体一律使用 `roundedSlab` 多段平滑倒角、车削/挤压曲面、SDF `smin` 融合体或高精度 `.glb` 模型，**严禁拿裸 `BoxGeometry` / 默认方块圆柱堆砌“简笔积木雪人”**。
   - 倒角只是起点，还要让人认得出主体：先给主体它那一类东西的特征，让人一秒认出是什么（台灯要有灯罩或光源、底座和线，耳机要有头梁和耳罩）；再加真实工业品的细节：分模线和缝隙、按键与接口、激光印字、拉丝或喷砂的方向纹理、局部粗糙度变化（指纹、磨损）、和地面接触的阴影，以及能看出尺寸的参照物。整块均匀的纯黑高光面既看不出材质，也看不出大小。
   - 同一画面拉开三档粗糙度对比：**高反光金属/折射水晶（`roughness 0.03–0.18`）**抓锐利灯带高光 + **缎面过渡（`0.35–0.50`）**现体积 + **哑光空间地面/无影墙（`0.78–0.92`）**稳住底盘。
2. **真线性 HDR，泛光只给高光和灯丝（禁整屏糊紫雾）**：
   - `stage3d.js` 在线性浮点帧缓冲中运算：常规受光面亮度在 `0.1–0.9`，只有掠射金属边高光与自发光灯丝（`emissiveIntensity: 2.5–8.0`）越过阈值 `bloomThreshold`（保持在 `0.85–1.0`，`bloom: 0.32–0.55`），经多级金字塔溢出柔美光晕后再由 `ACESFilmic` 压回电影胶片曲线，亮处通透不死白、暗部浓郁不发灰。
3. **五种开放的绚丽美学世界（按题材生长，绝不锁死暗黑赛博紫！）**：
   - **日光水晶与高调建筑影棚（High-Key Caustic Studio）**：暖白洞石或冰川浅灰无影空间 + 高折射玻璃/水晶棱镜（`crystal` / `glass` + 轻微边缘色散 `dispersion: 0.35`）+ 明快阳光斜射，适合美妆、声学硬件、现代效率旗舰与明亮空灵 MV；
   - **暗场精密工业微距掠光（ Precision Anodized Macro）**：深炭空间 + 拉丝钛合金/阳极氧化金属圆角机身（`titanium` / `metal`）+ 顶侧长条柔光箱（`studioEnv`）与 `addStudioRig` 动态扫光，55–85mm 窄视角长焦（`fov: 28–36`）贴边掠拍，适合硬核科技与旗舰硬件揭晓；
   - **液态金属与薄膜虹彩流变（Iridescent Liquid SDF）**：用 `shader.js` `{ sdf: true }` 的 `smin` 液态融合与 `thinFilm` 薄膜干涉，随视角与重低音在铜金、洋红、青翠与液态铬之间丝滑流淌，适合电子/流行高潮段落与视觉片头；
   - **千枚实例圣殿与空间穿行（Audio-Reactive Instanced Cathedral）**：用 `instancedField` 排布 300–4000 枚倒角晶柱、金属叶片或轨道光环，随 `songAt` 的 `kick`、`energy` 掀起空间相位波浪，相机从阵列深处穿梭而出；
   - **高饱和多色棱镜与先锋版面交织（Polychrome Kinetic Stage）**：大胆高饱和撞色面光照射雕塑级三维主体，同时与 `graphic.js` 巨幅动态字体、网格裁切前后穿插咬合，适合潮流单品宣传与快节奏说唱/舞曲 MV。
4. **真实电影分镜切点（禁 30 秒懒人旋转展台与全屏跟着鼓点乱跳）**：
   - 绝不把相机架在一个固定距离从头转到尾！按音乐段落或叙事弧排 `SHOTS`：**微距掠光看材质纹理（`radius: 2.6, fov: 28`）→ 硬切反打看结构开合 → 拉开低机位英雄全景（`radius: 6.5, fov: 38`）**。
   - 音画共振要落点精准：`m.kick` 与事件脉冲用来点亮灯丝、扫过光束角或推进波浪相位，**严禁让主角产品本身每一拍原地缩放乱蹦**。
5. **三维绚丽底片 + 二维刀锋级排版叠加**：
   - 三维负责空间、光影与材质奇观；产品卖点大字、规格读数与 MV 双语歌词一律叠在顶层 2D Canvas（`graphic.js`）或 DOM（`#lyric` / `#caps`）上，并在三维构图时主动留出干净的负空间，继续用 `textcheck.mjs` / `boardcheck.mjs` 守住字迹清晰度。

---

## 三、`kit/stage3d.js` 核心用法速查

这段代码用暗底演示。换亮底时，改 `createStage3D` 的 `bg` 和地面材质的 `color`，一起调整叠字颜色与曝光。按[颜色与可读性](look.md#颜色)核对主体和文字。

```js
import { register, kf, ease, clamp } from '<kit>/kit.js';
import { headline, label } from '<kit>/graphic.js';
import {
  THREE, createStage3D, studioEnv, addStudioRig,
  pbrMaterial, roundedSlab, instancedField, orbitCamera,
} from '<kit>/stage3d.js';

const W = 1920, H = 1080;
const ctx = document.getElementById('cv').getContext('2d');

// 1. 初始化线性 HDR + 多级泛光 + ACES 色调映射三维舞台（--draft 下自动半分辨率提速）
const stage = createStage3D(W, H, {
  fov: 34, bg: '#07090e', exposure: 1.08,
  bloom: 0.45, bloomThreshold: 0.9, dispersion: 0.22, vignette: 0.24, grain: 0.02,
});

// 2. 一次性烘焙程序化摄影棚柔光箱 IBL（严禁放进 seek(t) 每帧重复烘焙！）
studioEnv(stage, [
  { kind: 'rect', pos: [0, 8, 3], size: [14, 3.0], color: '#ffffff', intensity: 7.5 },
  { kind: 'rect', pos: [-8, 2, 4], size: [2.0, 10], color: '#bae6fd', intensity: 5.5 },
  { kind: 'rect', pos: [8, 3, -4], size: [2.4, 9], color: '#fde68a', intensity: 5.0 },
  { kind: 'ring', pos: [0, 0, -9], size: 4.8, color: '#f472b6', intensity: 4.0 },
]);
const lights = addStudioRig(stage, { keyIntensity: 3.4, rimColor: '#60a5fa', rimIntensity: 4.5 });

// 3. 搭建多段圆角金属机身 + 折射水晶环 + 哑光底座（三档粗糙度对比）
const hero = new THREE.Mesh(roundedSlab(2.4, 3.6, 0.22, { radius: 0.24, bevel: 0.045, segments: 10 }), pbrMaterial('iridescent'));
const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.06, 32, 128), pbrMaterial('crystal'));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), pbrMaterial('matte', { color: '#0b0e16', roughness: 0.86 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -2.2;
stage.scene.add(hero, ring, floor);

// 4. 可选：数百枚环绕实例随时间/重音流动
const shardGeo = roundedSlab(0.12, 0.42, 0.06, { radius: 0.03, bevel: 0.01, segments: 3 });
const shards = instancedField(shardGeo, pbrMaterial('metal', { roughness: 0.16 }), 180, (i, obj, col, t, pulse) => {
  const ang = (i / 180) * Math.PI * 2 + t * 0.18;
  const r = 3.4 + 0.35 * Math.sin(i * 0.7 + t * 1.4) + 0.18 * pulse;
  obj.position.set(Math.cos(ang) * r, Math.sin(i * 1.3 + t) * 0.9, Math.sin(ang) * r);
  obj.rotation.set(t * 0.4 + i, -ang, 0.3);
});
stage.scene.add(shards.mesh);

// 5. 纯函数 seek(t)：分镜切机位 + 扫光 + 2D 锐利文字合成
function seek(t) {
  const macro = t < 4.0;
  orbitCamera(stage.camera, macro
    ? { target: [0.6, 0.8, 0], radius: kf(t, [[0, 2.5], [4, 3.1]]), azimuth: -0.45 + t * 0.12, elevation: 0.22, fov: 28 }
    : { target: [-0.8, 0.1, 0], radius: kf(t, [[4, 6.8], [10, 5.8, ease.outSoft]]), azimuth: 0.35 - (t - 4) * 0.08, elevation: 0.14, fov: 36 });
  lights.sweep(t * 0.35);
  hero.rotation.y = Math.sin(t * 0.4) * 0.22;
  ring.rotation.x = 1.1 + t * 0.25;
  shards.update(t, Math.exp(-((t % 1.0) * 5)));

  stage.render(t);
  ctx.drawImage(stage.canvas, 0, 0, W, H);
  if (!macro) {
    label(ctx, 'FLAGSHIP ACOUSTICS / 01', 140, 380, t - 4.1, { size: 22, color: '#93c5fd' });
    headline(ctx, ['每一道切面，', '都在捕捉声音。'], 140, 430, t - 4.25, { size: 96, color: '#f8fafc', mode: 'rise' });
  }
}
register({ duration: 10, fps: 30, width: W, height: H, seek });
seek(0);
```

### 载入外部 / `meshcraft` 导出的多部件 `.glb`（`loadGLB`）

需要精密 CNC 机身、渐开线齿轮或实例化风格化微缩世界时，用 `meshcraft`（Sculta + Hullyeah 烘焙 AO + BoneDry 动画）生成 `.glb` 后，直接用 `loadGLB()` 接入 `stage3d.js`：

```js
import { loadGLB, pbrMaterial } from '<kit>/stage3d.js';

const asset = await loadGLB('./.meshcraft/hero_baked.glb', {
  fitSize: 2.8, center: true, ground: true, aoIntensity: 1.0,
  // 过完 Hullyeah AO 烘焙后，玻璃与发光件按具名节点单独恢复透射/泛光：
  materials: {
    glass_front: pbrMaterial('crystal', { color: '#b8e0ff', transmission: 0.92, ior: 1.56 }),
    red_index: pbrMaterial('emissive', { color: '#ff3b30', emissiveIntensity: 3.6 }),
  },
});
stage.scene.add(asset.root);

// seek(t) 里可按具名节点拆解/旋转，也可确定性驱动 BoneDry 导出的 glTF 骨骼/机构动画：
// asset.parts.focus_ring.rotation.y = t * 1.2;
// asset.update(t % 4.0); // 内部调用 AnimationMixer.setTime(...)
// 含大量 inst() 实例的微缩世界直接载入原生 .glb 并开启 createStage3D(..., { ao: { radius, intensity } })；
// BoneDry 2D 骨骼动画请导出 .spritesheet.png + .atlas.json 在 2D Canvas 按 duration_s 取帧（勿用 .anim.svg）。
```

---

## 四、`kit/shader.js` `{ sdf: true }` 光线步进奇观速查

需要做液态铬水银融合、全屏折射水晶隧道、声波干涉场等逐像素三维奇观时，开启 `{ sdf: true }` 即可直接调用内建的 `rot2`、`smin`、`sdSphere`、`sdRoundBox`、`sdTorus`、`sdCapsule`、`opRep`、`thinFilm`、`thinFilmRGB`、`aces` 与 `toSrgb`（自己的变量不要与这些函数重名）。`thinFilm` 是风格化的 cos 虹彩调色，适合要高饱和撞色的 MV 段落；要像真实肥皂膜、油膜或阳极氧化金属，用 `thinFilmRGB(厚度nm, dot(n, v), 折射率)`，厚度用噪声在 100–900 nm 间起伏，再乘上反射到的柔光，暗处留暗：

```js
import { shader } from '<kit>/shader.js';
const liquid = shader(1920, 1080, `
float map(vec3 p) {
  p.xz *= rot2(t * 0.25);
  float core = sdSphere(p, 1.05 + 0.22 * kick);
  vec3 q = p - vec3(sin(t * 1.1) * 1.35, cos(t * 0.9) * 0.85, sin(t * 0.7) * 0.9);
  float orb = sdRoundBox(q, vec3(0.42), 0.16);
  return smin(core, orb, 0.55 + 0.25 * energy);
}
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx)));
}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / res.y;
  vec3 ro = vec3(0.0, 0.0, 4.2), rd = normalize(vec3(uv, -1.35));
  float d = 0.0;
  for (int i = 0; i < 84; i++) { float h = map(ro + rd * d); if (abs(h) < 0.001 || d > 20.0) break; d += h; }
  vec3 col = mix(vec3(0.02, 0.025, 0.05), vec3(0.08, 0.06, 0.14), uv.y + 0.5);
  if (d < 20.0) {
    vec3 p = ro + rd * d, n = calcNormal(p), v = -rd;
    vec3 l = normalize(vec3(1.4, 2.2, 1.8)), h = normalize(l + v);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 irid = thinFilm(dot(n, v), 0.35 + 0.4 * energy + 0.1 * t);
    float spec = pow(max(dot(n, h), 0.0), 96.0);
    col = mix(vec3(0.08, 0.1, 0.14), irid, 0.55 + 0.4 * fres) * (0.25 + 0.85 * max(dot(n, l), 0.0)) + spec * (1.8 + 2.0 * kick) * irid;
  }
  o = vec4(toSrgb(aces(col)), 1.0);
}`, { scale: 0.75, sdf: true, uniforms: ['kick', 'energy'] });
```

---

## 五、要照片级真实，就用 Cycles 出母带

观众会拿它和真东西比的镜头（产品主视觉、玻璃和液体、室内光影），本机有 Blender 和显卡时，就用 Cycles 出母带。先在实时预览里定好构图和节奏，再把需要照片级真实的镜头交给 Cycles。静帧计时与流程见[工具包](kit.md#scene3djs实时预览与-cycles-母带)。

走不了 Cycles 时（按 `doctor.mjs` 的输出判断），不拿实时去追照片级真实，挑实时做得好的样子：

- 产品镜头可以从同色系哑光摄影棚起步：主体和背景同一色系、背景暗半档，大柔光加一盏后上方主光，表面缎面或哑光，镜片屏幕这类亮面改成不透明深色，配一条柔光条反光。
- 避不开玻璃和液体时，把画面里最亮的东西放在它身后；这样只是读得出来，仍不像真的。
- 照片式做不到，就按[先过质感关](look.md#先过质感关)做成一眼看得出的风格（图形化三维、等轴测、线描加光影）。

### 直接写 `bpy` 脚本（`kit/blender_bridge.py`）

用户给了 `.blend` / `.glb` 工业模型要在 Blender 里直接摆，或做拍点驱动的 MV 摄影棚时：

1. 在项目构建脚本中将 `<kit>` 加入 `sys.path`，`import blender_bridge as bb`：
   - `scene = bb.reset_scene(1920, 1080, fps=30, frame_start=1, frame_end=N)`
   - `bb.pick_engine(scene, prefer="EEVEE" | "CYCLES", samples=64)`（自动适配 Blender 3.6 / 4.2+ / 5.0）
   - `bb.setup_color_and_bloom(scene, prefer_view="AgX", bloom=True)`
   - `bb.build_cyclorama(...)` + `bb.add_area_lights(...)` + `bb.make_pbr_material(...)`
   - 若为 MV，调 `bb.sample_songmap_frames("out/song/songmap.json", fps=30)` 把精确到帧的 `kick` 与 `energy` 写入灯光能量或几何阵列关键帧。
2. 无头渲染为帧序列或无损视频片段后，**不要在 Blender 里硬做中文说明排字**：把渲好的三维底片通过 `<video>` / 图片序列接入 `index.html` 叠加 2D 锐利文字与 `lyrics.mjs`，或交给 [`cut.mjs`](editing.md) + `mux_original.py` 封装成片，最后照常跑 `shotlist.py` 与解码抽帧验收。
