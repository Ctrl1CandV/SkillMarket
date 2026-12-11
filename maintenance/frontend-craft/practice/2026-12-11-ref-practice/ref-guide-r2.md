# 借力优质开源部件：选源、定位与复查

目标很明确：**用更少的手搓轮次，做出肉眼可见更有质感、交互更稳的页面，同时绝不胡乱堆料。**

## 1. 先跑一条命令看清单（0 猜词成本）

写 `concept.md` 时，先按本次页面的交付形态（`html` 纯本地单页 / `react` 工程项目）和用途（`show` / `work` / `read` / `glance`）运行一次查源清单：

```text
node <skill>/scripts/ref.mjs catalog --stack <html|react> --purpose <show|work|read|glance>
```

再对选中的 1–4 个高收益部位直接拉配方或源码（不凭记忆猜 API，不盲目上网爬页面）：

```text
node <skill>/scripts/ref.mjs get <source>:<name>
node <skill>/scripts/ref.mjs search <关键词> [--vanilla]
```

### 按交付形态避免“转译税”

- **纯本地 `file://` HTML 页面**：**不要去拉 React `.tsx` / `motion/react` 源码再手工翻译**（既费轮次又容易拖慢节奏）。直接取 `vanilla:*`（零依赖纯 CSS/JS 精选机制：`vanilla:spotlight-card`、`vanilla:beam-flow`、`vanilla:rolling-number`、`vanilla:sliding-tabs`、`vanilla:layered-surface`）、`native:*`（`<dialog>`、`popover` + CSS 锚点、`popover="manual"` 提示条）或 `reactbits:*-JS-CSS`；需要复杂图表时仅引入同目录本地经典脚本。成品里严禁出现外网 CDN。
- **React / Vite 等前端工程**：直接按需 `npm install` 成熟轻量包（如 `cmdk`、`sonner`、`vaul`、`@number-flow/react`、`echarts`、`shiki`），或通过 `ref.mjs get coss:<name>` / `magicui:<name>` 拉取标准组件源码并接入本页样式变量。**凡是涉及双轴/缩放图表、命令面板、弹性叠层提示条、滚动数字这四类高成本部件，在工程里优先用成熟包，不要自己从零手写坐标轴和队列状态机。**

### 按用途立住硬红线（杜绝胡乱使用）

- **`read`（久读文档 / 教程 / 报告）**：**禁止**引入 `magicui` / `reactbits` 的光效卡片、流光边框、3D 倾斜、粒子背景与跑马灯。即使委托里顺口提到“可以加些炫酷光效或 3D 卡片”，也只借**阅读增效部件**（清晰代码高亮与行号、一键复制 + `native:toast-top-layer` 回执、`native:popover-anchor` 术语注释、克制分段切换、数据对比图与统一线性图标），并在 `concept.md` 的「不做」与「借力审查」里写清拒绝炫技特效的理由。
- **`work`（高频工作台 / 后台 / 工具）**：只借 `native:*`、应用原语（`coss`、`cmdk`、`sonner`、`vaul`、`@number-flow/react`、`@tanstack/react-table`）与专业渲染引擎（`echarts`、`lightweight-charts`）。**不借**展示型流光边框或大面积悬停光效。
- **`show`（发布页 / 作品集 / 品牌页）**：允许精选 **1–2 处**高展示部件（如 `vanilla:beam-flow`、`vanilla:spotlight-card`、`vanilla:rolling-number` 或 `magicui` / `reactbits`）集中打在首屏与核心卖点，其余板块保持呼吸。

### 防“参考源暗色引力”

页面的浅色还是深色，必须先由题材、读者使用场合和 `concept.md` 决定，**绝不因为参考源官网是深色演示站，就把白天办公工作台或文档页被动拖成深色暗场**。`vanilla:spotlight-card`、`cmdk`、`sonner`、`echarts` 在浅色纸面底上同样极有质感。

## 2. 快速定位：在 `concept.md` 里写清「借力：」

在 `concept.md` 的「排法」之后写一行 **`借力：`**（列 1–4 处具体部位：写清部位 + 选定的 `source:name` + 要解决什么展示质感或工程减负问题；凡是不符合用途红线、决定不借的炫技部件写进「不做：」）。

## 3. 复查审查：交互激活态必截 + 四问红线

第 5 步看图批评时，对每一处借用的部件必须**实际触发它的交互态并截图检查**（如展开 `cmdk` 命令面板、悬停聚光卡片、弹出叠层 Toast、悬停图表读数、切换计费/筛选后），按四问红线写一段 **`借力审查：`** 加进 `concept.md`：

1. **服不服贴（剥皮净不净）**：底色、描边、圆角、字族、阴影、图表色板是否已全部接回本页变量？有没有残留库默认彩虹色、独立图例框、违和暗色或与页面脱节的阴影？
2. **抢不抢戏（合不合用途红线）**：是否严守用途红线、没有为了“科技感”在文档或工作台硬塞炫技动效？多个区域有没有动效打架？
3. **有没有可见瑕疵（实截交互态）**：命令面板列表底部有没有半行裁切？图表刻度在 390px 窄屏有没有小数溢出或拥挤？弹窗/抽屉打开时提示条有没有被挡或抢焦点？
4. **真提质没有（删留裁决）**：遮住这处参考部件和普通写法对比——它是否**真的拉高了展示质感**或**省掉了复杂工程逻辑**？如果只是徒增负担或让画面变花变重，**这一轮直接删掉退回极简原生实现**，写明删了什么、为什么。
