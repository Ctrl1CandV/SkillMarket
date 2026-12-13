# meshcraft 实操配方与下游衔接

按场景直接改参数套用；未知算子先查 `npx -y sculta-3d spec`、`hullyeah spec` 或 `bonedry spec`。

---

## 1. 精密硬表面多部件装配（硬件宣传 / 爆炸拆解）

关键做法：用 `units("mm")` 统一毫米坐标、`align("z", "min", ...)` 严格贴合基准面、部件各自命名以在 `.glb` 保留独立节点，留出 `0.2 mm` 间隙通过 `--critique` 零干涉检查。

```text
units("mm")

_body = box(96, 96, 18) | align("z", "min", 0) | bevel("vertical", 10, segs=6) | bevel("top_rim", 2.0, segs=4)
_well = cyl(29.8, 12, segs=64) | align("z", "min", 9.0)
_vents = box(2.2, 14, 6) | array(7, (5.2, 0, 0)) | align("x", "center", 0) | move(0, -35, 16.5)
chassis = _body | cut(_well) | cut(_vents) | mat("anodized_alu", color=(0.82, 0.84, 0.87), metallic=0.88, roughness=0.28)

bezel = pipe(33.0, 29.8, 3.0, segs=64) | bevel("top_rim", 0.8, segs=3) | align("z", "min", 18.0) | mat("titanium", color=(0.22, 0.25, 0.29), metallic=0.92, roughness=0.20) | smooth(30)

_flutes = cyl(1.25, 19, segs=12) | radial(32, r=26.6) | align("z", "min", 10.5)
dial = cyl(26.6, 18.0, segs=64) | align("z", "min", 9.2) | bevel("top_rim", 1.6, segs=4) | cut(_flutes) | mat("brass", color=(0.82, 0.65, 0.36), metallic=0.95, roughness=0.22) | smooth(30)

indicator = box(2.1, 7.2, 1.1) | align("z", "min", 26.3) | move(0, 18.2, 0) | mat("led", color=(1.0, 0.65, 0.20), roughness=0.12, emissive=(1.0, 0.55, 0.15))
lens = cyl(12.5, 1.2, segs=48) | bevel("top_rim", 0.35, segs=2) | align("z", "min", 27.25) | mat("glass", color=(0.14, 0.19, 0.24), roughness=0.05, transmission=0.75) | smooth(30)
```

导出并检查：

```text
npx -y sculta-3d eval --scene --strict --critique --out .meshcraft/hero.glb --render .meshcraft/hero.png .meshcraft/hero.sculta
```

---

## 2. 风格化微缩世界（房屋、船只、森林、城镇）

关键做法：用 `loft` + `subsurf(1)` 做船体、`deform("bend")` 做鼓风帆面、`group("...")` 建层级、用 `inst()` 实例化森林/建筑群（所有实例共用 1 份原型网格，`O(1)` 体积）。**记住先 `rot` 再 `move`**。

```text
units("m")

island = cyl(6.2, 0.7, segs=36) | align("z", "max", 0.05) | bevel("top_rim", 0.35, segs=3) | mat("rock", color=(0.34, 0.37, 0.36), roughness=0.92)
cabin_body = box(2.4, 2.0, 1.55) | align("z", "min", 0.05) | cut(box(0.62, 0.35, 0.62, at=(-0.55, -1.0, 0.85))) | mat("cedar", color=(0.56, 0.35, 0.21), roughness=0.78) | group("cabin")
cabin_glow = box(2.1, 1.7, 1.2) | align("z", "min", 0.20) | mat("window_glow", color=(1.0, 0.78, 0.42), emissive=(1.0, 0.68, 0.25)) | group("cabin")
cabin_roof = extrude2d([(-1.58, 0.0), (1.58, 0.0), (0.0, 1.38)], -1.35, 1.35) | rot(90, 0, 0) | move(0, 0, 1.58) | mat("slate", color=(0.18, 0.22, 0.28), roughness=0.68) | group("cabin")

_hull = loft([
  (0.0,  [(-0.24, -1.15), (0.24, -1.15), (0.32, 0.10), (0.0, 1.25), (-0.32, 0.10)]),
  (0.55, [(-0.48, -1.50), (0.48, -1.50), (0.66, 0.20), (0.0, 1.95), (-0.66, 0.20)]),
]) | subsurf(1)
boat_hull = _hull | rot(0, 0, -35) | move(3.0, -7.4, -0.10) | mat("cream", color=(0.92, 0.87, 0.79), roughness=0.38) | smooth(35) | group("sailboat")
boat_sail = extrude2d([(0, 0), (1.5, 0.05), (0.05, 2.55)], -0.02, 0.02) | rot(90, 0, 0) | deform("bend", axis="x", angle=24, subdivs=8) | rot(0, 0, -40) | move(3.0, -7.4, 0.56) | mat("linen", color=(0.97, 0.93, 0.85), roughness=0.72) | group("sailboat")

_pine = cone(1.0, 0.1, 1.5, segs=10) | align("z", "min", 0.7) | add(cone(0.75, 0.02, 1.3, segs=10) | align("z", "min", 1.5)) | mat("pine", color=(0.15, 0.38, 0.24), roughness=0.82)
forest = inst(_pine, at=[(-3.5, 2.2, 0.05), (-1.2, 3.6, 0.05), (2.4, 2.8, 0.05)], scale=[1.1, 1.25, 0.9], group="forest", name="pine")
```

> **微缩世界进 `stage3d.js` 提质感配方**：含大量 `inst()` 与贴地建筑的世界不要过 Hullyeah（会展开实例且耗时飙升），也不必强求 `--critique` 零重叠告警；直接用原生 `.glb` 开启 `createStage3D(W, H, { ao: { radius: 0.55, intensity: 1.35 }, bloom: 0.52 })` + `new THREE.FogExp2('#152640', 0.018)`，建筑与松树接触处即可长出干净的屏幕空间 AO 接触影。

---

## 3. Hullyeah：展 UV、烘焙 SDF-AO 与外部网格清洗

**给 Sculta 产出的紧凑主角 `.glb` 补接触阴影（进 `video-craft` / 网页前推荐）**：

```text
hullyeah eval --in .meshcraft/hero.glb \
  -e 'uv_pack(angle=45, margin=0.01) | bake_maps(res=512, samples=16, ao="sdf")' \
  --glb .meshcraft/hero_baked.glb --png .meshcraft/hero_clay.png --no-strict
```

- 耗时参考：~4K 面硬件件约 1.4 秒；~10K 面高密滚花镜头约 22 秒；含大量 `inst()` 的微缩世界（50+ 节点）会展开实例并扁平化 `group()`，建议跳过 `bake_maps` 直接进 `stage3d.js`。
- 烘焙会合材质为 `asset_baked_pbr` 但保留具名节点，玻璃和发光部件在 `loadGLB(..., { materials: { glass_front: ..., red_index: ... } })` 中按部件名恢复即可。
- 清洗外部破面扫描件或 AI 生成网格（破洞、浮片、法线翻转、非流形边）并展 UV 烘 AO（实测 ~0.1 秒恢复 `WT=ok NM=0 B=0 C=1`）：
  ```text
  hullyeah eval --in .meshcraft/raw_scan.glb \
    -e 'weld() | repair_non_manifold() | keep_largest(1) | fix_normals() | fill_holes() | decimate(tris=8000) | uv_pack(angle=45, margin=0.01) | bake_maps(res=512, samples=16, ao="sdf")' \
    --glb .meshcraft/repaired.glb --png .meshcraft/repaired_clay.png --no-strict
  ```

---

## 4. BoneDry：Sculta 机械机构耦合 & 3D/2D 骨骼动画

**（已实测零穿模）Sculta 2:1 渐开线齿轮 → BoneDry 严格传动比耦合**：

```text
# .meshcraft/gearbox.sculta（中心距 = m*(24+12)/2 + 0.4mm 齿侧隙 = 36.4mm，小轮错相 15° 啮合）
units("mm")
base   = box(112, 68, 8) | align("z", "max", 0) | bevel("vertical", 6, segs=4) | move(18, 0, 0) | mat("base", color=(0.20, 0.23, 0.28), metallic=0.82, roughness=0.35)
pin_a  = cyl(4.6, 15, segs=24) | align("z", "min", 0) | mat("steel", color=(0.75, 0.78, 0.82), metallic=0.95, roughness=0.20)
pin_b  = cyl(2.7, 15, segs=24) | align("z", "min", 0) | move(36.4, 0, 0) | mat("steel", color=(0.75, 0.78, 0.82), metallic=0.95, roughness=0.20)
gear_a = gear(z=24, m=2.0, h=10, bore=10) | align("z", "min", 1.5) | mat("cobalt", color=(0.30, 0.56, 0.86), metallic=0.88, roughness=0.24)
gear_b = gear(z=12, m=2.0, h=10, bore=6) | rot(0, 0, 15) | align("z", "min", 1.5) | move(36.4, 0, 0) | mat("brass", color=(0.86, 0.66, 0.30), metallic=0.92, roughness=0.22)
```

```text
# .meshcraft/gearbox.bd（单位米：36.4mm -> 0.0364；保留原材质色并导出 121 帧无缝循环）
asm  = load("gearbox.glb")
rig  = asm | rig_from_parts(root="base", name="gearbox", density=7800)
     | joint("j_a", parent="base", child="gear_a", type="hinge", anchor=(0, 0, 0.0065), axis=(0, 0, 1))
     | joint("j_b", parent="base", child="gear_b", type="hinge", anchor=(0.0364, 0, 0.0065), axis=(0, 0, 1))
     | gear_couple("g21", master="j_a", slave="j_b", ratio=-2.0)
     | contact_exclude("base", "pin_a") | contact_exclude("base", "pin_b")
     | contact_exclude("pin_a", "gear_a") | contact_exclude("pin_b", "gear_b")
clip = rig | animate(name="spin", duration=4.0, fps=30, loop=true)
     | actuate("j_a", from=0, to=360, ease="linear", continuous=true)
     | lint(swept_collision=true)
```

```text
bonedry eval .meshcraft/gearbox.bd --out .meshcraft/gearbox_anim.glb --out .meshcraft/gearbox_sheet.png
```

**（已实测 `~2 µm` 闭环精度）闭环曲柄滑块活塞机构（`slider` + `loop_connect`）**：

```text
# .meshcraft/piston.bd（配合 Sculta 导出的 block/crank/rod/piston 四部件 piston.glb）
asm  = load("piston.glb")
rig  = asm | rig_from_parts(root="block", name="engine")
     | joint("j_crank", parent="block", child="crank", type="hinge", anchor=(0, 0, 0), axis=(0, 1, 0))
     | joint("j_bigend", parent="crank", child="rod", type="hinge", anchor=(0, 0, 0.016), axis=(0, 1, 0))
     | joint("j_slide", parent="block", child="piston", type="slider", anchor=(0, 0, 0.070), axis=(0, 0, 1), range=(-0.035, 0.035))
     | loop_connect("wrist_pin", a="rod", b="piston", at=(0, 0, 0.068))
     | contact_exclude("block", "crank") | contact_exclude("block", "rod") | contact_exclude("block", "piston")
     | contact_exclude("crank", "rod") | contact_exclude("rod", "piston")
clip = rig | animate(name="stroke", duration=2.0, fps=30, loop=true)
     | actuate("j_crank", from=0, to=360, ease="linear", continuous=true)
     | lint(swept_collision=true)
```

**3 轴机械臂平滑闭环 IK（避免第 0 帧跳变与 `LDLJ_JERK_SPIKE`）**：

```text
# path[0] 靠近末端初始位姿 (0, 0, 0.74)，末点闭合回 path[0]，再过 smooth(halflife=0.06)
clip = rig | animate(name="reach", duration=2.4, fps=30, loop=true)
     | ik_track("tool", tip=(0, 0, 0.74), path=[(0.06, 0, 0.72), (0.28, 0, 0.44), (0.36, 0, 0.24), (0.22, 0, 0.52), (0.06, 0, 0.72)], solver="sdls")
     | smooth(halflife=0.06) | lint(swept_collision=true, ldlj=true)
```

**3D 角色步态 / 2D 骨骼动画进 `video-craft`（必导 `.spritesheet.png`，勿直接用 `.anim.svg`）**：

```text
# 3D 行走：.meshcraft/walk.bd
rig = biped_rig("hero", res=32, mode="cor")
clip = rig | animate(name="walk", duration=1.5, fps=30, loop=true) | walk_cycle(stride=0.9, speed=1.2) | lint(foot_slide=true, skin_collapse=true)

# 2D 骨骼导精灵图（自动附带 walk2d.atlas.json，适配 render.mjs 的 animations: 'disabled'）
bonedry eval -e 'rig = biped_2d("hero")
clip = rig | animate(name="walk2d", duration=1.2, fps=12, loop=true) | walk_cycle(stride=0.8, speed=1.1)' \
  --out .meshcraft/walk2d.spritesheet.png
```

在 `video-craft` 2D Canvas 的 `seek(t)` 中按 `atlas.duration_s` 确定性取帧（注意勿用 `t * atlas.fps`，因实际帧步长是 `duration_s / frames.length`）：

```js
const dur = atlas.duration_s || 1.2;
const idx = Math.floor((((t / dur) % 1 + 1) % 1) * atlas.frames.length + 1e-6) % atlas.frames.length;
const fr = atlas.frames[idx];
ctx.drawImage(spriteImg, fr.x, fr.y, fr.w, fr.h, dx, dy, dw, dh);
```

---

## 5. 下游衔接

| 下游目标 | 怎么接 |
|---|---|
| **`video-craft` (`stage3d.js`)** | `const asset = await loadGLB('./.meshcraft/hero_baked.glb', { fitSize: 2.6, center: true, ground: true });` 用 `fitSize` 自动统一毫米/米单位并贴地，拿到 `asset.parts.dial` 做拆解/旋转；带动画轨的 `.glb` 在 `seek(t)` 调 `asset.update(t % dur)` |
| **Colab L4 Blender 光追（`gpu-borrow`）** | 需要真玻璃折射焦散或次表面散射时，把 `.meshcraft/hero.glb` 传给远端 Blender `bpy.ops.import_scene.gltf(...)` 用 Cycles 渲线性帧 |
| **`frontend-craft` 网页展示** | 直接给 Three.js `GLTFLoader` 或 `<model-viewer src="hero_baked.glb">`；需要线稿背景装饰时用 `sculta draw --scene --out blueprint.svg` |
| **工科 PPT / 3D 打印 / CNC 打样** | 三视图：`sculta draw --scene --out .meshcraft/blueprint.svg`；打印与打样分别运行 `--out .meshcraft/part.3mf`、`--out .meshcraft/part.stl`、`--out .meshcraft/part.step`（AP214 含解析柱面/平面） |

> **关于 `Jolteon` 渲染器**：同项目组的纯 Rust 路径追踪器目前尚未发布 Windows 预编译包，且低采样下玻璃/暗木噪点明显，暂不纳入本技能；实时 60fps 镜头走 `video-craft/kit/stage3d.js`，照片级路径追踪走本机或 `gpu-borrow` Colab L4 的 Blender Cycles。
