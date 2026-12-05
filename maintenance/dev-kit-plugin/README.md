# dev-kit-plugin 维护记录

开发技能组，替代已停用的 agent-parliament。核心是开发前后两头：开工时问清需求、写成确认单；收尾时由独立审查者按确认单逐条验收。中间的实现主要交给模型本身，只配了测试、接口设计、排错和代码审查四个方法技能。

运行文件在 [plugins/dev-kit-plugin/skills/](../../plugins/dev-kit-plugin/skills/)。2026-11-17 用图论课程设计在 pi（deepseek-flash）和 Codex（gpt-6.1-sol）上各跑一次，dev-kickoff 和 dev-acceptance 通过验收，见[试用记录](evals/2026-11-17-shortest-path/REPORT.md)；tdd、diagnose、codebase-design、code-reviewer 各用一个预先定好标准的小实验验证通过，见[实验结果](evals/2026-11-17-method-skills/REPORT.md)。0.2.0 起插件收尾，后续只按真实使用中观察到的问题再改。来源与本地改动见 [UPSTREAM.md](UPSTREAM.md)，待办见 [TODO.md](TODO.md)。

## 组成（0.3.1，2026-12-05）

| 技能 | 版本 | 作用 | 来源 |
|---|---|---|---|
| dev-kickoff | 0.2.1 | 开工追问，产出 `docs/briefs/` 确认单；含高风险不降级、中大型轻量反例自查与跨阶段短交接模板 | 新写；问法改编自 mattpocock/skills 的 grilling；吸收原 agent-parliament 高风险升级与 adversary 内核 |
| dev-acceptance | 0.2.1 | 开发者自测 → 独立审查者按确认单逐条验收（含不可信数据边界、证据层级与并行防卡死）→ 退回分流与熔断上限 → 提交 | 新写；吸收原 agent-parliament 熔断与证据过期规则 |
| tdd | 0.1.2 | 先写测试，按约定的接缝逐个切片（按验证档位按需触发） | mattpocock/skills 原文，微调引用与档位触发边界 |
| codebase-design | 0.1.0 | 深模块词汇、接口设计两遍 | mattpocock/skills 原文，并入 design-an-interface |
| diagnose | 0.2.0 | 先有会变红的复现命令，再找原因；承接连续两次修复失败的强制切入与路线失效退回 | 重写，骨架取自 Matt 的 diagnosing-bugs；吸收原 agent-parliament untangler 分流 |
| code-reviewer | 0.3.0 | 代码质量审查，新增不可信数据边界 | 正文重写；规则、语言指南取自 alirezarezvani/claude-skills（打分脚本在 0.2.0 删除） |

另在 [plugins/dev-kit-plugin/README.md](../../plugins/dev-kit-plugin/README.md) 附“极简全局规则短版”，对应“全局规则保持极短、具体工作流放进按需技能”的现代上下文工程做法；原 `agent-parliament-plugin` 已归档至 `maintenance/agent-parliament-plugin/archive/plugin-final/`。

product-design、frontend-craft、imagecraft、presentation-craft、video-craft 各加了一句“有确认单先读它”。

0.3.1（2026-12-05）只修了三句说得不准的话，来自[技能与插件互相配合那一轮](../optimization/linking-2026-12-05/README.md)：`tdd` 原来写“重构属于审查阶段（见 dev-acceptance）”，而 `dev-acceptance` 里没有重构步骤，改成“重构在红绿循环之外另做”；`dev-acceptance` 原来把图像也指去了网页检查脚本，改成网页用前端检查、图对照要求看原图；插件 README 里“展示类技能会自动读取确认单”改成“有本次确认单时会先读它”。

同一轮独立审查之后又改了两句：`dev-acceptance` 的描述原来以“……做完、提交之前使用”开头，一次单纯的“提交并推送”也会把它带出来，改成“要收尾验收时使用”，复测通过；`dev-kickoff` 0.2.1 在“交给谁”补了一句“哪一个没有装，那一部分就照确认单直接做”。

同一轮做了两次整项目实测，用的是这次改动之前的版本（`dev-acceptance` 0.2.0、`tdd` 0.1.1、`frontend-craft` 3.1.0、`product-design` 0.7.1）（五页的图书馆读者网站，Astra 与 Neon 各一次，委托里点了 dev-kickoff 和 dev-acceptance，没有点设计技能）：两边都自己读了 `product-design` 和 `frontend-craft`，写了确认单和设计简报，走了前端技能的整套流程；收尾时都派了没参与开发的审查者，审查者在开发者自测全过之后各查出了真问题（Astra 一处阻塞项，Neon 三个 bug 加一处边界情况），修完复核后才提交。

## 用户确认的决定（三轮追问，2026-11-17）

需求：
- 项目以小型为主：网页前后端、个人小工具、课程设计、研究与实验代码。跨很多次会话的大流程不装，包括 to-spec、to-tickets、implement、wayfinder、triage。
- 要能用在 Claude Code、Codex、pi，以及 Antigravity、ZCode。因此技能写成通用文字；宿主有子代理或提问工具就用，没有也能走完。
- 两头最重要：开头弄清需求和倾向，决定架构、功能和展示；结尾审查验证，并和开头呼应。
- 测试深度按项目的类别、对象和大小定。自用的小网页服务能用、显示效果好就算完成。
- 一个完整的功能点或一次局部重做提交一次，不零碎提交。推送等用户开口。

开工与收尾：
- 提问方式：有提问工具的宿主（Claude Code、Codex）用工具问，给推荐选项，并保留用户自己填写的入口；没有的（如 pi）就在对话里编号列出。
- 开工必问六个方面，其中“审美与展示”是用户特意加的，理由是大部分项目都有被看到的部分。
- 文档按寿命定：短期项目只写确认单；长期项目要有完整的管理文档，并及时更新。
- 收尾：要了解实现才能测的功能测试，由开发者自己做；其余审查必须交给没参与开发的审查者（子代理、子进程或新会话）。可以用同一个模型。

范围与入库：
- 技能组成如上表。
- 新技能、Matt 的原技能、本机三份旧技能（优化后），全部入库统一维护。Matt 的技能保留英文原文，只改指向没装的技能的引用。
- 这一轮不安装，不写安装脚本，也不在各宿主的全局说明里加提醒，这些留给用户以后安排的负责更新的 Agent。
- 用用户的图论课程设计做真实试用，计划见 [evals/2026-11-17-shortest-path/PLAN.md](evals/2026-11-17-shortest-path/PLAN.md)。

## 自检

```bash
PYTHONNOUSERSITE=1 /c/Users/11487/.conda/envs/skillmarket/python.exe -I maintenance/dev-kit-plugin/tests/check.py
```

检查各技能的 frontmatter、名字与目录是否一致，文内相对链接，提到的技能名是否在仓库里，以及外来技能是否附有许可证。只查结构，不能证明技能好用。
