# 任务 06：frontend-craft 与 product-design 去掉会让成品趋同的文字

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：`frontend-craft/`、`product-design/`、`maintenance/frontend-craft/`（只新增报告和存档，不改已有评测记录）
- 不要读：`maintenance/frontend-craft/evals/`、`maintenance/frontend-craft/practice/`、`maintenance/product-design/` 下的评测与练习记录。里面有测评题目和结论，读了容易把它们写进技能。
- 临时目录：`C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/fe`
- 报告：`maintenance/frontend-craft/reports/deanchor-2026-12-03.md`
- 目标版本：frontend-craft 2.3.0，product-design 0.6.2

## 一、要解决的问题

用户花了很多轮打磨这两个技能，最近几轮的成品有两个毛病：不同题目做出来的页面越来越像；整体不够出彩。这一轮只处理第一个：技能正文和样例里有一批文字，模型会把它们当模板照着做，或者把被点名“不要做”的东西反而记住了。已经观察到的趋同表现：

- 首屏都是“标题、说明、一行三个数字指标、大图”。
- 分析类页面都是“三四个标签页、一排四格指标、左边主图、右边告警列”。
- 浅色页面的主色集中在深墨绿、松青配赭橙。
- 每页都有一个带场景名的暗色切换钮、一个“滑块加三段切换加折线”的模拟器、彩色小眉标。
- 技能里的规则句子被写进了页面文案。

这一轮不新增设计方法，不重排技能结构，只做删改。原则：

- 不逐字点名反模式。要提醒的事改成说明原因的一般说法，或者交给自动检查。
- 不给具体色值、具体数量、具体版式当默认答案。保留的数字只限工程底线（对比度、最小字号、触控尺寸这类）。
- 样例是“可以拆借手法的成品”，不是换个题目就能用的模板。
- 可访问性、响应式、性能这些底线规则保留，不要顺手删。

## 二、逐项改动

行号来自早先的审计，以实际内容为准。每一项都先读上下文再改。

1. 七份 `frontend-craft/examples/*/brief.md`。其中六份自称“母本”，写着“严禁改坏的 3 条铁律”“换题目时只改这 3 处”之类。这与 `SKILL.md` 说的“样例不是模板”矛盾，也是趋同的直接来源。每份改成两小段：这个样例里值得拆借的手法是什么、为什么在这个题材上成立（两三条）；不要带走的东西（它的页面骨架、色号、指标带的数量和位置、文案句式），并说明换个题材时这些都该重新推导。删掉“母本”“铁律”“只改这 N 处”的说法。`examples/README.md` 第 9–15 行附近同步修改，并修掉指向已删除内容的引用。
2. 逐字点名的反模式：`frontend-craft/SKILL.md` 约 24、45、69 行，`frontend-craft/references/media-assets.md` 约 30、67 行，`product-design/SKILL.md` 约 58 行（“3–4 个视图 Tab”）。把“双按钮三指标”“圆角卡片”这类点名长句删掉或改成一般说法，例如“首屏的每个元素都要能回答‘它帮读者做了哪个判断’，答不出就拿掉”。全技能再搜一遍类似的点名句，一并处理，在报告里列出改了哪些。
3. `frontend-craft/SKILL.md` 里“三个候选方向”的做法：第一个候选现在容易被写成照抄技能点名的坏例子。改成：先写下不看本技能时你会直接做出的版本，用自己的话写，不引用本技能的用词；再提出与它在结构上不同的方向。
4. `frontend-craft/SKILL.md` 约 54 行强制每页有可交互的主舞台。改成只在数据与机理类题材（要让读者自己调参数、看变化）时采用；展示、叙事、图录类页面不需要。同时写明：三数字行、眉标、参数模拟器、暗色切换钮都是可选手法，题材不需要就不用。
5. 颜色：`frontend-craft/SKILL.md` 约 52 行的四个十六进制底色、约 57 行“某题材取某色”的举例、`references/dark-mode-craft.md` 约 10–13 行的固定色值。删掉具体色值和题材配色举例，改成推导办法（从题材的实物、材质、场所光线里取色，先定明度关系再定色相），保留对比度底线。`assets/kit/themes.css` 和 `assets/recipes/surfaces.css` 里有同名不同值的变量：先查清各自被哪些文件引用，能安全统一就以 `kit/themes.css` 为准统一；牵涉面大就不动，在报告里写清冲突的变量名和两边的值。
6. 去掉评测用的宿主和模型名：`frontend-craft/SKILL.md` 约 67 行、`assets/kit/README.md` 约 3 行的“Pi 纯文本模型”“Claude 桌面端”等。改成按能力说（能不能看图、能不能开浏览器）。全技能搜一遍 `Pi`、`qwen`、`deepseek`、`gpt`、`luna`、`Gemini`、“阶段 N”“Stage N”“盲评”这类开发过程用词，处理掉与使用无关的。
7. 失效引用：`frontend-craft/references/scenarios.md` 约 5 行、`references/review.md` 约 64 行指向已经不存在的内容。修正或删除。再跑一遍全技能的相对链接检查。
8. `frontend-craft/assets/starters/dashboard/`、`assets/starters/workbench/` 在全技能里没有任何引用。确认后移到 `maintenance/frontend-craft/archive/starters-2026-12-03/`（用 `git mv`），报告里说明。
9. 两个技能的 `description` 重写：只写做什么、什么时候用、不管什么，200 字以内，去掉口号和自我评价（“锁底线、放上限”“守住高下限”之类）。保留用户会说的触发词。
10. `product-design/references/spatial-archetypes.md` 约 5 行“优先从 6 个原型选 1 个”与技能说的“不指定模板”矛盾。改成：这些原型是用来对照和拆解的参照，先从任务和内容推导结构，再看和哪个原型接近、差别在哪。
11. 规则句子漏进界面文案的问题：在 `SKILL.md` 讲文案的地方加一两句，页面上的字是写给页面读者的，不出现本技能的规则、设计说明和自我评价。
12. 七个样例里有六个没有 `prefers-reduced-motion` 处理，违反技能自己的底线。给有动效的样例补上最小处理（减少动效偏好下关闭非必要动画），不改视觉。
13. `google-ai-ultra` 这个技能已经拆分并改名。`frontend-craft/SKILL.md` 约 46 行、`examples/framed-showcase/brief.md` 约 10 行、`references/media-assets.md` 约 22 行提到它的地方改成：生成图片用 `imagecraft`（它有本机、GPT 订阅、Gemini 三条通道），生成视频片段用 `clipgen`；不清楚手上有什么可用时看 `capability-route`。另外，原文把“按参考图改图”“图生视频”当成现成能力来写，这两项没有实测过，改成“可以尝试，结果要打开核对”。
14. 文字风格：两个 `SKILL.md` 按 `00-common.md` 的规则过一遍。“严禁”“绝不”“必须”密集的句子改成说明原因的平实句；粗体压到每个文件十处以内，只留真正的警示。不改变规则的意思。`frontend-craft/SKILL.md` 第 43、46 行附近各有一段近八百字节的长句，拆开。
15. 版本号、两个技能内各处写到版本的地方同步。在 `maintenance/frontend-craft/` 的待办或说明里记下这轮改动和没做的事。

不做：新增设计方法或样例；改 pagecheck 的检查逻辑；重排 references 的文件结构；改样例的视觉设计。

## 三、存档与验证

1. 动手前把 `frontend-craft/SKILL.md`、`product-design/SKILL.md` 和七份 brief 复制到 `maintenance/frontend-craft/archive/2.2.0-text/`，供前后对照。
2. 用技能自带的页面检查工具（看 `frontend-craft/assets/kit/README.md` 找到用法）对七个样例各跑一遍，改动前后各一次，告警数不能变多。需要 Node 依赖时装在临时目录，npm 用 `--registry https://registry.npmmirror.com`。本机有 Chrome。跑不起来就只试一次常规办法，然后如实写进报告。
3. 相对链接全部有效；`google-ai-ultra`、“母本”“铁律”不再出现；第 2、5、6 项处理过的词句用搜索确认。
4. 列出两个 `SKILL.md` 改动前后的行数、“严禁/绝不/必须”次数、粗体数。

## 四、报告

逐项状态；每项删了什么、换成了什么（各举一两处原文对照）；`themes.css` 与 `surfaces.css` 的处理结论；页面检查的前后结果；没做或拿不准的地方；你在通读时发现的、这份任务书没列出的趋同来源（只列出，不处理）。
