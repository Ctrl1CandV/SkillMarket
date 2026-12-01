# 母本 B2：3D 空间相机轨与轴向爆炸展台（spatial-3d-stage）

## 1. 解决什么问题 & 为什么高级
- 融合 `basement.studio` 的全屏 100vh 章节相机轨切换与 `Ciechanowski` 的精密机械结构拆解，把中间 ≥70% 视口彻底让给三维主体，控件克制退守四角。
- **默认瑞士冷白展台开屏**（附右上角一键切工业哑黑暗室），彻底杜绝“做 3D 就强行开黑底 + 荧光线框”的廉价 AI 模板味。
- 自包含的 `index.html` 采用零外链 60fps 三维透视投影，在 Claude Desktop Artifacts、Pi 离线环境和任意浏览器里零报错直出；若工程允许引入 Three.js，可直接按第 4 节升格为真 PBR 金属光场。

## 2. 严禁改坏的 3 条铁律
1. **默认浅色开屏 + 顶栏渐变防压字**：非音视频暗房题材一律 `data-skin="light"` 起步，顶栏下方保留 `.top-scrim` 柔和遮罩，防止亮金属面转到上方拉低导航文字对比度。
2. **爆炸展开必加垂直对齐轴线且不撞顶栏**：爆炸状态用细虚线标出同轴关系，调准 `yHand / yBridge` 上限，绝不让最高层部件盖住顶部章节条。
3. **手机端不锁死 `overflow: hidden`**：小屏（`<=920px`）自动改为上 3D 画布 + 下叙事/控制面板的纵向流，所有按钮与滑块 `min-height: 2.5rem`。

## 3. 换题目时只改这 3 处
- `CHAPTERS` 数组：改为目标硬件/建筑/机械的 4 个镜头视点（`yaw / pitch / zoom / explode`）与单行短标题（≤ 10 汉字防孤字）。
- `render()` 中的几何组装函数：换成目标产品的 4–5 层可拆解结构（如声学单元、镜头镜片组、建筑高差体块）。
- 右下 `.specs` 与滑块：改为目标对象可实时联动的物理参数。

## 4. 工程允许使用 Three.js 时的真 PBR 升格配方（已实机验证）
- 渲染器：`renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`；
- 柔光反射：`PMREMGenerator` + `RoomEnvironment`（`environmentIntensity: 0.78~1.08`），配暖主光 + 冷轮廓光 + 弱补光，**绝不加 Bloom 霓虹泛光**；
- 实机几何与材质：`ExtrudeGeometry` 必开 `bevelEnabled: true` 与 `curveSegments >= 64`；上层遮罩件做镂空双拱暴露内部结构；玻璃/宝石用 `MeshPhysicalMaterial({ clearcoat: 1, transmission: 0.28, ior: 1.77 })`；金属用程序化拉丝/波纹 `CanvasTexture` 作为 `roughnessMap / bumpMap`。
