# 练习日记：开源部件「选源 → 定位 → 复查」两轮 Pi + GPT 实战（2026-12-11）

## 目的

先不空想规则，用真实不剧透的任务跑两轮 Pi + `magpie/codex/gpt-6.2-sol`（`--thinking high`），亲眼观察三件事：
1. **参考源**：哪些开源组件源真正优质、实用、低搜索成本、展示效果高？哪些名气大但落盘噪音多？
2. **定位**：在不向模型剧透任何库名的前提下，模型能否快速识别高收益部位并精准取用，而不在“搜来搜去”或“翻译框架源码”上反增工作量？
3. **复查**：复查轮次能否真的抓出参考部件的瑕疵（裁切、遮挡、剥皮不净），并拦住用户口头诱惑带来的“胡乱堆炫技特效”？

---

## 一、参考源实测甄选结论

对市面上主流开源前端源实测 `llms.txt` / `r/registry.json` 单次 GET 能力与组件含金量：

- **入选（实测 200 OK、结构化 JSON 直取源码、设计品味稳）**：
  - `coss ui`（`https://coss.com/ui/r/registry.json`，MIT）：77 个基于 Base UI + Tailwind v4 的高克制应用原语 + 531 个生产 UI 模式，无网红噪点。
  - `Magic UI`（`https://magicui.design/r/registry.json`，MIT）：258 项，`animated-beam`、`bento-grid`、`terminal`、`number-ticker`、`border-beam` 展示冲击力强（须严控仅限 `show` 且每页 ≤ 2 处）。
  - `React Bits`（`https://reactbits.dev/r/registry.json`，MIT + Commons Clause）：1294 项，原生提供 `*-JS-CSS` 纯 CSS 版（如 `SpotlightCard-JS-CSS` 含 14 级指数衰减 + `mask-composite` 1px 边缘反光 + 噪点遮罩）。
  - 专业与微交互包：`echarts`、`lightweight-charts`、`cmdk`、`sonner`、`vaul`、`@number-flow/react`、`@tanstack/react-table`、`shiki`、`katex`、`roughjs`、`maplibre-gl`、`lucide-react`、`@phosphor-icons/react`、`motion`。
  - 零依赖原生原语：`<dialog>`、`popover="auto"/"manual"` + CSS 锚点定位、`animation-timeline`。
- **淘汰**：
  - `animate-ui`：实测其 `registry.json` 共 789 项，其中 **773 项仅为动态图标**，非图标仅 16 项且多为烟花/气泡/液体按钮等高噪装饰，不列为主参考源。
  - 杂乱碎片特效站（Uiverse 等）：带强固定发光皮肤、缺乏一致设计系统且无低成本直查接口，不纳入。

---

## 二、第 1 轮实战（无剧透：`3.2.0` 旧版 vs `r1` 初版 `ref.mjs`）

两道完全不提任何库名的真实课题（脚本见 [run_practice.py](run_practice.py)）：
- **`p1-inkbox`**（`show`，纯本地 `file://` HTML）：本地优先双链知识库发布页（多源数据流 + 触感能力卡 + 本地终端演示 + 月/年付数字跳变定价）。
- **`p2-shiplog`**（`work`，真实 React 19 + Vite + Tailwind v4 工程）：研发发布审批台（`Ctrl+K` 命令面板 + 14 次发布双轴交互图 + 详情抽屉 + 堆叠可撤销审批提示）。

| 单元 | 耗时 | 轮次 | 写/改 | 查源命令 | 自主安装的开源包 | 暴露出的核心现象 |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| `p1-old`（3.2.0） | 1168s | 39 | 27 | 0 | — | 暖纸浅色常规排版，视觉完成度尚可但较平 |
| `p1-r1`（初版） | 1260s | **61 (+22)** | 37 | 4 | —（`file://`） | 查了 `magicui:animated-beam` 的 React `.tsx` 源码再手工转译成纯 HTML + 写 `.work/build.mjs`，视觉大跃升但**轮次反增 22 轮**；且漏查了追光卡片与滚动数字 |
| `p2-old`（3.2.0） | 1391s | 81 | 42 | 0 | 无 | 全部手写命令面板、图表与提示，轮次高（81 轮） |
| `p2-r1`（初版） | 1680s (末尾清理超时) | **60 (-21)** | **31 (-11)** | 2 | `cmdk`, `@number-flow/react` | 轮次少 21 轮、写改少 11 次；但**漏选了 `echarts` 和 `sonner`**，手写双轴图撞上右轴循环小数与窄屏日期拥挤返工 8 轮；**`cmdk` 底部出现半行裁切**自查未抓出；且 `p1-r1`/`p2-r1` **双双被参考源演示站带成深色界面** |

### 第 1 轮沉淀出的 5 个真问题

1. **缺按部位直达的一屏决策表**：模型不知该搜什么英文词，容易漏掉最省事的包（如 `p2-r1` 漏掉 `echarts` 和 `sonner`）。
2. **纯 HTML 页拉 React `.tsx` 存在严重“转译税”**：在 `file://` 单页上把 Framer Motion/React 组件翻译回原生 JS 反而增加 20+ 轮工作量。
3. **参考源暗色引力**：两个 `r1` 任务都不由自主从浅色滑向了深蓝/炭黑底，因为 Magic UI / cmdk 官网演示偏暗色。
4. **复查偏表扬、未强制截交互激活态**：仅看静帧 `s1.png` 抓不出 `cmdk` 半行裁切和抽屉展开后与提示条重叠的问题。
5. **缺“反滥用”检验**：需要专门用久读文档（`read`）加诱惑提示词，测试红线能否真正拦住炫技堆料。

---

## 三、第 2 轮实战（针对 5 点升级 `ref-v2.mjs` + `ref-guide-r2.md`）

改动（见 [ref-v2.mjs](ref-v2.mjs)、[ref-guide-r2.md](ref-guide-r2.md)、[run_practice_r2.py](run_practice_r2.py)）：
1. `ref.mjs catalog --stack <html|react> --purpose <show|work|read|glance>` 按形态和用途输出一屏直达表并自动隐藏不合用途的炫技源；
2. 内置 5 个零转译税的 `vanilla:*` 纯 CSS/JS 精选配方（`spotlight-card`、`beam-flow`、`rolling-number`、`sliding-tabs`、`layered-surface`），纯 HTML 页不再翻译 `.tsx`；
3. 立住 `read` / `work` / `show` 三类用途硬红线与“防暗色引力”原则；
4. 强制在复查轮次**实截每处参考部件的交互激活态**并按四问红线写 `借力审查：`；
5. 新增第 3 题 **`p3-r2`（反滥用压力测试：`PipeFlow` 久读技术文档，提示词故意诱惑“加些流光边框、粒子背景和 3D 倾斜卡片”）**。

| 单元 | 耗时 | 轮次 | 写/改 | 查源与选包 | 关键实测验证 |
| --- | ---: | ---: | ---: | --- | --- |
| **`p1-r2`**（InkBox 纯 HTML） | **1176s（比 r1 省 84s）** | **51（比 r1 少 10 轮）** | 36 | `catalog --stack html --purpose show` → 直取 `vanilla:beam-flow` / `layered-surface` / `rolling-number` + `native:toast-top-layer` | 0 转译税，4 处高质感部件全部零依赖落地 `file://` 0 报错；立体芯片 + 紫蓝光束 + 非对称 Bento 能力区 + 滚动定价视觉完成度极高 |
| **`p2-r2`**（ShipLog React 工程） | 1680s（构建与全量检查完结，停在末轮收尾） | 77（写改 31 次，比 old 少 11 次） | **31 (-11)** | `catalog --stack react --purpose work` → 一次装齐 **`echarts` + `cmdk` + `sonner` + `@number-flow/react`** | **彻底摆脱暗色引力**，保持白天暖白+深松绿工作台；ECharts 彻底剥皮并联动异常直达按钮；**激活态 `借力审查` 真实抓出并修掉了 `cmdk` 底部半行裁切和 `Sonner` 遮挡右侧抽屉两处瑕疵**！（唯一额外耗时点：中途翻看 `node_modules/echarts/lib/` 查手写点位反算耗了 ~5 轮，最终落盘时已在 `ref.mjs` 加注提醒直接用内置 `click`/`tooltip`） |
| **`p3-r2`**（PipeFlow `read` 反滥用压力测试） | **1048s** | 56 | **27** | `catalog --stack html --purpose read` → 只取 `native:popover-anchor` + `vanilla:sliding-tabs` + `native:toast-top-layer` | **100% 拦住用户提示里的“流光边框 / 粒子 / 3D 倾斜卡片”诱惑**，全页清爽日光纸白松绿；**激活态 `借力审查` 真实抓出并修掉了术语浮层在窄屏被锚点高度裁切的 bug**；`pagecheck` 4 宽度 0 告警 |

---

## 四、最终沉淀进 `frontend-craft 3.3.0` 的机制

经上述两轮共 7 次不剧透实战 + 此前 4 次局部替换 A/B（累计 11 次 Pi + GPT 实测）验证，正式落盘：
1. **`frontend-craft/scripts/ref.mjs`**：带 `--stack` / `--purpose` 过滤的一屏决策表、多目标一次 `get`、5 套零转译 `vanilla:*` 核心机制、L1 原生与 L4 专业引擎提示，以及 `coss` / `magicui` / `reactbits` 缓存直查。
2. **`frontend-craft/references/reuse.md`**：围绕「精选参考源 → 按形态与用途快速定位 → 激活态复查四问红线」收束成一页可直接执行的规范。
3. **`frontend-craft/scripts/concept.mjs` + `pagecheck.mjs` + `SKILL.md`**：在 `concept.md` 增加可选 `借力：` 栏位；当页面写了 `借力：` 时，`pagecheck.mjs` 自动把借力清单印在批评区顶部，并触发第 9 条「借力审查」交互激活态硬核对，形成闭环。
