---
name: meshcraft
description: 用轻量纯 Rust 无头引擎（Sculta + Hullyeah + BoneDry）快速完成 3D 建模、零件装配、自动展 UV 与接触阴影（AO）烘焙、机构/骨骼动画及三视图 SVG/CAD 导出。适合硬件产品与爆炸拆解、机械齿轮与螺纹科普、风格化建筑/船只/森林微缩世界、网页 3D 展品和 3D 打印模型。照片级写实静物、自然水雾与人像找 imagecraft 或 clipgen；真玻璃焦散、流体与路径追踪母带用本机 Blender 或 gpu-borrow（Colab L4 Blender）；整支代码视频制作回 video-craft。
metadata:
  version: "0.1.0"
---

# 轻量 3D 建模、烘焙与机构动画（meshcraft）

这套纯 Rust 管线把原本沉重的无头 Blender 建模/烘培/绑骨拆成三个极轻命令行（合计约 4 MB，零 GPU 可跑，毫秒级出图），输出标准 `.glb`（保留具名节点、PBR、烘焙 AO 贴图与动画轨）、工程 `.svg` 三视图以及 `.step`/`.3mf`/`.stl`：

| 环节 | 工具 | 负责什么 | 运行方式与体积 |
|---|---|---|---|
| **1. 建模** | **Sculta** (`sculta-3d`) | CNC 倒角/布尔开孔/滚花、齿轮与螺纹、建筑/船只/实例化森林（`inst()`），自带 4 视图 PNG、三视图 SVG 与 `--critique` 干涉质检 | 零安装 `npx -y sculta-3d`（~0.8 MB WASM）；常驻可 `npm i -g sculta-3d` |
| **2. 修模与烘焙** | **Hullyeah** (`hullyeah`) | ARAP 自动展 UV + **多锥体 SDF-AO / ORM 烘焙**（消除大平面着色瑕疵、长出摄影棚接触阴影），也可清洗外部扫描/AI 破面网格、减面、导出 USDZ/碰撞体 | 原生单文件（Windows ~1.18 MB），按需用脚本装 |
| **3. 动画与绑骨** | **BoneDry** (`bonedry`) | 齿轮/活塞/连杆闭环机构运动、IK、3D/2D 骨骼绑定与步态/风摆动画，导出带 `AnimationClip` 的 `.glb`、2D `.spritesheet.png` / `.anim.svg` 与 8 帧接触表 | 原生单文件（Windows ~2.09 MB），按需用脚本装 |

> **边界先说清**：擅长精密硬表面、机械机构和风格化微缩 3D 世界（纪念碑谷 / Kurzgesagt 3D / 建筑白模 / 苹果官网风硬件展示），**不替代** Blender Cycles 的写实折射焦散、流体烟雾或精细有机雕刻。需要照片级路径追踪时，可以把 Sculta 建好的 `.glb` 直接交给本机 Blender 或 `gpu-borrow` 的 Colab L4 Blender 渲染。

## 用之前

`<skill>` 指本文件所在目录。先在项目目录只读盘点（不联网、不安装）：

```text
python -I "<skill>/../capability-route/scripts/inventory.py" --only meshcraft
```

单独使用本技能、旁边没有 `capability-route` 时，改跑：

```text
python -I "<skill>/scripts/install_meshcraft.py" --check
```

- **只做建模 / 拆解 / 三视图 / CAD**：`npx` 可用即可直接运行 `npx -y sculta-3d`（首次拉取约 0.8 MB WASM），无需安装原生二进制。
- **需要烘焙 AO 贴图或做骨骼/机构动画**：先告知用户将从 GitHub Releases 直链下载（不依赖 `api.github.com`，避免未认证 60 次/小时限流）并校验 SHA-256，获准后安装：

```text
python -I "<skill>/scripts/install_meshcraft.py"                  # 同时装 hullyeah + bonedry（固定已测版本）
python -I "<skill>/scripts/install_meshcraft.py" --only hullyeah  # 仅装 hullyeah
```

## 标准工作流（4 步验收，不盲出模型）

中间脚本与产物统一放项目 `.meshcraft/`，并在 Git 项目中把 `.meshcraft/` 加入 `.gitignore`。

1. **先查语法，再写 `.sculta` 并开启严苛质检**：首次写某个算子前先跑 `npx -y sculta-3d spec`（变形、曲线、实例化看 `--topic deform|curves|scene`），不凭记忆猜参数。
   ```text
   npx -y sculta-3d eval --scene --strict --critique --out .meshcraft/hero.glb --render .meshcraft/hero.png .meshcraft/hero.sculta
   ```
2. **看 4 视图 PNG + 分场景用 `--critique`**：打开 `.meshcraft/hero.png` 核对比例、穿插与浮空。**精密零件与机械装配**按 `--critique` 清零 `PART_INTERSECTION` / `FLOATING_SHELL`（用 `align` / `on(base)` / 留间隙）；**含大片重叠树冠或贴地建筑的风格化微缩世界**会触发大量误报干涉，以 4 视图 PNG 实看为准，不强求零告警。
3. **（硬表面主角提质感 / 破面修复）按需过 Hullyeah 展 UV 并烘焙 SDF-AO**：纯色金属/外壳进 Three.js 容易发平或在大平面布尔孔周围出现斜向着色条纹。对**紧凑主角件（≤ 15 个部件）**，跑一遍 AO 烘焙即可长出摄影棚接触阴影（若输入为外部扫描/AI 破面网格，可先串 `weld | repair_non_manifold | keep_largest(1) | fix_normals | fill_holes | decimate` 修复水密性再展 UV 烘焙）：
   ```text
   hullyeah eval --in .meshcraft/hero.glb -e 'uv_pack(angle=45, margin=0.01) | bake_maps(res=512, samples=16, ao="sdf")' --glb .meshcraft/hero_baked.glb --png .meshcraft/hero_clay.png --no-strict
   ```
   打开 `hero_clay.png` 核对缝隙接触阴影与 UV 无重叠。**注意两条实测边界**：① `bake_maps` 会把全部材质合为一张 `asset_baked_pbr`（会丢掉 `transmission` 玻璃透射与 `emissive` 自发光，但**保留全部具名部件节点**），进 `stage3d.js` 时通过 `loadGLB(..., { materials: { glass_front: pbrMaterial('crystal'), led: pbrMaterial('emissive') } })` 按部件名覆写即可兼得金属烘焙 AO 与透亮玻璃/泛光；② 含大量 `inst()` 实例的微缩森林/建筑场景不要整景过 `bake_maps`（会展开实例、扁平化 `group()` 且耗时飙升），直接用 Sculta 原生 `.glb` 配合 `createStage3D(..., { ao: { radius, intensity } })` 实时屏幕空间 AO。
4. **（有机构、IK 或 2D/3D 骨骼运动时）过 BoneDry 绑动画并看 8 帧接触表**：
   ```text
   bonedry eval .meshcraft/anim.bd --out .meshcraft/hero_anim.glb --out .meshcraft/hero_sheet.png
   ```
   打开 `hero_sheet.png` 并核对输出 JSON 里的 `lint`（无穿模、滑步与闭合误差在阈值内）。**两条实测要点**：① `ik_track()` 的起点 `path[0]` 需接近初始末端位姿，循环末尾回到 `path[0]` 并串 `| smooth(halflife=0.06)`，否则第 0 帧突变会触发 `LDLJ_JERK_SPIKE` / `LOOP_CLOSURE`；② 做 **2D 骨骼动画进 `video-craft`** 时，不要直接用 `.anim.svg`（依赖 SMIL `<animate>`，会被 `render.mjs` 的 `animations: 'disabled'` 冻结），改导 `--out hero.spritesheet.png`（自动附带 `hero.atlas.json`），在 `seek(t)` 里按 `atlas.duration_s` 确定性 `drawImage()`，或内联 `<svg>` 后每帧调 `svg.pauseAnimations(); svg.setCurrentTime(t)`。

## 实测硬规矩（避开常见坑）

- **导出装配体必加 `--scene`**：不加 `--scene` 时 Sculta 只导出最后一个修改的部件；加了才会完整保留全部具名节点、`group()` 层级与 `inst()` 实例供下游单独动画。
- **永远先 `rot(...)` 再 `move(...)`**：Sculta 的 `rot` 绕世界原点旋转；先 `move` 再 `rot` 会把子部件甩偏。
- **单次命令只保留最后一个 `--out`**：同时导出 `.glb` + `.step` + `.stl` 时分次调用，不要在同一条 `eval` 里连写多个 `--out`。
- **`text3d()` 仅支持英文大写、数字与 `- . _ :`，且为 5×7 点阵像素块字体**：传入中文会报错；视觉上适合工业外壳/3D 打印编号（如 `UNIT-04`），不适合精致品牌标识；中文字幕与品牌排版交给 `video-craft` 2D Canvas 或网页 DOM。
- **`sculta draw` 工程三视图边界**：输出 1200×900 四象限带标注 SVG，但等轴测象限为透明线框（无消隐）、右侧尺寸文字靠近画框边缘，排版进 PPT/视频时预留边距或裁切正交三视图。
- **`units("mm")` 导出 `.glb` 自动转米，进 `stage3d.js` 优先传 `fitSize`**：Sculta 写 `units("mm")` 导出 `.glb` 后会转为米（如 `90 mm → 0.09`、`36.4 mm → 0.0364`），BoneDry `joint(anchor=...)` 按米填坐标即可并保留原材质色；进 `stage3d.js` 时建议用 `loadGLB(url, { fitSize: 2.6, center: true, ground: true })` 按目标尺寸自动归一，避免手算 `scale` 误把毫米零件缩成不可见微粒。
- **自发光进 Three.js 需提亮，体积光束勿用纯色硬锥**：Sculta 导出 glTF 会把 `emissive > 1` 钳制到 `1.0`；用 `loadGLB()` 载入时会自动提亮，过完 Hullyeah 烘焙的发光/玻璃件用 `materials: { 部件名: pbrMaterial(...) }` 恢复。灯塔光束等体积光不要直接用透明纯色 `ConeGeometry`（会产生生硬几何切边和圆底盖），改用羽化着色器或 2D `draw.js` 的 `lightBeam()`。
- **滚花切槽避开倒角端面、镜片曲面多加密环**：给带 `bevel` 的 `pipe()` 切径向滚花槽时，把切刀高度缩进圆柱侧壁内侧（避开两端倒角面），可避免 `--strict` 共面回滚；用 `revolve()` 做凸透镜等光滑光学曲面时，靠近 `r=0` 轴心多给几段平滑点并用 `smooth(45)`，避免极点反射锯齿。
- **自带 PNG 只做验收，不做终片**：Sculta 的 4 视图 PNG 和 Hullyeah 黏土图用于建模自查；视频成片交给 `video-craft/kit/stage3d.js`（或 Blender Cycles），网页展示交给 `frontend-craft`。

常用建模、烘焙、机构动画与下游接入代码片段见 [references/recipes.md](references/recipes.md)。二进制与产物清理见 `capability-route` 的 [references/storage.md](../capability-route/references/storage.md)。
