# 任务 01：grad-companion 插件缺陷修复

先读 `maintenance/optimization/phase2-tasks/00-common.md`。

- 可改范围：`plugins/grad-companion-plugin/`、`maintenance/grad-companion-plugin/`
- 临时目录：`C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/grad`
- 报告：`maintenance/grad-companion-plugin/reports/fix-2026-12-03.md`
- 目标版本：插件 0.6.0

背景：这轮只修缺陷，不加功能，不重写技能正文。`thesis-cn` 和 `career-bridge` 两个技能已经从 `skills/` 删除（已 `git rm`），插件现在有 6 个技能。

下面的行号来自审计，可能有一两行偏差，以实际代码为准。每一项先写一个能复现问题的最小用例，看到它失败，再改，再看它通过。

## A. 脚本缺陷

1. `skills/run-provenance/scripts/table_gen.py` 约 223–224 行：caption 的第二段字符串不是 f-string，里面的 `}}` 原样输出，生成的 `\caption{...}}` 多一个右花括号，LaTeX 编不过。修正花括号。caption 和约 212 行的行标签里有中文和全角括号，英文会议模板下会编译失败：把脚本生成进 LaTeX 的固定文字改成英文 ASCII（例如 `mean $\pm$ std, sample std; n=1 is marked, not given a fabricated error bar; different comparison settings are kept on separate rows`）。来自用户数据的文字仍走已有的转义函数。
   - 验收：对合成数据生成的表，花括号配对；固定文字无非 ASCII 字符。
2. `skills/run-provenance/scripts/judge_agreement.py` 约 158–162 行：`_compatible` 把 bool 排除了，两位评审都给布尔评分（pass/fail）时 `n_paired` 为 0。让布尔对布尔可以配对。约 80 行：标签混用字符串和数值时 `sorted` 抛出未捕获的 `TypeError`；改成按脚本统一的 `ok:false` 加错误码返回。
   - 验收：全布尔评分得到正确的 `n_paired` 和一致率；混合类型返回 `ok:false`，进程不崩。
3. `skills/grad-radar/scripts/arxiv_html.py` 约 159–162、273–275 行：列表项的项目符号（`span.ltx_tag`）里含 `<math>` 时，这个列表项的正文被整段丢掉。修正抑制状态的进出，让正文保留。
   - 验收：构造一段含这种列表项的 HTML，正文出现在输出里；普通列表项和原有行为不变。
4. `skills/run-provenance/scripts/repro_pack.py` 约 217–218、232–234 行：`skills/run-provenance/SKILL.md` 约 166–167 行给的命令同时带 `--out` 和 `--json`，实际报 `BAD_ARGS`。让脚本支持同时使用（写出包，同时在 stdout 打印 JSON 摘要），文档命令保持可用。
   - 验收：照 SKILL.md 的命令原样执行成功。
5. `skills/run-provenance/scripts/claim_check.py` 约 261–262 行：claim 绑定的 run 里只要有一个指标为空（例如状态为 failed 的 run），整条 claim 变成 `pending`。SKILL.md 写的是“failed 默认排除”。让实现和这句话一致：状态为 failed 的 run 不参与核对；状态正常但缺指标的 run 仍按原逻辑处理。输出里说明排除了哪些 run。
   - 验收：一条 claim 绑定 3 个正常 run 加 1 个 failed 且无指标的 run，结果按 3 个正常 run 判定。
6. `skills/grad-radar/scripts/radar_config.py` 约 68–96、196 行：`.grad/config.json` 里只有别的字段（没有 radar 自己的字段）时，`init` 报 CONFLICT，`validate` 报 INVALID_CONFIG。改成：缺 radar 字段按默认值处理并通过校验；`init` 在这种情况下补齐 radar 字段且保留其他字段。
   - 验收：只含一个无关字段的配置，`validate` 通过，`init` 后无关字段还在。
7. `skills/grad-radar/scripts/reading_record.py` 约 434 行：报错提示指向已删除的 `/grad:radar` 命令。改成指向技能名 `grad-radar`。全插件再搜一遍 `/grad:` 形式的旧命令并一并处理。
8. 路径护栏：`run_register.py` 约 111 行严格校验路径在 `.grad` 之内并支持 `--repo`；`run_update.py` 约 78 行、`claim_register.py` 约 85 行、`idea_ledger.py` 约 86 行只检查路径字符串里含 `.grad`。把后三个改成与 `run_register.py` 相同的校验方式。如果加 `--repo` 会改变现有命令行为，就只统一校验，不加参数，并在报告里说明。

## B. 文档与引用

9. 引用了仓库里没有的技能：`academic-writing`（`skills/submission-gate/SKILL.md` 约 17 行）、`paper-reader`（`skills/grad-radar/SKILL.md` 约 25 行）、`mineru`（`skills/grad-radar/SKILL.md` 约 130 行）。改成不依赖具体名字的说法，例如“宿主有可用的论文写作技能时可以配合使用，没有也不影响本流程”；PDF 解析处写“宿主可用的 PDF/OCR 能力”。
10. 全插件搜索 `thesis-cn`、`career-bridge`、`thesis_rules`：指向已删技能的说明删掉或改成中性说法（“其他技能写入的字段原样保留”这类兼容说明可以留，但不要点名已删技能）。
11. `skills/submission-gate/references/venues.md` 的核对日期和届次偏旧。这轮不联网更新，只在文件开头加一句说明：表内信息核对于文件所写日期，使用前以会议官网为准。

## C. 打包

12. 新建 `plugins/grad-companion-plugin/README.md`，控制在 60 行内：一句话定位；6 个技能各一行（名称、做什么、何时用）；`.grad/` 目录结构图（runs、claims、ideas、config、radar、briefs 等，以脚本实际读写为准，逐个核对）；技能之间的数据关系（谁写谁读）；运行依赖（`uv` 与 Python 3.12 及以上；没有 `uv` 时可以直接用 Python 3.12 运行脚本）；版本 0.6.0。
13. 许可：8 个技能的 frontmatter 原来都写 `license: MIT`，但仓库里没有许可正文。`maintenance/grad-companion-plugin/TODO.md` 提到 LICENSE 曾因结构简化移出仓库。用 `git log --all --diff-filter=D --name-only` 等命令在历史里找被删除的 LICENSE 或 NOTICE 文件；找到就按原文恢复到 `plugins/grad-companion-plugin/LICENSE`。找不到就不要自己写版权人，在报告里说明。
14. 版本号：现在只有 `experiment-design`（0.1.1）和 `grad-radar`（0.5.0）有 `metadata.version`。给另外 4 个技能补上 `metadata.version: "0.1.0"`；本次改过脚本的技能把补丁号加一（`grad-radar` 改为 0.5.1；`run-provenance` 为 0.1.1）。

## D. 回归

15. 看 `maintenance/grad-companion-plugin/evals/` 里已有的回归测试是怎么组织的，把 A 部分每一项的用例加进去（沿用同样的框架和命名）。用 `D:/ProgramData/anaconda3/python.exe` 跑通全部新旧用例，把命令和通过数写进报告。旧用例如果因为删除两个技能而失败，删掉对应用例并说明。
16. 更新 `maintenance/grad-companion-plugin/TODO.md`：勾掉本次完成的项，写上仍未做的（venues 更新、真实论文长文验证等）。

## 不做的事

- 不清理脚本注释里的内部设计编号。
- 不改各技能 SKILL.md 的结构和篇幅，只做上面列出的句子级修改。
- 不联网。
