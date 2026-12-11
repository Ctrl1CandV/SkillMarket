# 借力优质开源部件：选源、定位与复查

页面要兼顾**肉眼可见的展示质感**与**更低的工程返工量**，关键不是盲目从零手写，也不是堆砌网红特效，而是走通三步：**从精选高质量参考源取材 → 动手前精准定位 1–3 个高收益借力位 → 复查轮次逐项审核是否真提质、杜绝胡乱使用。**

## 1. 精选参考源与秒级查源工具

技能自带零依赖查源脚本 `scripts/ref.mjs`（缓存索引到本地，秒级搜索并拉取真实源码，不凭记忆猜 API，不盲目爬取网页）：

```text
node <skill>/scripts/ref.mjs catalog
node <skill>/scripts/ref.mjs search <关键词> [--source coss|magicui|reactbits|engines|native] [--vanilla]
node <skill>/scripts/ref.mjs get <source>:<name>
```

四层参考源各自负责不同战场，按页面用途与交付形态选：

| 层级 | 参考源 | 擅长什么（何时收益最大） | 适配形态 |
| --- | --- | --- | --- |
| **L1 浏览器原生** | `native:*`（`<dialog>`、`popover` + CSS 锚点、`animation-timeline`） | 零依赖稳底盘：模态焦点管理、防裁切浮层、顶层提示条、渐进增强滚动动效 | `file://` 与工程通用 |
| **L2 高克制应用部件** | `coss`（Base UI + Tailwind，77 核心原语 + 531 生产模式）、`engines:sonner`、`engines:vaul`、`engines:cmdk`、`engines:number-flow` | **work / 应用工作台**：高质量按钮组、分段切换、命令面板（⌘K）、物理拖拽抽屉、弹性叠层 Toast、滚动数字跳变 | React 工程可直接装包或拉源码；纯 HTML 可借其 CSS 分层阴影/缓动/交互参数 |
| **L3 高展示冲击力部件** | `magicui`（`animated-beam`、`bento-grid`、`terminal`、`number-ticker`、`border-beam`、`blur-fade`、`marquee`）、`reactbits`（`*-JS-CSS` 纯 CSS 版，如 `SpotlightCard-JS-CSS`、`TiltedCard-JS-CSS`、`Counter-JS-CSS`、`Stepper-JS-CSS`） | **show / 产品发布页 / 作品集**：拉高首屏与核心卖点区的光影质感、数据流动效、终端体验和指针交互手感。**每页严控 1–2 处核心位，宁缺毋滥** | React 工程直接按源码接入；纯 HTML 用 `--vanilla` 拉 `-JS-CSS` 或提取核心 CSS/RAF 机制无依赖转译 |
| **L4 专业渲染引擎** | `engines:echarts`、`lightweight-charts`、`shiki`、`katex`、`roughjs`、`maplibre-gl`、`lucide`、`phosphor` | 复杂交互图表、时序金融图、代码高亮、公式、手绘批注、矢量地图、统一多字重图标 | 工程 `npm install`；单文件页仅用同目录本地脚本或内联 `<symbol>` |

**不用的源**：杂乱的碎片特效站（如 Uiverse 炫光按钮、未经验证的随机 CodePen 片段）与纯花哨粒子烟花背景。

## 2. 快速定位：动手前定 1–3 个“高收益借力位”

写 `concept.md` 时，顺手多写一行 **`借力：`**（最多 1–3 处，写清“哪个部位 + 准备解决什么视觉或工程短板 + 拟查哪个源”）：

- **什么时候该借**：
  1. **展示质感能一眼拉开**：如指针追光微粒边框卡（`reactbits:SpotlightCard-JS-CSS`）、数据连线光束（`magicui:animated-beam`）、切换档位时的平滑滚动数字（`engines:number-flow` / `magicui:number-ticker`）、拟真交互终端（`magicui:terminal`）。
  2. **手写极易出坑且费轮次**：如 `⌘K` 命令面板（`cmdk` / `coss:command`）、弹性叠层提示条（`sonner` / `coss:toast`）、滑入拖拽抽屉（`vaul` / `coss:sheet`）、多系列缩放图表（`echarts`）、语法高亮（`shiki`）、防溢出浮层（`native:popover-anchor`）。
- **什么时候不要借**：普通正文排版、常规静态按钮和简单信息行，直接按本页变量手写最快最干净。
- **精准落盘步骤**：
  1. 跑 `ref.mjs search` 定位 1–2 个候选，再跑 `ref.mjs get` 读真实源码与依赖；
  2. **有 `package.json` 的前端工程**：优先复用已有依赖，确有高收益时 `npm install` 轻量包或拷入组件源码，并立即把颜色、字族、圆角、阴影改写为本页变量；
  3. **纯本地 `file://` 单页**：只提取源码里的核心 CSS 数学公式（如多层渐变衰减、遮罩描边、弹簧缓动）与极简原生 JS 逻辑写成零依赖本地代码，**严禁**塞入需要联网拉取的外部 CDN 或本地 `<script type="module">`（会被 `file://` 拦截）。

## 3. 复查审查：杜绝胡乱使用（四问红线）

在第 5 步看截图写“批评：”时，对页面里用到的**每一处参考部件**必须逐条过这四问，并写成 **`借力审查：`** 一段放进 `concept.md`：

1. **服不服贴（剥皮净不净）**：它的底色、描边、圆角、字族、阴影和强调色是否已完全并入本页色板？有没有残留原站的暗黑霓虹、默认彩虹图表色、独立方框图例或违和玻璃拟态？
2. **抢不抢戏（克制不克制）**：展示型动效/光效部件是否控制在 1–2 处核心位置？有没有多个区域同时闪烁/流动导致视线打架、压过核心对象？
3. **真提质没有（值不值得留）**：看着截图反问——如果把这处借来的部件退回普通静态写法，页面在**展示质感**或**交互可用性**上真的变差了吗？如果只是“为了用而用”、看不出明显增色或反而显挤显花，**立刻删掉退回极简原生实现**。
4. **稳不稳（工程底线）**：本地 `file://` 或 `npm run build` 0 报错、`prefers-reduced-motion: reduce` 下正常显示清晰终态、390px 手机宽度下无溢出且触控不小于 40px。
