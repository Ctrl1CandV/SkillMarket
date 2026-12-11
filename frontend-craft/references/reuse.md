# 借现成的：参考源、快速定位与复查审查

目标是在**不破坏视觉统一**的前提下，用更少的手搓轮次做出**展示质感更高、交互更稳**的页面。关键不在“背下多少组件站”，而在走通三段：**精选低搜索成本的参考源 → 动手前按交付形态与用途精准定位 → 复查轮次实截交互态逐条审查，杜绝胡乱使用。**

省下来的轮次和代码精力，集中投入这一页独有的[核心对象](../SKILL.md)和首屏记忆点。

## 1. 精选参考源与零猜词定位

不要凭记忆猜组件 API，也不要花多轮去爬取杂乱的特效碎片站。写 `concept.md` 时，先按本次页面的**交付形态**（`html` 纯本地单页 / `react` 前端工程）和**用途**（`show` / `work` / `read` / `glance`）跑一条命令拿到决策清单：

```text
node <skill>/scripts/ref.mjs catalog --stack <html|react> --purpose <show|work|read|glance>
node <skill>/scripts/ref.mjs get <source>:<name> [<source>:<name> ...]
node <skill>/scripts/ref.mjs search <关键词> [--source coss|magicui|reactbits|engines|native|vanilla] [--vanilla]
```

四类精选参考源各自负责不同部位，均经实测验证可低成本获取且不绑定丑陋默认皮肤：

| 层级 | 参考源 | 擅长什么 | 适用形态 |
| --- | --- | --- | --- |
| **L1 浏览器原生** | `native:dialog-modal`、`popover-anchor`、`toast-top-layer`、`scroll-driven` | 零依赖稳底盘：模态焦点管理、防裁切锚点浮层、顶层回执提示条、渐进增强滚动动效 | `file://` 与工程通用 |
| **L1.5 零转译纯 HTML 配方** | `vanilla:spotlight-card`、`beam-flow`、`rolling-number`、`sliding-tabs`、`layered-surface` | 直接给单文件 HTML 用的高质感机制（源自 React Bits / Magic UI / NumberFlow / Open Props 核心算法，零框架依赖、无需重写 `.tsx`） | 纯本地 `file://` HTML |
| **L2 高克制应用部件** | `coss`（Cal.com 开源 Base UI + Tailwind，77 核心原语 + 531 生产模式，直查 `registry.json`）、`engines:cmdk`、`sonner`、`vaul`、`number-flow`、`tanstack-table` | **work / 工程应用**：⌘K 命令面板、弹性叠层提示条、拖拽抽屉、滚动数字、无样式大表与高质量表单控件 | React / Vite 等前端工程 |
| **L3 高展示冲击力部件** | `magicui`（`animated-beam`、`bento-grid`、`terminal`、`number-ticker`、`border-beam`）、`reactbits`（含 `*-JS-CSS` 纯 CSS 版，如 `SpotlightCard-JS-CSS`） | **show / 发布页 / 作品集**：拉高首屏与核心卖点的光影层次与动态连线。**每页严控 1–2 处，绝不铺满全页** | React 工程拉源码；纯 HTML 仅拉 `*-JS-CSS` 或用 `vanilla:*` |
| **L4 专业渲染引擎** | `engines:echarts`、`lightweight-charts`、`shiki`、`katex`、`roughjs`、`maplibre-gl`、`lucide`、`phosphor`、`motion` | 双轴/缩放图表、金融时序图、代码高亮、公式、手绘批注、矢量地图、统一多字重图标。三维见[三维网页](3d-web-craft.md) | 工程 `npm install`；单文件页用同目录 `vendor/` 经典脚本或 `<symbol>` |

**明确不用的源**：杂乱的碎片特效站（如 Uiverse 炫光按钮、未经核验的随机 CodePen 片段）、纯粒子烟花背景以及未经实跑验证的远程 CDN 链接。

## 2. 工程中快速定位与零转译落地

写 `concept.md` 时，在「排法：」后补一行 **`借力：`**（最多 1–4 处，写清“具体部位 + 选定的 `source:name` + 要解决的视觉质感或工程痛点”；决定拒绝的炫技特效写进「不做：」）：

- **按形态避免“转译税”**：
  - **纯本地 `file://` HTML 页面**：不要去拉 React `.tsx` / `motion/react` 源码再手工翻译成原生 JS（既费轮次又易引入构建脚本负担）。直接用 `vanilla:*`、`native:*`、`reactbits:*-JS-CSS` 或同目录 `vendor/` 经典脚本；成品里不得出现外网 CDN 或会被双击拦截的本地 `<script type="module">`（见 `pagecheck.mjs` 检查）。
  - **已有 `package.json` 的前端工程**：先读 `package.json` 复用已有依赖；遇到**双轴/缩放图表、⌘K 命令面板、弹性叠层提示条、滚动数字**这四类手写易出坑的高成本部件时，优先 `npm install` 成熟轻量包或用 `ref.mjs get coss:<name>` 拉源码，再把色值、字族、边框和阴影统一接回本页变量，不要自己从零手搓坐标轴精度和提示队列。
  - **改已有页面的一部分**：只替换最脆弱或最能拉高质感的 1–3 处局部，保留原页版式、配色与核心对象。
- **按用途守住红线（杜绝胡乱使用）**：
  - **`read`（久读文档 / 教程 / 报告）**：**禁止**引入 `magicui` / `reactbits` 的流光边框、光效卡片、粒子背景与 3D 倾斜。即使需求里顺口提到“加些炫酷光效或 3D 卡片”，也只借阅读增效部件（代码高亮、一键复制 + `native:toast-top-layer`、`native:popover-anchor` 术语注释、`vanilla:sliding-tabs`、清晰图表与单套图标），并在 `concept.md` 写明拒绝理由。
  - **`work`（高频工作台 / 后台）**：优先 `native:*`、应用原语（`coss`、`cmdk`、`sonner`、`vaul`、`number-flow`）与图表引擎（`echarts`），**不借**展示型流光边框和大面积悬停光效。
  - **`show`（发布页 / 品牌 / 作品集）**：高展示部件集中在首屏与核心卖点（≤ 2 处），其余板块留出呼吸。
- **防“参考源暗色引力”**：页面的浅色还是深色，必须先由题材、读者场合与 `concept.md` 定下，绝不因为参考源演示站默认深色，就把白天办公工作台或久读文档拖成深色暗场。
- **专业引擎剥皮底线**：图表库（如 ECharts）必须替换默认彩虹色板为本页主色+灰参照系、关掉默认独立图例框和 `toolbox`、开启 `tooltip.confine: true` 并随容器 `ResizeObserver` 重绘；直接用库内置 `click` / `tooltip` 交互，不去深挖内部实现重写命中计算。图标坚持全页单一线性库（`Lucide` / `Phosphor`），不混用两套图标或混入 emoji。

## 3. 复查审查：实截激活态 + 四问红线

第 5 步看图批评时，凡是借用了开源或参考部件，不能只看静态首屏图，必须**实际触发每处部件的交互激活态并截图核对**（例如展开的命令面板、触发后的叠层提示条与抽屉同屏状态、展开的术语/操作浮层、图表悬停读数、悬停追光卡或计费切换态），逐条过下面四问，写成 **`借力审查：`** 一段加进 `concept.md`：

1. **服不服贴（剥皮净不净）**：底色、描边、圆角、字族、阴影和图表色板是否已完全并入本页变量？有没有残留库默认彩虹色、独立图例框、违和暗色或突兀玻璃拟态？
2. **抢不抢戏（合不合用途红线）**：是否严守 `read` / `work` / `show` 红线，没有在文档或工作台硬塞炫技动效？相邻区域有没有动效打架、压过核心对象？
3. **激活态有没有瑕疵**：命令面板默认列表末尾有没有半行裁切？锚点浮层在屏幕底部或 390px 窄屏有没有被可用高度裁掉？提示条在抽屉打开时有没有遮挡底部操作或时间线？图表刻度有没有小数溢出或拥挤？
4. **真提质没有（删留裁决）**：拿这处参考部件和简洁原生写法对照——它是否**确实拉高了展示质感**或**省掉了复杂工程逻辑**？如果只是为借而借、看不出增量或反而让页面变花变重，**这一轮直接删掉退回原生实现**，写明删了什么、为什么。
