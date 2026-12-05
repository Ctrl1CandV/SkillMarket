# 技能与插件之间值得建立的关联（2026-12-05）

范围：根目录 10 个技能、三个插件的 18 个技能，共 28 个 `SKILL.md` 全部通读；读了各技能实际干活时依赖的参考文件和脚本入口，以及 `maintenance/` 里的阶段评估、交接、验收组、各技能评测和报告。仓库外打开了验收组第二轮的 4 份网页和视频成品（主意文件、简报、联系表、盲评截图），从 `runs-r2/*/log/events.jsonl` 里抽出了 4 次运行的工具调用统计和最终交付说明，并核对了第一轮 3 次网页运行的产物。没有看完整的视频，也没有听声音。

只读。除本文件外没有改动任何东西。

---

## 一、总的看法

这个仓库里值得新建的关联很少。“缺口有记录”和“对方被验证过”两条同时成立的，只找到两条：video-craft 的配乐来源和 grad-radar 读 PDF 时的退路。两条都只需要一句有条件的话。

关联的空间主要不在加法上。现有关联已经不少：dev-kit 的 `docs/briefs/`、product-design 的 `design-brief.md`、grad-companion 的 `.grad/`、capability-kit 内部共用的盘点脚本，都已经是第 2、3 档。它们的问题是名不副实，或者分量过重。实测里写了“交给 frontend-craft”，实现时却没读；三分之二的单页网页任务多写了一份和 `concept.md` 重复的 `design-brief.md`；配乐那条路写在参考文件里，但没有一次运行真正走过。

仓库主人的三个猜想，我的判断如下。

- **用工程的做法管网站、视频、PPT：** 不成立。三个 craft 技能已经各自内置了“写主意、两版对比、看图批评、交付”这一套流程。dev-kit 还没有在视觉成品上验证过。
- **文字交给管语言的技能：** 在成品文案上没有证据。评审从没因为文案判过输赢。课程口播那条已经连着，连得也对。
- **缺的能力由能力补位插件来补：** 只在配乐上有记录支持。生图、生片段的收益目前只有一次开发者手工样片。

---

## 二、通过检验的关联

### 1. video-craft 在宣传、MV、片头没有现成曲子时，用 soundgen 生成配乐（第 1 档，已有，应挪到会被看到的位置；先做一次零成本的验证）

**方向。** video-craft 做到第 3 步“声音”时，如果片子属于宣传、MV 或片头，用户又没有给曲子、也找不到授权音乐，可以用 soundgen 生成一首配乐，再回到自己的 `songmap.py` 卡点流程。

**缺口的证据。**
- `maintenance/video-craft/evals/2026-12-03-blind/results.md:19-21,29`：早市宣传题三臂的配乐都是模型用 NumPy 自己合成的。“宣传题技能没有加分……技能没有提供更好的音乐来源。”第 35 行把“配乐来源”列为下一轮第 1 项，第 59 行写明这一项“没有动”。
- `maintenance/video-craft/HANDOFF_GEMINI_2026-12-01.md:21`：用户定的目标是“不自己作曲。借用现有音乐或其他工具”。
- `maintenance/optimization/phase1-assessment-2026-12-03.md:122`：评估指出默认路径仍在教模型写和弦。
- 仓库外 `runs-r2/video-astra-skill` 和 `video-astra-noskill` 的交付说明都写了“原创配乐”。前者写“未亲耳试听”，两支都是代码合成的。注意这一组的 `ENV.md` 禁止调用生成服务，所以它只能说明“没有外部来源时模型会自己合成”，不能用来比较外部来源的效果。

**对方补得上的依据（偏弱）。**
- `maintenance/video-craft/studio/JOURNAL.md:403-404`：`24-hybrid-mistleaf` 用了一首 Lyria 3.5 生成的配乐和两张生成底版，“用户确认对比纯代码版效果大幅提升”。这是开发者手工做的一支，配乐和底版的作用混在一起，分不开。
- `plugins/capability-kit-plugin/skills/soundgen/SKILL.md:13`、`maintenance/retired/google-ai-ultra/README.md:21`：Lyria 在 Windows 上跑通过，约 2.5 分钟、44.1 kHz 立体声。这只是技术上跑通，没有用户试听的结论。

**收益多大。** 声音是成片里评审会直接评的部分（同一份记录第 9 行：“X 的声音有些机械”；第 10 行：“音乐节奏 Y 最好”）。在宣传类题材上，这是技能目前唯一明确“没有提供比模型自己更好的东西”的一块。如果验证成立，它挡住的是一整类问题：宣传片的配乐质感被代码合成器封顶。

**对方不在时。** 维持现状：先用用户的曲子，再找授权音乐，最后用 `sound.js` 编曲（`video-craft/references/sound.md:5-10` 已经写好了这个顺序）。

**最小的写法。** `video-craft/references/sound.md:9` 已经写了用 soundgen 生成。问题在位置：它在参考文件里，模型做声音时不一定会读到。12-03 那三版都没有走这条路。建议在 `video-craft/SKILL.md:71` 的“声音”一条末尾加一句，约 30 字：宣传、MV、片头没有现成曲子时，先看 [声音](references/sound.md) 第一节的来源顺序，再决定是否自己编曲。交接约定留在 soundgen 一侧，它已经写了产物位置、计费确认和核对方法，video-craft 只接回 `songmap.py`。

**风险和代价。** 要花钱，也要征得同意（soundgen 第 47-49 行已有规定）。还有授权和署名问题。生成的曲子模型自己听不到，卡点只能靠 `songmap.py` 的数据。讲题片不该用（`sound.md:5` 已写明以旁白为主）。

**怎样用很小的代价先验证。** `D:/Program Project/VideoCraftLab/renders/24-hybrid-mistleaf/bgm-cut.m4a` 是已经生成好的 Lyria 配乐。把它和同一题的纯代码版 `mistleaf-v150` 的音轨各截一段，只放声音，让用户盲听二选一，不用再花一分钱。用户明显偏向 Lyria，再改 SKILL.md；听不出差别，这条就停在现在的第 1 档。

### 2. grad-radar 遇到没有 HTML 版、只有 PDF，或要核对表格和图时，可以用 docvision（第 1 档，新增）

**方向。** grad-radar 的降级链第 2 步（没有 LaTeXML，只有 PDF），以及单篇阅读里核对表格数字和图的时候：本机装了 docvision，就用它读文字层、按物理页码取页、裁图核对；没装就照现在写的用宿主自带的能力。

**缺口的证据。**
- `plugins/grad-companion-plugin/skills/grad-radar/SKILL.md:58,130`：本地 PDF 和 `NO_HTML` 两种情况都只写了“宿主实际可用的能力”，没有具体做法。铁律（第 137 行）又要求“图的图注≠看过图”。
- `maintenance/grad-companion-plugin/reports/optimization-strategy-2026-10-04.md:30`：前身平台的三个综述阅读包全部是 `partial` 状态，表格普遍带“列值依文字层转录……仍待 PDF 核查”的警告。
- `maintenance/grad-companion-plugin/TODO.md` 里“用真实长文验证 HTML 切片、图表核对和导读”一项至今没有勾。
- `maintenance/grad-companion-plugin/reports/fix-2026-12-03.md:15`：0.6.0 删掉了对不存在的 `mineru`、`paper-reader` 的引用，改成泛称。现在能填这个位置的就是同仓库的 docvision。

**对方补得上的依据。** `maintenance/capability-kit-plugin/docvision/evals/2026-11-12-real-run/README.md`：在真实的 15 页论文上，两次都是四题全对、页码全对，包括第 7 页表 1 的数值和第 3 页图 2 的连线。它还发现了 fast 档会抽出页面上看不见的文字，并补了警告。扫描页 OCR 与原图逐字一致。每个条件只跑了一次，但核对的正是 grad-radar 缺的那一步。

**收益多大。** 中等。它影响笔记里的数字和图是否被真正核对过，这正是 grad-radar 自己强调的东西。不过 `maintenance/optimization/HANDOFF.md:16` 记录用户近期很少用 grad-companion，实际受益要看用户什么时候重新用起来。

**对方不在时。** 照原样走宿主的 PDF 读取，或请用户贴正文，并在“未覆盖”里写明表格和图没有核对过原图（grad-radar 现有的规则已经覆盖）。

**最小的写法。** 在 `grad-radar/SKILL.md:130` 的降级链第 2 条后面补一句，约 40 字：装了 docvision 时，可用它读文字层并按物理页码引用；表格和图用它的精读包裁图核对；来源记为 `external_parser`，`parser_name: docvision`。来源字段已经存在，不用新增。交接约定在 docvision 一侧，它的输出格式已经写好（`references/output-contract.md`）。

**风险和代价。** docvision 的完整 OCR 环境很重（MinerU 加模型），但 core 档只用文字层，比较轻。要写明“装了才用”，不能引导安装。云端 PaddleOCR 涉及上传，docvision 自己有同意流程，grad-radar 不必重复写。

**怎样用很小的代价先验证。** 挑一篇没有 HTML 版、带表格的 arXiv 论文，跑两次 grad-radar 的单篇 standard 阅读：一次装 docvision，一次不装。比较笔记里表格数字的正确率，以及是否写出了 PDF 页码。只需要模型费用，不涉及付费服务。

---

## 三、没通过检验的

| 候选 | 卡在哪一条 |
|---|---|
| 用 dev-kickoff / dev-acceptance 管网站、视频、PPT（猜想一） | 缺口不成立：三个 craft 技能各自已有主意文件、两版对比、看图批评和交付检查（验收组第二轮 4 次带技能运行都完整走完，见 `craft-acceptance/2026-12-05/README.md:133`）。对方也没验证过：dev-acceptance 只在代码项目上验过（`dev-kit-plugin/evals/2026-11-17-shortest-path/REPORT.md`），独立审查者判断视觉好坏的能力没测过；0.3.0 的新机制同样没测过（`phase1-assessment:147`）。如果强加，会变成“开工、做、验收”三段必经的链。长期多页项目已经通过 `docs/briefs/` 连着，够用了。 |
| 网页、视频、PPT 的文案交给 de-ai-flavor（猜想二） | 缺口没有证据：验收组两轮评审的话里没有一次提到文案（`craft-acceptance/2026-12-05/README.md:76-83,146-150`）。成品文案确实偏通用（如 r2 `web-astra-skill` 首屏的“从街角到河岸，为你的日常而造”），但输赢从来不在这里。对方的验证也弱：4.0.0 只有一轮模型评审，没有用户盲评（`de-ai-flavor/evals/2026-12-03-merge/README.md:19`）。画面里的标题很短，也不是 de-ai-flavor 处理的文稿形态。 |
| weekly-brief 的组会 PPT 骨架交给 presentation-craft | 对方没验证：presentation-craft 被评为“暂缓”，只测过一个任务，没有无技能对照（`phase1-assessment:239-247`），论文组会场景没测过（`HANDOFF.md:75`）。weekly-brief 现在写的“交给本机可用的文档处理技能”已经够用。 |
| presentation-craft 做实验进展页时，读 run-provenance 的 `.grad/runs` 表格 | 纯属推测，没有任何记录显示 PPT 里的数字出过错。 |
| presentation-craft 做论文组会时，用 docvision 从论文裁原图 | 推测：论文组会场景从没跑过（`HANDOFF.md:75`），看不出缺口有多大。 |
| 模型听不到声音，借 Gemini 来“听审”配乐和旁白 | 缺口是真的：r2 带技能的视频交付都写了“无法亲耳试听”（`runs-r2/video-astra-skill/task/brief.md` 末段）；12-03 评审听出过“声音有些机械”。但对方补不上：soundgen 只有转写，转写也没有端到端结果（`soundgen/SKILL.md:16`），没有任何“评价声音好坏”被验证过的能力。值得单独做个小探针，但现在不能连。 |
| frontend-craft 缺素材时更积极地生图、生视频 | 已有第 1 档（`frontend-craft/references/craft.md:55`），这个分量合适。再加重没有依据：验收组两臂都禁用了生成服务；Carbon 诊断说禁用压低了上限（`blind-similarity-diagnosis.md:126`），这是推测，不是测出来的。用户的口味记录也写着写实生成画面“跟项目无关”（`HANDOFF_GEMINI_2026-12-01.md:27`）。 |
| 三个 craft 技能共用配色、字体和看图审查（`HANDOFF.md:132`） | 违反“各管各的”和“不把对方的做法抄进来”。也没有证据表明共用之后成品会更好。 |
| dev-acceptance 的独立审查改由 windows-ops 的 `ai-dispatch` 派给别的 AI | 对方没验证：claude、codex 派单只做过参数预览（`windows-ops/SKILL.md:47`）。dev-acceptance 第 3 步已经写了 `claude -p`、`codex exec` 这类子进程做法。 |
| 用 diagnose 治 craft 运行里“补环境耗掉大量步骤”（`HANDOFF.md:62`，177 次调用里 79 次花在 LibreOffice 上） | 这不是排错的问题，是各技能自己的边界。presentation-craft 已经用“补环境只试一次”在本技能内解决（`presentation-craft/SKILL.md:38`）。 |
| 视频没有显卡时用 gpu-borrow 借 Colab 渲染 Cycles | 推测：Colab 上从没跑过 Blender，video-craft 自己的降档路线也没出过问题。 |
| capability-route 作为三个 craft 技能的固定第一步 | 会变成必经步骤。现在“不清楚有什么可用时看 capability-route”的写法（`video-craft/SKILL.md:24`）分量正好。 |

---

## 四、现有关联的问题

1. **tdd 指向一个不存在的步骤，名不副实，该改。** `plugins/dev-kit-plugin/skills/tdd/SKILL.md:42` 写“重构属于审查阶段（见 dev-acceptance）”，但 `dev-acceptance/SKILL.md` 里没有任何重构步骤。`phase1-assessment:153` 已经指出过，至今没改。改法有两种：把这句换成“重构在红绿循环之外另做”，或者删掉括号里的指向。

2. **dev-kickoff 交给展示技能的约定，在实测里没起作用。**
   - 首次实测写了“交给 frontend-craft、product-design”，实现时一次都没读（`shortest-path/REPORT.md:46`）。第二次读了，但没跑 pagecheck，换成了自己写的检查（同文件 `:85,115`）。
   - 之后补了“先读对应技能”的一句（`dev-kickoff/SKILL.md:71`），没有重测。
   - `plugins/dev-kit-plugin/README.md:16` 写展示类技能“会自动读取 `docs/briefs/` 确认单”，这只代表五个技能里各有一句“有确认单就先读”，没有一次运行验证过。
   - 建议把 README 的说法改成“有确认单时先读它”，并在下次 dev-kit 实测时顺带看这一条。

3. **单页网页任务多写了一份 design-brief，偏重。**
   - 验收组 4 次带技能的网页运行里，有 3 次除了 `concept.md` 还写了 `design-brief.md`：`runs/web-astra-skill`、`runs-r2/web-astra-skill`、`runs-r2/web-neon-skill`。两份的命题、主意和“不做”基本重复，例如 r2 Neon 两份的“不做”几乎逐条相同。
   - 第一轮时简报还越界规定了版面：Carbon 诊断说简报提前写进了“首屏亮相、次屏选配”（`blind-similarity-diagnosis.md:16`）。这一点 product-design 0.7.1 已经改了，第 78 行改成“简报只定判断和关系”。
   - 多写的原因可能有一部分在测试装置：`run_accept.py:105` 的提示词点了 product-design 的路径。但 frontend-craft 的描述里写着“跨页面……先用 product-design”，对单页并没有说“不用”。
   - 建议：在 `frontend-craft/SKILL.md:20` 那一段补半句，“只有一页、又没有现成简报时，不另写 `design-brief.md`，`concept.md` 就够了”。先用去掉 product-design 提示的提示词再跑一次网页，确认是不是装置引起的。

4. **video-craft 和 soundgen 之间的路写了但没人走过。** 见第二节第 1 条。

5. **course-production 对 video-craft 是硬依赖。**
   - 它的视频路线直接调用 `video-craft/kit/*.mjs`，并且按仓库目录写死相对路径（`course-production/references/视频制作与听审.md:53-57`、`SKILL.md:22`）。video-craft 不在、或按插件分开安装时，这条路线就走不通了。
   - 它还和 video-craft 的课程轨抢同一类触发（`phase1-assessment:271`）。
   - 它目前只在 dev 分支，可以先放着。发布前要做两件事：写明“没有 video-craft 时只走 PPT 或讲义两条路线”；路径改用 `<video-craft 目录>` 这样的占位。

6. **capability-kit 内部的依赖：作为插件可以，单独拷出来会断。**
   - clipgen、soundgen、gpu-borrow 的“用之前”都要跑 `<skill>/../capability-route/scripts/inventory.py`，计价和排障也都指向 capability-route 的参考文件（如 `clipgen/SKILL.md:21,43`）。在同一个插件里这样没有问题。
   - 但本机技能列表里 imagecraft、docvision 有单独安装的副本。单独安装时，`../capability-route/references/storage.md` 这类链接会断。
   - 建议在这几处加“插件内”字样，或者让盘点这一步可以跳过（直接跑 `gemini-api --help` 也能完成检查）。

7. **“当前模型不能看图时借 Gemini 看裁图”写了两遍。** 一遍在 `capability-route/SKILL.md:19,27`，一遍在 `docvision/SKILL.md:21` 及其 `remote-apis.md`。两处都写了命令和规矩。建议 capability-route 只留一句指向 docvision。

8. **本机装着的是旧版写作技能。** 这次会话里宿主列出的 de-ai-flavor 描述仍写着“深度立意交给 write-with-judgment”，write-with-judgment 也还单独装着。仓库里两者已经合并为 4.0.0（`README.md:14`）。仓库里 readable-reply 和 de-ai-flavor 之间的分工是对的，但实际使用时宿主拿到的是旧分工。这属于 `phase1-assessment` 第一节第 3 条“重复安装”的延续，同步安装就能解决。

9. **保留、不用动的现有关联。**
   - dev-acceptance 的审查者用 code-reviewer，排错时切入 diagnose；diagnose 发现确认单的前提不成立时退回 dev-kickoff。这些都是带条件的升级，不是必经的循环。
   - grad-companion 内部共用 `.grad/`（第 3 档）。每个技能都写了缺数据源时怎么办，例如 weekly-brief 第 22 行、experiment-design 第 65 行。
   - course-production 交给 de-ai-flavor 润色口播，只在“需要校正声线”时才走（第 15 行）。
   - grad-radar 写明用 de-ai-flavor 时以自己的规则为准（`extraction-guide.md:51`）。
   - video-craft 和 frontend-craft 在缺素材时各用一句话指向 imagecraft、clipgen、capability-route。
   - soundgen 指向 video-craft 的本机语音，并有 Gemini 语音兜底。

---

## 五、不确定的地方和要仓库主人定的事

- **第 1 条成不成立，取决于您的耳朵。** 我没听过任何一首曲子。Lyria 的“大幅提升”只有一次，而且和生成底版混在一起。建议先做第二节里那次零成本的盲听，再决定是否改 SKILL.md。
- **grad-companion 最近用不用。** `HANDOFF.md:16` 写的是暂时用不到。如果近期不用，第 2 条可以先记下，等重新用起来再加。
- **单页网页多写一份简报，是技能的问题还是测试装置的问题。** 我倾向于两者都有。要确认需要一次去掉提示的重跑，由您决定跑不跑。
- **生成画面和您的口味冲突。** `24-hybrid` 用的是写实生成底版，您又说过写实生成画面与项目无关。video-craft 里“分层底版”那一节（`references/drawing.md:118-135`）的分量是保持现状，还是降为一句话，需要您定。
- **证据的上限。** 我对能力补位插件在 craft 任务里的判断，都建立在一两次开发者手工样片和技术跑通上。验收组禁用了生成服务，所以没有带外部能力和不带外部能力的正面对比。我看了联系表和截图，没有看完整视频，也没有听任何声音。
