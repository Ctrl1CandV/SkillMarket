---
name: presentation-craft
description: 用于制作或改进面向严肃知识分享的现场汇报幻灯片，覆盖论文组会、实验进展、开题/中期/学位答辩、顶会 Oral、技术架构与方案分享、课程教学及研究评审。先写清汇报命题与核心取舍，把最难的核心图/表单独做到位，再做两版真正拉开美学流派的代表页看图选型；坚决去网页化（禁用 AI 味深蓝霓虹、圆角卡片堆砌、毛玻璃看板），按画册跨页与剧场极简逻辑做到一页一重点、充裕留白，经混合分层编译引擎输出轻量且 100% 原生可编辑的 PPTX，最后过真实 Office 渲染体检与高标准美学批评重做。不用于商业海报式艺术路演、仅查工具或写普通文章。
metadata:
  version: "2.0.0"
---

# Presentation craft

目标是做出**论证立得住、第一眼高级不累、跨电脑原生可编辑**的知识分享幻灯片。不出错、字够大、不溢出只是底线；真正让人眼前一亮的严肃汇报，靠的是**画册与剧场级空间留白、一页只讲一件事的叙事克制、真实光影/排印张力与经得起放大看的核心图/表**——而不是把幻灯片做成拥挤的 AI 网页看板。

**五条不可妥协的 2.0 铁律：**
1. **反网页 UI（Anti-Web-Slop）**：幻灯片是给几米外观众边听边看的**画册跨页、银幕与平面海报**，不是 Tailwind / SaaS 网页。默认**禁用**圆角卡片堆砌、毛玻璃弹窗、胶囊标签、AI 暗蓝霓虹光斑（`#080C14` 配青蓝发光圈）、48px 科技底网格、Bento 后台看板与方块小图标。
2. **一页一件事，拒绝视觉疲劳**：宁可多翻两页，绝不把大表、双图、KPI 卡片和长段解释塞进同一页。封面页只放标题 + 一行副标 + 主视觉（≤ 45 字）；常规页保持 50%–70% 主动留白，3 秒眯眼能抓住唯一焦点。
3. **严肃与惊艳兼容**：用**无字建筑/静物光影实拍质感**（可用 `imagecraft` / `image-generator` / `meshcraft` 或干净平面几何排印）+ **哑光炭黑/暖纸明暗交替** + **5×–9× 雕塑级排印尺度**建立高级感；严禁用生图画含字整页或重画真实实验图表。
4. **开放画布呈现核心图与表**：图表、三线表与机制图直接呼吸在干净纸面或暗场上，不套多余圆角白卡与投影壳；机制图用锋利印刷层级与比例化定量条证明观点，告别呆板 Visio 方框。
5. **100% 原生可编辑与真实 Office 验收**：通过混合分层编译引擎输出轻量 `.pptx`（实景底幕 + 原生文字/紧字距/中英双脚本字体 + 原生三线表/图表/OMML 公式/点击动画与 Morph 平滑转场），必须经真实 PowerPoint/LibreOffice 导出看图批评后再交付。

| 情况 | 怎么走 |
| --- | --- |
| 新汇报，无既定外观 | 走完 0 → 6 全部步骤 |
| 用户给了学校/实验室模板或指定风格 | 先跑 `inspect_template.py`；第 1、2 步照做；第 3 步不抽牌，直接在模板里做代表双页验证；第 4–6 步照做 |
| 局部修改已有 PPTX | 保留原件副本，只改指定页与必要关联页；跑第 5、6 步验收 |
| 只要提纲、选型或设计建议 | 只做到第 1 步（`deck-brief.md`）并按该范围交付，不启动工具链 |

项目里有 `docs/briefs/`（dev-kickoff 确认单）或 `design-brief.md`（product-design 简报）时先读，已定的受众、命题与约束直接沿用。缺的信息会实质改变论证或交付时集中问一次，其余采用可逆默认并说明（默认中文、16:9 `13.333×7.5 in`、原生可编辑 `.pptx` + 可重建源稿）。

## 0. 探测环境与模板

```text
python <skill>/scripts/doctor.py
```

按探测结果与[工具与编译](references/toolchains.md)选择引擎：
- **旗舰路线（首选）**：有 Node + `playwright-core` + `pptxgenjs` + 本机 Chrome/Edge 时，用 `scripts/html_to_pptx.mjs`。在 `1280×720` 画布完成精确排印与 DOM 体检（溢出、碰撞、对比度、字数密度与卡片堆砌检查），经**混合分层架构**编译为**轻量且 100% 原生可编辑 PPTX**（JPEG q=92 全幅实景底幕 `[data-layer="backdrop"]`、透明通道 SVG、原生紧字距 `charSpacing`、中英双脚本 `<a:latin>`/`<a:ea>`、原生三线表、原生图表、原生 OMML 公式、按 `data-step` 绑定的点击动画与 `data-transition="morph"` 原生平滑转场）。
- **零浏览器兜底 / 批量数据路线**：缺浏览器或以 Python 数据分析为主时，用 `scripts/slidekit.py`（内置 12 栏网格、`VStack` 流式游标、出版级三线表、原生图表、主题同步 Matplotlib、多面板裁切定位、SVG/OMML 与 `step` 动画标记）。
- **用户模板**：先跑 `python <skill>/scripts/inspect_template.py <template.pptx>` 读取主题色、字体与母版占位符，通过 `slidekit.Deck(template=...)` + `add_slide(inherit_background=True)` 继承母版而非硬盖白底（最终校验可加 `--template-mode`）。
- **跨技能视觉协作**（有则善用，绝不强绑）：复杂论文 PDF 抠图/表/公式用 `docvision`；封面或剧场转折页需要**零文字建筑/静物/材质光影摄影**时，优先调用 `imagecraft` / `image-generator` 生成纯视觉素材并经 `[data-layer="backdrop"]` 羽化融图（严禁生成实验数据图或带文字整页）；三维物理/机构示意用 `meshcraft`。离线无生图条件时，靠纯平面排印、大字比例与高水准几何构图同样可做到惊艳。

**补环境只试一次。** Python/Node 包直接装到任务目录；系统级渲染器（LibreOffice）在权限内常规尝试一次，装不了就停，绝不解包系统包或借 `proot`/改全局配置绕过。

## 1. 写一页 `deck-brief.md`（先定命题、拆页节奏与不做事项）

开工前在任务目录建 `deck-brief.md`，读 [证据与图表](references/evidence-and-charts.md) 理清论证归属（作者主张 / 报告者推断 / 本组实验 / 待验证假设），填满以下栏目后用脚本校验：

```text
python <skill>/scripts/brief.py task/deck-brief.md
```

- **场景**：`paper` / `progress` / `defense` / `talk` / `course` / `review`（只填一个词）。
- **命题**：一句话说出这场汇报的核心洞察（换一篇论文或换一组实验就不成立；“清晰、严谨、有条理”不算命题）。
- **听众与场合**：谁在听、熟悉度、时长、投影或屏幕共享、听完要做什么判断。
- **核心对象**：贯穿全稿的 1–3 个视觉主角（如开放画布主对照图、完整三线表图版、比例化架构流），写明跨页一致的名称、色码或定位锚点。
- **关键取舍**：最牵制版面的一对目标（如“一页讲透主结论的呼吸感 vs 同屏展示完整四方法三线表”），写清如何通过**拆页**而不是**硬塞缩字**解决，并写明切换条件。
- **不做**：同类汇报常犯、本次坚决不做的 2–3 件事（如“不做圆角卡片和毛玻璃”“不把大表和双图塞进同一页”“不把波动量级包装成稳定提升”）。
- **代表双页**：指定 1 页定调/破题页（`stage`）+ 1 页核心证据或机制页（`evidence`/`diagram`）。
- **页面清单**：每行 `- P01 | <stage|diagram|evidence|decide> | 本页唯一判断 | 主证据与归属 | 必要限定条件`。**一页只放一个核心论点**——发现某页塞了两张图或大表加长文，立刻在清单里拆成两页。

## 2. 核心视觉对象先单做

整份 PPT 的说服力与质感，七成取决于最关键的 1–2 个视觉对象（开放画布主数据图、带比例化定量条的平面印刷架构图、多面板局部放大图、主视觉静物照）。先把它们单独做出来并放大检查，达标后再放进幻灯片：

```text
python <skill>/scripts/object_check.py task/core-diagram.svg --brief task/deck-brief.md --out-dir task/qa/obj-01
```

按脚本打印的 5 个同行审查问题逐项看图（结构准确性、投影 16 pt 等效可读性、箭头不穿字、颜色只给主角、无多余盒框与误导编码），改掉最弱的 2–3 处再重跑，过关后再做页面。

## 3. 代表双页 A/B 选型（真正拉开两种视觉世界）

1. 先按自己对内容和听众的最佳判断，做出代表双页 `pilot-a.html`（或 `pilot-a.pptx`），用真实标题、真实数据与第 2 步做好的核心对象，做到成品级完成度。
2. 抽一张形式方向牌（脚本会确认 `deck-brief.md` 完整且 `pilot-a` 已存在）：

```text
python <skill>/scripts/draw_direction.py task/deck-brief.md --own task/pilot-a.html
```

3. 认真按抽到的方向牌和主色起点，另做 `pilot-b.html`（或 `pilot-b.pptx`）。**A 与 B 必须在底色极性/纸感材质、字体气质与空间构图上呈现肉眼一眼可见的流派差异**（绝不做成同一白底模板换个蓝红主题色）。
4. 并排看图选型：

```text
python <skill>/scripts/compare_pilots.py task/pilot-a.html task/pilot-b.html --brief task/deck-brief.md --out-dir task/qa/compare
```

打开 `ab.png` 和高清单页，回答脚本打印的 6 个去网页化与呼吸感问题，在 `deck-brief.md` 写下 `选择：...`。选更好的一版，把另一版身上更优的局部吸纳进来；分不出高下时选 A。**牌只是起点，不是全稿铁律**：后续哪一页用牌的画法显得挤或讲不清，那一页按内容和模态改。

## 4. 把选中的方向做足，铺开全稿

动手前读 [视觉做足](references/craft.md) 和 [标杆参数](references/benchmarks.md)，按需借用 [高质感单招](assets/moves/README.md) 中的版面机制（只借机制，用真实内容重做）：

- **四态模态 + 明暗呼吸节奏**：`stage`（画册对分封面、100–130 pt 雕塑大数字呼吸页、哑光炭黑剧场转折页，留白 55–75%）、`diagram`（开放画布平面印刷架构，配比例化定量条与原生 OMML，零圆角白卡壳）、`evidence`（一页只放一张开放画布单图或一张纯粹三线表，零冗余装饰）、`decide`（干净直给的结论边界与唯一拍板问）。相邻非对照页主动变化明暗或构图，绝不从第 1 页到第 15 页反复套同一个页眉+双框模板。
- **排印三元分工、紧字距与双脚本安全**：按 `doctor.py` 探测到的本机字体建立高反差排印（如 `Noto Serif SC` 衬线标题 + `Microsoft YaHei Light` / `Noto Sans SC` 正文 + `Bahnschrift` / `Consolas` 工业表格数字），大标题收紧 `letter-spacing`（`-0.8px` 至 `-3.5px`）；正文 16–20 pt，中文 run 必带 `lang="zh-CN"` 与正确 `<a:ea>`。
- **严谨证据与轻量原生资产**：原始实验图禁止生成式重画；封面/转折可用无字实拍光影素材配合 `[data-layer="backdrop"]` 平滑羽化；机制图与数据图直接浮在画布上；公式优先原生 OMML；必要处用 `data-step` 绑定分步点击与 `data-transition="morph"` 绑定平滑转场。

## 5. 多维体检、去网页化看图批评与定点重做

编译完成后，连续跑确定性结构与密度审查（含碰撞、对比度、字号、CJK 语言、单页字数、卡片堆砌 `web_card_clutter`、跨页雷同度）与真实办公软件导出渲染（含 PDF 断错行与边缘溢出检查）：

```text
python <skill>/scripts/audit_pptx.py task/deck.pptx --report task/qa/audit.json
python <skill>/scripts/render_pptx.py task/deck.pptx --out-dir task/qa/render-01 --brief task/deck-brief.md
```

先清零硬伤（错误、碰撞、截断、行首标点、拆词、寡字、数据/归属错误、卡片堆砌与过密告警）。再打开 `montage.png` 和每一页 `slide-*.png`，逐条回答脚本打印的 **8 个内容 + 美学批评问题**，写成 `批评：...` 记回 `deck-brief.md`。**挑出最弱的 1–2 页做结构级重做**（删掉多余框线、把过密页拆成两页、换更有力度的表达，而不是微调 2 pt），渲染到 `render-02` 并排比对——**新图不如旧图立刻退回**，把结论写进 `重做：...`。

## 6. 核验证据链与交付

逐页复核最终导出图并写 `task/qa/review.json`（含 `deck_sha256`、`content_review`、每页具体观察 `pages`；含动画页还须实际在放映模式检查初始隐藏、点击顺序、返回与重播并填写 `animation_review`，静态导出不能冒充放映验收），核对证据链：

```text
python <skill>/scripts/finalize.py task/deck.pptx --audit task/qa/audit.json --render task/qa/render-01/manifest.json --review task/qa/review.json --brief task/deck-brief.md --strict-brief --report task/qa/final.json
```

（锁定机构模板不抽牌时，给 `finalize.py` 额外传 `--template-mode`。）

交付最终 `.pptx` 及可重建源稿与本地素材（QA 过程文件留在任务目录）。交付说明如实交代：命题与关键取舍、双版选型与批评重做改了什么、实际可编辑边界（原生文本/表/图/OMML/SVG 与静物底幕分界）、真渲染软件与未验证范围（如动画放映或跨机字体回退）。不编造综合分数或无依据保证。
