# 阶段 2 第二批临摹实录（E3 / E6 / E7 / E8）与暗色纪律突破（2026-12-01）

## 1. 背景与重点目标

在第一批（E1/E2/E4/E5）G2 复盘后，用户确认 E1 与 E2 达到预期、E4 与 E5 浅色不错，但明确指出 **E5 暗色仍残留 AI 科技味，要求重点加强暗色风格的制作与选型纪律**。

第二批 4 件临摹件在 `D:\Program Project\FrontendCraftLab\etudes\batch2\` 完成并经实机 Chrome 截图审计（零控制台/脚本报错，本地预览入口 `index.html`），逐一验证剩余 4 个高价值单招与**零 AI 味工业暗色原型**：

| 编号 | 题材与轨道 | 重点验证机制 | 关键设计决策与暗色/质感突破 |
| --- | --- | --- | --- |
| **E3「棱镜声学 PRISM-7」** | 品牌落地页与展示 · 硬核音频硬件 | `M04` Canvas 2D 像素块显影入场 + `M08` 非对称硬件规格网格 | **暗色原型 C（硬核工业编辑黑）样板**：纯哑黑 `#0b0b0a` / `#131311`、`0–4px` 锐利圆角、`1px` 建筑细线网格、单一工业橙 `#ff551a`（占比 < 5%）、零毛玻璃、零彩色外发光、零极光底雾；内置 3 单元剖面与实时声学频响交互切换 |
| **E6「研笺」** | 高频工具与工作台 · 论文精读批注 | `M07` 暖纸素雅编辑风（Zed / Anthropic Research） | **彻底砍掉三栏杂乱**：双栏正文 × 页边批注同步高亮与聚焦，`#f5f4ef` 暖纸底 + `#fcfbf7` 象牙稿纸 + 衬线/无衬线/等宽三元分工 + 微凹按键触感 |
| **E7「一碗面的迁徙」** | 深度阅读与图鉴 · 中国面食地理交互长文 | `M09` 零 WebGL 低透明度 `sticky` 证据底墙 + 滚动叙事浮卡（The Pudding） | 25 格地域面食底墙固定铺底，随滚轮推进逐章高亮对应方言/麦稻分界格子并弹出墨黑框线叙事卡，无需 WebGL 即有出版级交互张力 |
| **E8「快门与光圈如何定格瞬间」** | 深度阅读与图鉴 · 硬核原理科普 | `M10` 文内实时可交互机理模型（Ciechanowski） | 克制单栏中文阅读版心内嵌 2 个 60fps Canvas 2D 活模型：9 叶片虹膜光圈 + 景深弥散圆光路模型、双帘幕焦平面快门同步模型，拖滑块即刻验证物理规律 |

## 2. 提炼进正式技能的资产映射（阶段 3）

两批 8 件临摹件全部收束沉淀进正式技能，**严禁把评测题名称与用户评分写入技能**：

- **第 1 层机械检测（`frontend-craft/scripts/pagecheck.mjs`）**：新增暗色彩色霓虹外发光检测（`neon_glows`），精准捕获深底上高饱和彩色 `box-shadow` 光晕，同时放行无色相暗影与顶部 `inset` 高光。
- **第 2 层方法与选型指南**：
  - 新增 `frontend-craft/references/dark-mode-craft.md`：默认浅色优先原则 + 三种经验证的克制暗色原型（`warm-charcoal` / `exhibition-dark` / `industrial-black`）+ 廉价 AI 科技风七条红线与替换写法；
  - 扩充 `frontend-craft/references/exemplars.md`：收入 12 个四轨道当代标杆实测 DOM/CSS 参数与迁移边界；
  - 升级 `frontend-craft/SKILL.md`（v1.0.0）：四轨道 × 两档工艺分级、动手前 4 项视觉总监决定、表达边界闸门；
  - 升级 `product-design/SKILL.md`（v0.4.0）并新增 `product-design/references/spatial-archetypes.md`：6 种反 CRUD 空间原型，终结“左蓝侧栏 + 4 张白卡 + 表格”。
- **第 3 层材质与字族配方**：`frontend-craft/assets/recipes/surfaces.css`（3 浅 + 3 暗经校验对比度变量与中英数混排栈）。
- **第 4 层单招库与补齐起步样例**：
  - `frontend-craft/assets/moves/`（6 个双皮肤单招 HTML + `README.md`）；
  - `frontend-craft/assets/starters/` 新增 `landing/`、`editorial/`、`gallery-3d/`，填平 0.9.0 时期 3 处空白行。
