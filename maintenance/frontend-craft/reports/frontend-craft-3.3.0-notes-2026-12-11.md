# frontend-craft 3.3.0 维护说明（2026-12-11）

## 依据

为同时实现“提升页面展示质感”与“减少手写复杂交互和图表的工程负担”，先做参考源实测甄选，再用 Pi + `magpie/codex/gpt-6.2-sol` 累计跑了三组实测（总计 11 次独立运行）：
1. 现有页面局部替换 A/B 验收（[2026-12-11-reuse-ab/results.md](../evals/2026-12-11-reuse-ab/results.md)）：验证原生 `popover` + 锚点定位与本地 ECharts 剥皮的工程减负（`t2` 耗时 -36%、轮次 -40%），同时也暴露出仅做“防踩坑约束”对视觉拉升有限。
2. 两轮不剧透的端到端实战（[2026-12-11-ref-practice/JOURNAL.md](../practice/2026-12-11-ref-practice/JOURNAL.md)）：在第 1 轮暴露出 5 个真问题（缺按部位直达表导致漏选包、纯 HTML 页拉 `.tsx` 存在转译税、参考源暗色引力、未强制截交互激活态漏掉半行裁切、缺反滥用压力测），在第 2 轮用 `ref-v2.mjs` 与用途硬红线全部验证修复，并新增 `read` 文档反炫技诱惑压力测试全部通过。

## 改了什么

- **新增 [`frontend-craft/scripts/ref.mjs`](../../../frontend-craft/scripts/ref.mjs)**（零依赖秒级查源与定位脚本）：
  - `catalog --stack <html|react> --purpose <show|work|read|glance>`：按形态与用途输出一屏按部位直达决策表，并自动按用途过滤不合规的展示型动效源；
  - 内置 L1 原生原语（`native:*`）、5 套零转译税纯 HTML 高质感机制（`vanilla:spotlight-card` / `beam-flow` / `rolling-number` / `sliding-tabs` / `layered-surface`）及 L4 专业引擎要点（`engines:echarts` / `cmdk` / `sonner` / `number-flow` / `vaul` / `shiki` / `roughjs` 等）；
  - 直连并本地 24h 缓存经实测筛选的开源源码注册表（`coss ui`、`Magic UI`、`React Bits`），支持 `search` 与一次拉取多个目标的 `get`。
- **新增 [`frontend-craft/references/reuse.md`](../../../frontend-craft/references/reuse.md)**：落地「精选参考源 → 快速定位（零转译税 + 用途红线 + 防暗色引力）→ 复查审查（激活态必截 + 四问红线删留裁决）」三段规范。
- **更新 [`frontend-craft/scripts/concept.mjs`](../../../frontend-craft/scripts/concept.mjs) 与 [`frontend-craft/scripts/pagecheck.mjs`](../../../frontend-craft/scripts/pagecheck.mjs)**：`concept.md` 支持可选 `借力：` 栏位；当页面声明了 `借力：` 时，`pagecheck.mjs` 自动将其印在批评提示顶部，并触发第 9 条「借力审查」交互激活态红线核对（向下兼容所有无 `借力：` 的旧 `concept.md`）。
- **更新 [`frontend-craft/SKILL.md`](../../../frontend-craft/SKILL.md)**（`3.2.0` → `3.3.0`）、[`frontend-craft/references/craft.md`](../../../frontend-craft/references/craft.md) 与根目录 [`README.md`](../../../README.md)。

## 自查与实证摘要

- **静态与回归**：`ref.mjs catalog/search/get` 多目标与过滤均跑通；`linkcheck.py` 41 条相对链接 0 断链；`test_pagecheck.mjs` 61/61 全通过。
- **第 2 轮不剧透实测关键表现**：
  - `p1-r2`（`show` 纯本地 `file://` 发布页）：直取 4 项 `vanilla:*`/`native:*`，零转译税，轮次较第 1 轮下降 10 轮（61 → 51），4 宽度 `pagecheck` 0 告警，视觉层次明显强于 `3.2.0`；
  - `p2-r2`（`work` React 19 + Vite 工程工作台）：自主一次装齐 `echarts + cmdk + sonner + @number-flow/react`，摆脱暗色引力保持浅纸绿工作台，写入次数较 `3.2.0` 少 26%（31 vs 42），且激活态 `借力审查` 真实抓出并修掉了 `cmdk` 半行裁切与 `Sonner` 遮挡抽屉时间线两处问题；
  - `p3-r2`（`read` 技术文档反滥用压力测试）：在提示词明确诱惑“流光边框、粒子背景和 3D 倾斜卡片”的情况下，100% 拦住炫技堆料、仅借 3 项阅读增效部件，并在激活态复查中真实修掉术语浮层窄屏高度裁切，4 宽度 0 告警。
