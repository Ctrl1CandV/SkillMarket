# 阶段 6b：终审多轮 A/B 实测与全面复查归档（2026-12-02）

- **目标版本**：`frontend-craft 2.1.1` + `product-design 0.6.0`
- **实测环境**：Pi CLI 盲写（零外链 CDN、无 Playwright 实机修图条件）
- **实测模型**：`openai-codex/gpt-6-luna --thinking high`（3 轮）+ `qwen-token-plan-individual-cn/qwen3.8-flash`（1 轮）
- **外部重资产保留路径**：`D:\Program Project\FrontendCraftLab\pi-eval-final\`（8 个单文件 HTML + 四宽 `pagecheck.mjs` 报告与截图 + 对比索引页，保留在仓库外供后续复用）

## 1. 本轮技能微调与全面复查修复

针对 v2.1.0 在江南园林图志上出现的「护眼但首屏过素、用 5 线简笔画占位」问题及全库复查结果，落地 4 项精准修正：
1. `frontend-craft/SKILL.md`：
   - 补强「**首屏必须立住高工艺活舞台（反“太素”线框感与简笔画占位）**」，要求展示页/发布页/图志首屏把 50–70% 视觉重心直接交给可交互或数据驱动的核心主舞台；
   - 明确动手前**实际打开并读完 1–2 个对应 `examples/*/brief.md`**；
   - 通道 A 硬底线补齐图内文字零缩放、甘特/排程块只写 `min-height` 不写死窄 `height`、次级标签对比度 ≥ 4.5:1。
2. `frontend-craft/examples/framed-showcase/index.html`：修复 `320px` 极窄屏下响应曲线 SVG 宽撑出与图例碰撞，使 **7/7 内置样例在 1440 / 1024 / 390 / 320 四宽全部达成 `Nothing measurable found.`**。
3. `frontend-craft/examples/README.md`、`frontend-craft/assets/kit/README.md`：清掉最后 2 处残留“锁死/硬映射”表述。
4. 删除旧改版残留空目录 `frontend-craft/assets/exemplars-live/`（6 个空目录，零引用）。

## 2. 四轮全新 A/B 对比摘要

| 轮次 & 模型 | 题材（全部全新，零留出题重叠） | Baseline 实测缺陷 | With Skill 实测结果 | 观察与归因 |
| --- | --- | --- | --- | --- |
| R1 · `gpt-6-luna` (`high`) | 星城地铁线网能耗与客流调度分析台（2–4h 久盯） | 10 类问题：深蓝赛博屏、2 处霓虹、4 英文眉标、128 小字、69 `px`、18 小触控 | 0 `px`、0 霓虹、0 英文眉标、0 触控缺陷；1440/1024/390 均 0 小字（仅 2 徽章 4.4:1） | 显著拉开：彻底去 AI 赛博味，长出低眩光轨道森绿/铜褐配色 + 4 视图 Tab + 单行指标带 |
| R2 · `gpt-6-luna` (`high`) | SORA-M3 机械双反胶片相机发布页（2–5m 沉浸） | 17 类问题：56 低对比、20 级字号、12 英文眉标、47 `px`、首屏仅静态简图 | 0 `px`、0 霓虹、低对比 56→2、英文眉标 12→2；首屏直接立起暗房黄铜四镜互动台 | 意图显著拉高，但 Luna 纯代码 3D/机械造型能力有限（对比同套技能下 Claude 5.5 Opus 的 8 层 3D 同轴单元），属模型上限而非技能缺口 |
| R3 · `gpt-6-luna` (`high`) | 中国高铁跨省时空压缩交互图志（15–25m 精读） | 19 类问题：非比例轮廓简笔画、106 小字、30 低对比、54 `px`、移动端碰撞溢出 | 0 低对比、0 `px`、0 英文眉标、0 碰撞、0 溢出、0 触控缺陷 | 彻底干掉简笔画占位，工程与数据效率极稳；编辑叙事气场偏克制属中/弱模型直白执行特征，不强加死模板 |
| R4 · `qwen3.8-flash` | 科研实验动物房与洁净室 18 间压差态势预约 | 17 类问题：暗蓝彩虹霓虹卡片墙、163 小字、71 `px`、16 小触控、四宽文字重叠 | 0 小字、0 `px`、0 低对比、0 霓虹、0 触控缺陷、7 级字阶；长出带比例尺/单向走廊的真建筑平面图 | 轻量模型显著跃升（唯纯盲写无 Playwright 留 4 处区域字段拼写 `undefined` 及窄室文字微碰） |

4 个技能版页面长出 4 套完全独立配色（轨交森绿 / 暗房黄铜 / 高铁苔岩 / 洁净室墨青），零风格撞车、零印报风滥用。

## 3. 全面体检结论

- `maintenance/frontend-craft/evals/check.mjs`：**175 checks passed**
- `maintenance/frontend-craft/evals/test_pagecheck.mjs`：**166 checks passed**
- 7/7 `frontend-craft/examples/*/index.html`：1440 / 1024 / 390 / 320 四宽 **全部 `Nothing measurable found.`**
- 内部 Markdown 断链：**0**（`frontend-craft` 88 文件 / 1.87 MB，`product-design` 5 文件 / 34.2 KB）
- 留出评测题防泄漏扫描（对照 `0c-eval-plan.md`）：**0 泄漏**
- 残余临时文件与空目录：**0**
