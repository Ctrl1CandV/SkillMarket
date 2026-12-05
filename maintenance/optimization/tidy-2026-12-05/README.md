# 审查与整理（2026-12-05）

第三阶段（个人网站）开始前做的一轮：先审查全部技能和插件是否达到前两个阶段的目的，再清理仓库和开发中用到的目录，调整 `maintenance/` 的结构。方案见 [PLAN.md](PLAN.md)，用户确认后照做；方案之外没有删任何东西。

## 一、审查结论

由一个 Opus 5.5 子代理只读审查，主要几条我逐条核对过。结论：前两个阶段的目的基本达到，没有必须先修才能进入第三阶段的问题。

| 技能或插件 | 第二阶段的小修 | 现状 |
|---|---|---|
| frontend-craft 3.2.0、product-design 0.7.2、video-craft 2.1.1 | 全部做完，另外去掉了样例里的锚定和过程记录 | 唯一有用户盲评的一组：12-05 第二轮带技能的一版四行全胜 |
| dev-kit 0.3.1 | 按决定只做了几处 | 两次整项目实跑里，独立审查查出了自测漏掉的缺陷 |
| de-ai-flavor 4.0.0、readable-reply 2.0.1、git-governance 1.1.1 | 都做了 | 没有用户或独立评测 |
| grad-companion 0.6.0 | 脚本缺陷已修，审查者重跑 11 项回归通过 | 文风没动 |
| skill-search 0.3.1、windows-ops 0.2.1、capability-kit 0.1.1 | 都做了 | 实验性：没让模型完整实测过一次真实任务 |
| presentation-craft 0.4.2 | 做了 | 暂停维护 |

第一阶段归纳的五个共性问题：

1. 验收可信度：部分解决。craft 三件套改成用户盲评、题目不在技能里、两个强模型；但每格只跑一次，视频题两轮相同。其余技能没有用户或独立评测。
2. 文风喊口号：入口 SKILL.md 已经平实；video-craft 的 `references/spectacle-3d.md` 还有“铁律/严禁”和五个具名美学预设，imagecraft 的 SKILL.md 有几处。
3. 不能直接安装：用户决定延后。
4. 私人信息：main 干净；dev 的 `maintenance/` 里还有 57 个文件写着个人用户目录路径，这一轮已改掉（见第四节）。仓库是公开的，已推送的历史和提交作者邮箱不在这次范围内。
5. 依赖说明：跨技能的提及都写成“装了就用，没装照常做”；插件内技能之间的相对链接在单独安装时会断，和插件清单一起延后。

main 的完整性：版本号与 27 个 SKILL.md 一致；技能目录里的相对链接 0 处失效；没有旧技能名被当成现存技能引用。

## 二、删了什么（共约 22.3 GB，删后不可恢复）

先移到同盘的暂存目录，下面第五节的验证都通过后才永久删除。

| 内容 | 大小 |
|---|---|
| VideoCraftLab `evals/` 下 video-craft 1.x 的 A/B 运行、12-03 盲评、阶段 5 和 6 的实验 | 11.77 GB |
| VideoCraftLab `evals/ab-1130`（1.x 时期暂停的盲选，用户决定不再揭盲） | 3.27 GB |
| VideoCraftLab `cache/`（安装 conda 环境时的 pip、npm 下载缓存）和空的 `media/` | 3.04 GB |
| VideoCraftLab `research/` 三轮采集代理的 events/session 日志（清单、打分页、拆解结果保留） | 1.30 GB |
| VideoCraftLab `renders/00-*` 到 `11-*` 早期练习曲 | 0.55 GB |
| VideoCraftLab 12-05 两轮的技能副本、触发测试每条的工作目录、中间音视频、配乐对比的 wav | 0.82 GB |
| FrontendCraftLab 余下部分（重复的 deps、临摹件、旧评测、旧发布包）；展示件先搬走了 | 0.12 GB |
| 仓库工作区里不入库的：12-05 盲评页（作品是复制来的，可用 `blind.mjs` 重建）、12-03 前端盲评运行、三个页面的检查截图、所有 `__pycache__` | 0.54 GB |
| Claude 临时目录里已结束会话的工作目录和草稿 | 0.9 GB |

ChatTTS、faster-whisper-medium 两个模型是 7–8 月下载的，早于本项目，没有动。

## 三、留下和搬迁

- 原 FrontendCraftLab 的展示件（三个媒体演示页、有无技能对照）搬到 `VideoCraftLab/showcase/web/`，网页调研搬到 `VideoCraftLab/research/frontend-2026-12/`；阶段 5 那支模型带技能做的片头搬到 `VideoCraftLab/showcase/video/`。FrontendCraftLab 目录已删。
- `VideoCraftLab/showcase/README.md` 列出第三阶段可用的作品：哪些是模型带技能自主做的，哪些是手工练习，哪些用了生成素材要标注。
- 三个一直没入库的 12-01 页面（声学展台、双年展导览、GPU 成本分析台）入库了 `index.html`，声学展台另留第一阶段评估引用的那张截图。
- VideoCraftLab 从 23 GB 降到 2.7 GB，README 改写为整个 SkillMarket 的仓库外工作区。

## 四、仓库目录调整

`maintenance/` 顶层从 26 项减到 16 项，和 main 一一对应（说明见 [maintenance/README.md](../../README.md)）。旧记录里如果还写着下表左边的路径，按右边找：

| 原位置 | 现位置 |
|---|---|
| `maintenance/docvision/`、`maintenance/imagecraft/` | `maintenance/capability-kit-plugin/docvision/`、`.../imagecraft/` |
| `maintenance/experiment-design/` | `maintenance/grad-companion-plugin/experiment-design/` |
| `maintenance/craft-acceptance/2026-12-05/` | `maintenance/optimization/craft-acceptance-2026-12-05/` |
| `maintenance/agent-parliament-plugin/`、`write-with-judgment/`、`course-production/`、`google-ai-ultra/`、`mineru/`、`modern-web-guidance/`、`skill-eval/`、`ROADMAP.md` | `maintenance/retired/` 下同名 |
| `FrontendCraftLab/gemini-media-demo/`、`pi-eval-final/` | `VideoCraftLab/showcase/web/` |
| `FrontendCraftLab/research/` | `VideoCraftLab/research/frontend-2026-12/` |

配套改动：

- 用脚本改写了被移动文件之间的相对链接和代码里写死的 `maintenance/<旧目录>` 路径（74 个文件），移动前已失效的历史链接不动；顺带修好了 imagecraft、docvision 记录里 13 处指向插件迁移前位置的链接。
- 层级变深的脚本改了 `parents[N]` 和 `../` 的层数：docvision、imagecraft 的测试和脚本，course-production、write-with-judgment 的检查脚本。
- 新增 [tools/linkcheck.py](../../tools/linkcheck.py)；重写 `maintenance/README.md`；`optimization/HANDOFF.md` 开头注明已过时。
- docvision 的 `references/evaluation.md`、`local-setup.md` 里指向 dev 维护目录的路径跟着改了（只改路径，不改版本号）。

## 五、审查发现、一并修的

- dev 上 57 个文件 107 行个人用户目录路径，换成 `%USERPROFILE%`（Git Bash 写法的换成 `$HOME`）。
- dev-kit README 两处“提交前用 dev-acceptance”改成“要收尾验收时”，和描述一致。
- 根 README：presentation-craft 标“暂停维护”，capability-kit、windows-ops、skill-search 标“实验性”，并说明两个标记的意思。
- capability-kit README 标题补版本号。
- dev-kit 的结构自检 `tests/check.py`：原来指向 imagecraft 迁移前的位置，一运行就报错；修好后发现两条断言还是 0.3.1 之前的写法（tdd 的重构一句、craft 技能对确认单的提法），按现在的文字改了。现在 97 项全过。

## 六、验证

| 检查 | 整理前 | 整理后 |
|---|---|---|
| 技能目录的相对链接（含 HTML） | 0 处失效 | 0 处失效 |
| `maintenance/` 的相对链接（Markdown） | 203 处失效 | 191 处失效，剩下的都在旧版本存档和早期报告里，指向已删的文件 |
| docvision 单元测试 | 284 项，1 个错误 | 相同（同一个本机环境用例） |
| imagecraft 单元测试 | 109 项，1 个错误 | 相同（同一个用例） |
| course-production 两个检查脚本 | 通过 | 通过 |
| pagecheck | 61 项通过 | 61 项通过 |
| dev-kit 自检 | 运行即报错 | 97 项通过 |
| write-with-judgment 检查脚本 | 失败（技能已并入 de-ai-flavor，包不存在） | 相同 |
| 移动过的 `.py` 编译、`.sh` 语法 | — | 全部通过 |
| 触发测试和验收脚本找到仓库与 `run_stage6` | — | 找得到 |
| video-craft `kit/doctor.mjs` | — | 依赖、浏览器、GPU、Python 环境正常；Blender 要设 `VC_BLENDER` 才找得到，这是原来就有的行为 |

## 七、没做的、以后再做的

- `VideoCraftLab/tools/blender/` 里还留着 Blender 的安装压缩包（406 MB），和解压后的目录重复；不在确认过的方案里，没删。
- 审查列出的以后再做：spectacle-3d.md 的预设菜单改成推导式；docvision 的 `references/evaluation.md` 移到 maintenance；skill-search 跑一次真实检索；capability-kit 配好 key 后实跑；craft 验收加次数并换新题复验；LICENSE 与插件清单；提交历史里的个人信息是否处理。
