# presentation-craft 待办

当前设计、优化和验证范围见 [2.0.0 升级与验收报告](reports/upgrade-2.0.0-2026-12-28.md)（前期 1.0.0 重构见 [1.0.0 升级报告](reports/upgrade-1.0.0-2026-12-28.md)，历史基线见 [审查报告](reports/design-review-2026-10-09.md)），可重跑检查及示例见 [evals](evals/README.md)。

## 2.0.0（2026-12-28）

详见 [2.0.0 升级与验收报告](reports/upgrade-2.0.0-2026-12-28.md)。

- [x] 确立去网页化画廊 / 编辑 / 剧场极简主义体系：全面重写 `SKILL.md`、`craft.md`、`directions.md`（10 张高定方向牌）、`benchmarks.md` 与 `toolchains.md`，以 50%–70% 留白、一页一焦点、5×–8× 雕塑级字号级差、开放画布图表/Booktabs 三线表与哑光炭黑 `#0E0E0E` 暗场转折彻底告别“AI 网页 SaaS 看板味”。
- [x] 升级混合分层编译与后处理引擎：`html_to_pptx.mjs`（JPEG q=92 全幅实景底幕 `[data-layer="backdrop"]`、暗底/渐变色标提取、零遮挡 `backdrop-filter`、原生 `charSpacing`、逐形状/逐 run 双脚本 `<a:ea>`、全对象延迟 `data-morph-id` 命名与 `__bg` 消歧、反网页堆砌 DOM 体检）、`ooxml_post.py`（`Bahnschrift`/`Inter`/`Cascadia`/中文变量字体 SVG 净化、`mc:Ignorable="p14"`、`PC_CHROME::` `@descr` 持久化）、`omml.py`/`slidekit.py`（原生左/中/右 OMML 对齐 `<m:oMathParaPr><m:jc>`）与 `audit_pptx.py`（雕塑大数字 `title_size()`、`web_card_clutter`、`[bg:#HEX]`/`IMAGE_BG` 对比度）。
- [x] 用 6 份 100% 离线自包含高水准单招（`assets/moves/*.html`）全面替换 `1.0.0` 旧单招，全部通过真实 Microsoft PowerPoint 16.0 实渲与原生 `pdfplumber` 零告警校验（含 `--apply-motion` 与 `--embed-svg` 实渲探针）。
- [x] 完成 `progress-task/` 全部 5 份 CSV + `material.md` 的 7 页端到端完整实测（含真实 A/B 选型、本地相对摄影底幕、`render-01` → `render-04` 真实 PowerPoint 16.0 渲染与 `finalize.py --strict-brief` `complete: true`）。
- [x] 回归测试扩充至 27 项（`check.py`），通过两轮全新干净上下文 `Gemini Carbon (High)` 独立对抗验收（R1 发现 4 P0 / 4 P1 / 3 P2 全部根治 → R2 `VERDICT: PASS`，P0=0，P1=0，并随手清零剩余 3 项 P2）。
- [ ] 在真实 PowerPoint / WPS / Impress 放映模式中人工点击验证分步入场动画与 Morph 转场的实际播放表现。
- [ ] 在真实论文 PDF 组会场景中开展跨模型端到端实测与无技能对照。

## 1.0.0（2026-12-28）

详见 [1.0.0 升级与验收报告](reports/upgrade-1.0.0-2026-12-28.md)，旧版 `0.4.2` 已归档至 `maintenance/presentation-craft/archive/0.4.2/`。

- [x] 建立面向严肃知识分享的 0→6 工作流：`deck-brief.md` 强门控（`brief.py`）→ 核心对象单做（`object_check.py`）→ 10 张方向牌与 A/B 选型（`draw_direction.py` + `compare_pilots.py`）→ 双轨原生可编辑编译 → 真渲染批评与定点重做 → 证据链核验（`finalize.py`）。
- [x] 落地旗舰 HTML/CSS → 可编辑 PPTX 编译器（`html_to_pptx.mjs`）与 Python 零件库（`slidekit.py`），配齐原生 OMML 公式（`omml.py`）、共享 OOXML 后处理（`ooxml_post.py`，含 XSD 顺序修复、三线表跨列底线、SVG 净化双嵌与 PptxGenJS 表格 ID 去重）与模板母版探测（`inspect_template.py`）。
- [x] 用 5 份可编译高质感单招（`assets/moves/*.html`）全面替换旧版静态样张与固定 12 主题。
- [x] 升级 `audit_pptx.py`（AABB 碰撞/穿字/遮挡、WCAG 对比度、跨页雷同）与 `render_pptx.py`（Print 清晰度导出、安全 COM 回收、多后端 PDF 断行与溢出检查）。
- [x] 回归测试扩充至 25 项（`check.py`），通过 8 轮干净上下文独立验收（Round 1 `Gemini Carbon (High)`，Round 2–8 干净上下文 `inherit`；最终 R8 `VERDICT: PASS`，P0=0，P1=0）及 11 份真实 Microsoft PowerPoint 16.0 端到端实渲验证。
- [ ] 在真实 PowerPoint / WPS / Impress 放映模式中验证分步点击动画的初始隐藏、顺序、返回与重播。
- [ ] 用 1.0.0 对 `progress-task/` 与真实论文 PDF 跑一轮完整模型端到端实测与无技能对照。
- [ ] 视需要微调 `omml.py` 两项非阻断 P2（`fallback_unicode()` 对 `\_`/`\%`/`\&` 非字母转义与矩阵末尾多余 `\\`）。

## 0.4.2（2026-12-03）

详见 [修订报告](reports/fix-2026-12-03.md)。

- [x] 统一样张起排字号为标题 36 pt、正文 18 pt，说明 12 组配色与构图共用字体和字号。
- [x] 按探测结果选择 PPTX 引擎；样张脚本在缺包时仍可查看帮助，探测补上 Matplotlib 和 NumPy。
- [x] 折线页按数据取纵轴；重建两份样张与总览，逐页看 PowerPoint 导出并跑结构审查。
- [x] 明确试做两页的检查顺序和动画的验证边界；更新技能版本。
- [ ] 制作可复用的做稿零件库。
- [ ] 做无技能对照，并观察全稿铺开前是否先完成两页检查。
- [ ] 在实际放映中检查图片和图表的分步出现，以及不同播放软件中的淡入、同组出现、返回和重播。

## 0.4.0（2026-11-12，Windows 本机补验）

依据 [真实渲染补验](evals/pi-run-2026-11-12/README.md#真实渲染补验2026-11-12windows-本机)：PowerPoint 16.0 渲染两份实测成品，逐页对照近似预览。

- [x] 真实渲染补验：无字体回退；近似预览漏掉窄框折行、表格边框、箭头和竖直对齐。
- [x] 近似预览零件：不收进技能（漏掉的正是要验证的细节）。
- [x] 行首标点：查明是中文没标 `lang`，PowerPoint 按西文规则断行；`audit_pptx.py` 新增 `cjk_lang_unset`，`toolchains.md` 写明 `lang: 'zh-CN'`。
- [x] `render_pptx.py` 从导出 PDF 报告断错的行（`text_check`）。
- [x] 字号与标题：用户盲选成对页面，正文 16 pt 胜过删短后的 20 pt，标题 36 pt 胜过 26 pt。阈值留在 16 pt；新增 `title_scale_weak`（标题不到正文 2 倍），`design.md`、`themes.json` 改为标题 34–36 pt。各只有一组对照。
- [x] 两份样张标 `zh-CN`、标题 36 pt，重建并用 PowerPoint 重做总览图。
- [x] 带改动重跑 1 次（deepseek-flash）：用上了 `lang` 和 `text_check`（断行 28 → 0），标题按警告提到 34 pt。运行中途改过技能，标题部分只算半次验证。回归测试共 17 项。
- [ ] 模型仍把指标调到警告线（标题正好 2 倍）。观察下一次实测，暂不加码。
- [ ] 表格边框、箭头、竖直对齐这类非文字问题仍只能靠看图；本次重跑第 5 页误差棒的画法别扭，模型没有发现。
- [ ] `design.md` 新字号（标题 34–36、正文 18–24）没有完整跑过一次。

## 0.3.0（2026-11-12）

依据 [pi 实测记录](evals/pi-run-2026-11-12/README.md)：deepseek-flash 带技能做实验进展 PPT，改前改后各 1 次。

- [x] 补环境只试一次：SKILL.md 与 `doctor.py` 的 `no_renderer_advice`。实测补渲染器的调用 79 → 1。
- [x] `audit_pptx.py` 报告每页中位字号，新增 `body_type_small`、`small_type` 警告与 `--body-pt`、`--small-pt`；补 1 项回归测试（共 14 项）。
- [x] 真实渲染补验：见 0.4.0。
- [x] 字号阈值：不提高，见 0.4.0。
- [x] “16 pt 是底线不是目标”：0.4.0 改为“先放大标题”，原句删除。
- [x] 近似预览零件：不收，见 0.4.0。
- [ ] 论文组会场景还没测（需要真实论文 PDF）。

## 0.2.0 及以前

- [x] 收录免费本地制作、原生基本点击动画与实际导出审查流程；补齐六种可调整的风格方向。
- [x] 删除只有界面显示信息的 `agents/openai.yaml` 及空目录；运行文件和维护资料分别放 main、dev。
- [x] 加固损坏/重名 ZIP 拒绝、旧审查缺少动画信息和记录类型错误的检查；保留可重复执行的标准库用例。
- [ ] 在实际 PowerPoint/WPS/Impress 放映中检查出现、淡入、同组出现、返回和重播，记录软件版本及范围。维护用例只检查原生时间线结构与 LibreOffice 导入识别，不替代放映。
- [ ] 在真实组会和课程任务中观察六种风格方向的选用效果；只在发现具体问题时调整，不把方向表扩成固定模板限制。
- [ ] 用户需要网页路线时，再验证本地 Slidev 的具体导出版本与编辑边界；当前不声称该路线已经本机端到端测试。
