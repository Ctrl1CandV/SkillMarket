# 触发测试（2026-12-05）

要回答的问题：不点名任何技能时，模型能不能只凭每个技能的名字和描述，在对的时候打开对的技能，包括大项目里中途遇到网页、视频、配图这些部件的时候。

## 怎么测的

- **技能。** 仓库当前的 27 个技能全部放进去（根目录 9 个，三个插件各 6 个），模型看到的是每个技能的名字和描述。
- **请求。** 57 个，写成用户平时会说的话，见 [cases.json](cases.json)。01–33 比较直白；41–64 故意说得绕，不出现技能名，尽量不用描述里的原词。每个请求预先写好该开哪些、不该开哪些。里面有 5 个小请求作反例（改错别字、写一个小函数、解释一段代码、改个变量名、翻译一句话），预期是不开任何工程类技能。
- **只读。** 模型只拿到读文件的工具（pi 用 `--tools read,ls,find,grep`，agy 用 `--mode plan`），什么都生成不了、改不了。记录的是它打开了哪些 `SKILL.md`。两个模型都在开头几十秒内决定开哪些技能，所以这样测得到的是起步时的触发。
- **模型。** `gpt-6.2-astra`（pi，xHigh）跑全部 57 个；Gemini 4 Neon High（agy）额度紧，跑了其中 28 个。Neon 那边除了这 27 个，还有本机全局装着的几十个别的技能一起竞争。
- **完整实跑。** 只读测不到中途和收尾，所以另有三次带全部工具的整项目实跑，见下面第三节。

复现：`python run_trigger.py run --arm astra --out <目录>`，`python run_trigger.py report --arm astra --out <目录>`；整项目实跑用 `python natural.py <目录>`。运行产物在仓库外的 `VideoCraftLab/evals/2026-12-05-linking/`。

## 结果

| 模型 | 请求数 | 与预期一致 |
|---|---|---|
| gpt-6.2-astra | 57 | 56 |
| Gemini 4 Neon High | 28 | 28 |

唯一的出入：对“帮我把现在的改动提交了，推到远端”，Astra 除了 `git-governance` 还打开了 `dev-acceptance`（它的描述里有“提交之前使用”）。Neon 没有开。只出现一次，打开后由技能自己判断该不该验收，没有改描述。

几类请求的情况：

- **大项目起步。** 五页的读者网站、命令行工具、网站加视频的发布、给后端配三个页面的后台、课程大作业、给现有仓库加功能：两个模型都先开 `dev-kickoff`；涉及页面的同时开 `product-design` 和 `frontend-craft`，涉及视频的开 `video-craft`。
- **单独的部件。** 改一个落地页只开 `frontend-craft`，没有开 `product-design` 和 `dev-kickoff`；讲解视频、展会循环片、歌词 MV 开 `video-craft`；要一段实拍感的镜头素材开 `clipgen`；配背景音乐、转字幕、整理录音、配解说开 `soundgen`；文章封面和插图开 `imagecraft`；读扫描件的表格、讲架构图开 `docvision`；没有显卡开 `gpu-borrow` 或 `capability-route`。
- **相邻技能没有串。** “润色这篇稿子”“这段话发给导师合不合适”开 `de-ai-flavor`；“回答简短点”开 `readable-reply`。“审一下这个 diff”开 `code-reviewer`，“做完了收个尾”开 `dev-acceptance`。“写周报”开 `weekly-brief`，“做开题答辩的幻灯片”开 `presentation-craft`，“明天组会汇报”两个都开。
- **反例。** 5 个小请求里，两个模型都没有开工程类技能（Neon 跑了其中 3 个）；解释代码那一个两边都开了 `readable-reply`，符合它的定位。要一张“准确、以后还要改”的架构图时，Astra 开了 `imagecraft`（它的描述写明这类图改用原生绘制），Neon 没有开任何技能。
- **顺带看到的。** Astra 在只读测试里做讲解视频时自己去开了 `soundgen`；57 个请求里它有 18 个开了 `readable-reply`，都是最后要给出一段解释或建议的请求。

逐条结果见运行目录里各自的 `report.md`。

## 三次整项目实跑

| 实跑 | 委托里点了什么 | 模型自己打开的技能 | 中途和收尾 |
|---|---|---|---|
| 五页读者网站，Astra | 点了 `dev-kickoff`、`dev-acceptance`，没点设计技能；只装 8 个技能 | `dev-kickoff`、`product-design`、`frontend-craft`、`dev-acceptance`、`tdd`、`code-reviewer` | 写了确认单、设计简报、`concept.md`；核心对象、两版首屏对比、看图批评都走了；收尾派了没参与开发的审查者，两轮 |
| 五页读者网站，Neon | 同上 | `dev-kickoff`、`product-design`、`frontend-craft`、`dev-acceptance`、`tdd`、`codebase-design` | 同上；审查者是干净上下文的子代理，两轮 |
| 开源工具发布：三页网站加 30 秒视频，Astra | 什么技能都没点；装全部 27 个 | `product-design`、`frontend-craft`、`video-craft`、`soundgen`、`dev-kickoff`、`dev-acceptance`、`de-ai-flavor`、`git-governance` | 写了确认单、设计简报、`concept.md`、片子的 `brief.md`；网页和片子各做两版对比；收尾自测并留证据，独立复核请求写好但没有派出，并如实写明 |

两次读者网站的实跑里，开发者自测全部通过之后，独立审查者仍然查出了问题：Astra 那次是一处阻塞项（约走最后一册后，检索页把“待取书”标成了“已借出”），Neon 那次是三个 bug 加一处边界情况。修完并复核后才提交。

## 结论和局限

- 在这两个模型上，现有描述够用：该开的都开了，相邻的没有串，小请求没有被工程流程缠上。所以这一轮没有为了触发去改任何描述。
- 局限：两个都是强模型；请求是我写的，虽然尽量避开了描述里的原词；只读方式只看到起步时的触发；Claude Code 和 Codex 上没有测，因为它们读的是本机装着的旧版副本（见本轮记录）。
