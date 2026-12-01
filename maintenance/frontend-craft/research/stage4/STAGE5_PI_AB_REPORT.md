# 阶段 5：厚母本架构（v2.0.0）在 Pi 纯文本模型上的真实 A/B 验收（2026-12-01）

## 1. 背景与改造重点

基于阶段 4 盲评暴露出的根本原因（“过度蒸馏”：30KB 精品留在实验区，放进技能的只是 6–9KB 缩水骨架，且未替换旧灰白四卡母本），`frontend-craft v2.0.0` + `product-design v0.5.0` 完成了结构性加厚：

- 新增 `frontend-craft/examples/`：**7 套 20–45KB 完整成品级厚母本**（`analytical-console`、`spatial-floorplan`、`timeline-workbench`、`framed-showcase`、`spatial-3d-stage`、`scrolly-atlas`、`dual-pane-reader`），全部通过 `pagecheck.mjs` 四宽零告警校验，每套配 `brief.md` 改装说明书；
- 新增 `frontend-craft/assets/kit/`：题材锁死色卡（`themes.css`）与按容器像素重绘的零依赖 SVG 图表积木（`charts.js`）；
- 针对 **Claude 桌面端（无 Playwright）** 与 **Pi 纯文本弱模型（无视觉盲写）** 补齐一步路由 + 8 条纯代码数字硬栅栏，并将 `product-design` 升级为 5 行可执行《空间与分视图蓝图》。

## 2. Pi CLI 真实纯文本模型 A/B 对照结果（均无视觉能力 `images: no`）

通过本地 `pi -p --no-session --no-mcp --no-extensions --no-context-files` 在此前最棘手的两道留出题上直接实测：

| 对比组 | 模型（均为纯文本 `images: no`） | 无技能基线（`--no-skills`） | 挂载 `v2.0.0 + v0.5.0` 新技能 | 实测跃升 |
| --- | --- | --- | --- | --- |
| **T2 · 高校科研经费分析平台** | `deepseek-v4-pro` | 典型学生管理界面（深蓝顶条 + 4 张 Emoji 白卡 + 大表 + 柱图 + 彩虹饼图全堆一屏，首屏外高 2214px）；**5 类 `pagecheck` 告警**（10 低对比度、14 小触控、无 `color-scheme`） | 直接认领 `analytical-console` + `lab-crisp` 冷白石板深蓝：权威顶层 4 视图 Tab 分流 + 单行竖线指标带 + 出版级折线预警图 + 右侧风险提醒 + 哑光暗色切换；**`Nothing measurable found.`（0 告警！）** | **代差级提升**：从丑陋学生后台跃升为专业分析台，纯文本一次性零缺陷 |
| **T3 · 重庆青年建筑双年展** | `qwen3.7-max` | 浑浊暗灰模板 + 幼稚锯齿山峦 SVG + 英文装饰眉标；**10 类 `pagecheck` 告警**（100 处 `<12px` 小字、26 处低对比度含 1.12:1 隐形导航、51 条 `px` 字号、13 级乱字号） | 严格遵守默认浅色优先 + `editorial-ink` 纯白印报硬框：首屏左叙事右重庆 180m 高差剖面 + 滚动底墙 + 60fps 地形模拟 + 原生预约弹窗 + 可选石板暗场；**仅 1 处轻微告警**（0 对比度、0 小字、0 `px`、0 英文眉标） | **代差级提升**：彻底消除暗灰廉价模板与大量可读性硬伤 |

## 3. 顺手捕获并修补的细节

在肉眼审阅 `ds-t2-v2skill` 截图时发现右侧折线末端长中文项目名略微贴边，已同步将 `frontend-craft/assets/kit/charts.js` 的右侧留白升级为按最长系列标签自适应计算（`rightPad` 最低 128px、上限 180px）。

本地对比验收台路径：`D:\Program Project\FrontendCraftLab\pi-eval-v2\index.html`（`http://localhost:8777/`）。
