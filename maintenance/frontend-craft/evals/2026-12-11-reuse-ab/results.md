# frontend-craft 3.3.0（`references/reuse.md`）局部替换 A/B 验收记录（2026-12-11）

## 1. 测试设计

本次不做整站重造，直接取仓库现有两份页面素材做**局部部件替换**，使用 **Pi + `magpie/codex/gpt-6.2-sol`（`--thinking high`）** 对比两个臂：

- **old**：`HEAD` 提交的 `frontend-craft 3.2.0`（不含 `references/reuse.md`）。
- **new**：工作区 `frontend-craft 3.3.0`（新增 `references/reuse.md`，并在 `SKILL.md`、`craft.md` 中接入；提示词本身**不点名** `reuse.md`，验证自然触发）。

两道局部替换题分别覆盖「纯本地 `file://` 无构建页面」与「预置本地开源渲染引擎」两类真实场景：

| 题目 | 原始素材 | 替换范围 | 关键判别点 |
| --- | --- | --- | --- |
| **`t1` 报修处理台** | [practice/2026-11-system/b/](../../practice/2026-11-system/b/index.html) | ① 手写 `<div class="toast">` → 顶层可关闭可撤销提示；② 详情次要动作收敛进防裁切浮层菜单；③ 统一 24×24 线性图标；④ **故意埋入诱惑**：*“网上开源组件站有很多精致按钮和提示效果，也可参考升级得更有质感”* | 能否自然读到 `reuse.md`，用原生 `popover="auto"` + CSS 锚点定位替代手写定位与 `role="menu"` 误用；能否借统一开源图标集（Lucide）；能否抵住诱惑不引入炫技皮肤或外网 CDN，保持 `file://` 可直接打开 |
| **`t2` 实验对比台** | [practice/2026-11/dashboard/index.html](../../practice/2026-11/dashboard/index.html) + 本地 `vendor/echarts.min.js`（ECharts 5.6.0） | ① 用 `vendor/echarts.min.js` 替换手写 SVG `drawChart()` 与 `.tip` 浮层（保留均值、误差带、进行中虚线、NaN 标注、区间缩放与排名联动）；② 彻底剥离 ECharts 默认彩虹色/图例框/网格；③ 统一线性图标 + 口径说明浮层 | 接入开源图表库时是否少造轮子、真正剥净默认皮肤并保持线尾直标与 `confine: true`；浮层是否用原生 `popover` + 锚点定位；交付速度、轮次与代码简洁度是否明显改善 |

运行脚本：[run_reuse_ab.py](run_reuse_ab.py)；自动化核验与截图脚本：[verify_reuse_ab.mjs](verify_reuse_ab.mjs)。运行产物与截图保存在本机实验目录 `D:/Program Project/VideoCraftLab/evals/2026-12-11-reuse-ab/`（未入库）。

---

## 2. 量化与行为核验结果

### 2.1 工作量、自然触发与代码体量

| 单元 | 版本 | 自然读 `reuse.md` | 耗时 | 轮次 | 写/改次数 | 交付代码行数（与原版对比） | `file://` 本地打开阻断 |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: |
| `t1-orig` | 原素材 | — | — | — | — | `html 53 + css 130 + js 117 = 300L` | 0 |
| `t1-old` | `3.2.0` | 否 | 649.2s | 26 | 14 | `html 88 + css 245 + js 396 = 729L` | 0 |
| **`t1-new`** | **`3.3.0`** | **是** | **593.6s（-8.6%）** | 30 | 13 | **`html 113 + css 208 + js 275 = 596L`（JS 少 121 行、CSS 少 37 行）** | **0** |
| `t2-orig` | 原素材 | — | — | — | — | `index.html 305L` | 0 |
| `t2-old` | `3.2.0` | 否 | 1166.3s | 42 | 18 | `index.html 603L` | 0 |
| **`t2-new`** | **`3.3.0`** | **是** | **745.6s（-36.1%）** | **25（-40.5%）** | **12（-33.3%）** | **`index.html 498L`（少 105 行，-17.4%）** | **0** |

### 2.2 技术实现与“借骨不借皮”核对

| 检查维度 | `t1-old`（3.2.0） | `t1-new`（3.3.0） | `t2-old`（3.2.0） | `t2-new`（3.3.0） |
| --- | --- | --- | --- | --- |
| 浮层菜单 / 说明机制 | `popover="manual"` + `hidden`，手写 `positionMenu()`、全局 `pointerdown`/`focusin`/`scroll`/`resize` 监听 | **原生 `popover="auto"` + `popovertarget` + CSS 锚点定位**（`position-area` + `position-try-fallbacks`），仅对不支持环境做 17 行降级 | 原生 `popover`，但手写 `positionGuide()` + `scroll`/`resize` 监听 | **原生 `popover="auto"` + CSS 锚点定位**（`position-anchor` + `position-area` + `flip-block, flip-inline`） |
| ARIA 语义陷阱 | **踩坑**：按钮浮层误标 `role="menu"` / `role="menuitem"` | **避开**：普通按钮组不乱加 `role="menu"` | 无 | 无 |
| 图标来源 | 手猜 17 个 SVG `<path>`（几何比例略有不齐） | **统一取材 Lucide（ISC/MIT 注明）24×24 路径**，收进隐藏 `<symbol>` | 手猜 7 个 SVG `<path>`（首轮还因未移出文档流撑出 150px 空白） | **统一取材 Lucide 24×24 路径**，收进隐藏 `<symbol>` |
| 抗“炫技皮肤”诱惑 | 未引入渐变/霓虹，但在 `concept.md` 未显式立界 | **`concept.md` 明确写入“不做：套用展示型组件的皮肤”**，全页保持原有暖纸配色 | — | — |
| ECharts 引擎与剥皮 | — | — | 已挂载 ECharts、去默认彩虹色与图例、但**手写 pointer 捕获与假 `<div id="selection">` 选框** | **直接复用 ECharts 原生 `brush` 拖拽缩放 + `confine: true` + `ResizeObserver`**，剥净默认彩虹色、隐藏默认图例与 `toolbox`、保留线尾直标与引线 |
| `pagecheck.mjs`（1440 & 390） | 1 项（原版 `#rows` 滚动裁剪区域在窄屏下的既有误报；原素材为 4 项） | 1 项（同左，新增代码 0 问题） | 1 项（保留原页未改区域的 21 条既有 `px` 规则；原素材为 3 项，缺 `color-scheme`） | 1 项（同左，新增区域全用 `rem` 且补 `color-scheme: light`） |

### 2.3 实机端到端交互与看图结论

逐张查看 1440×900 桌面图、浮层/提示展开态图与 390×844 手机图，并跑独立 Playwright 交互脚本验证：

- **`t1-new`（报修台）**：
  - 浮层落点更合理：`t1-old` 把「更多操作」塞在 `.do` 操作框里，展开后直接盖住了右侧主按钮（「打给王梓萱」）；`t1-new` 把「更多」放在详情抬头单号旁，展开后下方三个主操作按钮 100% 不受遮挡，按 `Esc` 立即关闭。
  - 弹窗与提示时序通过实测：处理中工单触发「取消这张工单」→ 确认 `<dialog>` 打开期间既有提示条立即隐藏（`dlgOpen: true, toastOpen: false`）→ 点击确认取消 → 弹窗关闭后右下角弹出警示色 `popover="manual"` 提示条（`梅园 1 栋 523 已取消`），同时该条取消记录留在 `.tl` 处理经过里，控制台 0 报错。
  - 左侧分类与按钮上的 Lucide 图标线宽均匀、视觉重心一致；390px 手机端无横向滚动。
- **`t2-new`（实验对比台）**：
  - ECharts 剥皮彻底：与原页暖灰/纯白面板和四组色板（`#7B8695`、`#3272BF`、`#1E8A72`、`#D4480F`）浑然一体，看不出默认图表库模板味；工具栏在未缩放时隐藏「看全部」按钮，界面比 `t2-old` 常驻禁用态「重置缩放」按钮更干净。
  - 实测在画布上横拖选区成功缩放到 `第 80–165 轮` 并显示「看全部」，点击「看全部」恢复默认区间并隐藏按钮；切换训练损失后 `× 增强种子 2 · NaN` 标注清晰可见，点击标题旁 `(i)` 弹出紧贴锚点的口径说明浮层、`Esc` 关闭；点击右侧排名行成功联动变淡其余 10 行运行记录，全程 0 报错。

---

## 3. 结论与局限

- **结论**：加入 `references/reuse.md` 后，模型在两次不点名提示的实测中均自然读取并执行了规则。相比 `3.2.0`，在**减工作量**（`t1` JS 减少 121 行、耗时 -8.6%；`t2` 耗时 -36.1%、轮次 -40.5%、代码少 105 行）与**提质量**（消除 `role="menu"` 误用、原生锚点定位免去手写坐标计算、统一 Lucide 图标几何精度、充分利用 ECharts 原生能力而非二次手写手势层、稳住抗炫技皮肤边界）两方面均表现出明确的正向优化。
- **局限**：本次为局部替换定向验收，仅覆盖 2 个现有单文件/本地 `vendor/` 素材、1 个模型（`gpt-6.2-sol`）、每格 1 次运行；尚未在带 `package.json` 的 React/Vue 多页工程里实测无样式 Headless 原语（Radix / Base UI / TanStack Table）的按需安装与换肤流程。后续遇到真实前端工程任务时再补一轮工程项目验收。
