---
name: runner-team
description: 用 Runner 为一个项目搭建多模型 AI 团队：使用者给终点，统筹者找路和配资源，开发者对完整成果负全责，调研者负责大量采集和筛选信息，审查者在并入主线前把关并给红方看法，短活交给用完就销毁的机动手。项目没理清先用 dev-kickoff 问清；每个槽位钉死运行时、模型和思考强度；团队先汇报，使用者下令才开工；按目标推进，不写死做法。附整队换班和体检脚本。用于“用 Runner 组一个团队”“让 Claude、Codex、Gemini、pi 分工做这个项目”“搭 crew 开 mission”“先搭好团队，不要启动”“整队换班”“升级已有的 Runner 团队”等请求；只接手已有团队时只读盘点并汇报。日常收发消息、跟进单个 mission 用 runner 技能。
metadata:
  version: "0.5.0"
---

# 用 Runner 搭一个团队

你把团队搭好，交给使用者，然后退出。之后他直接指挥统筹者，你不监控、不发指令、不改团队的文件。

现在的模型都很强，搭队是为了让他们发挥出来，不是把他们管住。写任何一条规则、提示词或目标之前，先问：它给了方向和底线，还是在替人定做法？后一种不写。

命令以本机 `runner help agents` 和 `--help` 为准，本技能按 Runner 0.22.1 核对。动手前先读 [Runner 的坑](references/pitfalls.md)。

## 不能少的几条

1. **开发者是主体，统筹者是二把手。** 开发者拿到目标、标杆和底线，做法自己定；统筹者找路、配资源，不逐轮把关。对所有模型都放手，只是一次给多大的目标不同。
2. **模型钉死。** 每个槽位都写明运行时、模型和思考强度，不继承默认值。
3. **先汇报，后开工。** 团队刚成立或刚重组，先向使用者汇报，等他下正式开工命令。
4. **红线当场问。** 花钱、下载安装、推送、改写历史、删除使用者的数据，以及项目自己定的。会话不会弹窗拦人，所以能做成工具检查的就做成工具；不用问的事也一条条写明，让人放心去做。
5. **审美、红线、换阶段、改终点由使用者定**，谁都不代他说。其余的团队自己定。
6. **以仓库文件为准，写得越少越好。** 团队约定、提示词和目标卡都只留必要的。

## 第 0 步：看清现状

先只读盘点，已经有这个项目的 crew 或任务，转到文末“已有团队”：

```sh
runner status --json
runner project list --json
runner role list --json
runner crew list --json
runner mission list --json
```

要用的 `rt-` 角色已经有同名的，用 `runner role show <角色> --json` 和[角色库](references/roles.md)比较。不一样的记下来，第 1 步一起问能不能更新：角色跨项目共用，改了会影响别的项目以后的新会话。

再看项目清不清楚。没有使用者确认过的确认单，或者说不清终点和怎么算好，先用 `dev-kickoff` 问清，搭队的问题并进它的最后一轮。已经有了，就读它和 `AGENTS.md`、`README.md`、状态文件，只补问团队的事和还差的那几处。

## 第 1 步：一轮问完

每项附上推荐，让使用者回“全部按推荐”就能过：

1. **槽位表**：短名、角色、运行时 / 模型 / 强度、负责什么、为什么要他。
   - 常见的队形是一位统筹者、一到两位开发者、一位调研者、一位审查者，角色见[角色库](references/roles.md)，模型见[模型参考](references/models.md)。
   - 开发者有几位，看有几条互不重叠、能同时推进的线。
   - 调研者和审查者闲着几乎不花额度，默认都配上。很小的项目可以减，减掉的写明活归谁；碰到安全、资金、隐私和数据迁移的，审查者不能减。
2. **开发者要什么才能看见、试到自己的成品**：开窗口、浏览器、模拟器、测试数据、端口、显卡。看不见自己做的东西，放手就无从谈起。
3. **不用再问的事**和**红线**，写明范围；提交、并入和推送的规则，项目没有就按 `git-governance` 推荐；还不是 Git 仓库的，推荐先建一个本地的。
4. **哪些文件不能给模型读。** 成员都是联网的模型，读到就等于传出去。有真实账目、病历、客户资料这类，先准备脱敏样例。
5. **调研者、机动手和秘书用哪个便宜模型**，列几个可选的，由使用者按价格定。要看图就先拿一张图实测。
6. 各家还剩多少额度（命令行看不到，请他看侧栏）；现在启动，还是搭好先不启动。

晚点定也不影响的事，记进 `runner/pending.md`。

## 第 2 步：写项目侧的文件

照[模板](references/templates.md)写，放在项目的 `runner/` 下。已有的文件只更新，不覆盖无关内容。

- `crew-conventions.md` 团队约定，会注入每个成员的会话。
- `missions/<阶段>.md` 第一个任务的目标，只要求汇报，不开工。
- `roles/<角色>.md` 从角色库复制的提示词，含 `rt-quick.md`。
- `pending.md` 待决清单，`README.md` 槽位表和重建命令。
- `tasks/` 留给统筹者放目标卡，你不代写。
- 确认单里补上「团队与协作」一节。项目没有状态文件和批准记录，就各建一个小的：`docs/STATUS.md`、`docs/approvals.md`。

## 第 3 步：建角色和 crew

同名角色内容一样就直接用；不一样、使用者又没同意更新的，用项目前缀另建，不要拿旧提示词配新约定。

```sh
runner role create rt-developer --name "开发者" --runtime claude-code --prompt-file runner/roles/rt-developer.md
runner crew create <crew> --conventions-file runner/crew-conventions.md
runner crew add <crew> rt-developer --as <短名> --runtime claude-code --model <模型> --effort <强度>
```

建完用 `runner crew show <crew> --json` 核对：短名正确，`runtime_override`、`model_override`、`effort_override` 都不是空的。机动手和秘书也建好角色，但不加进 crew。

再照[运转说明](references/running.md)第五节，用选定的模型试叫一次机动手，确认叫得动，也说得出红线。

## 第 4 步：启动，到汇报为止

使用者说先不启动，就照[运转说明](references/running.md)第十二节收尾，不开任务。

```sh
runner mission start --crew <crew> --title "<阶段名>" --goal-file runner/missions/<阶段>.md --project <项目> --json
```

- 项目没在 Runner 注册，用 `--cwd <路径>` 代替 `--project`。
- `runner mission show <id> --json` 核对成员都在、没有崩溃。
- 等统筹者发出汇报：在 Runner 聊天外用 `runner mission wait <id> --timeout 10m`，返回码 10 就是在等使用者，其他的先看 `mission show` 弄清情况再告诉他；在 Runner 聊天里，等以 `[runner]` 开头的状态提示。不轮询，不替使用者回答。
- `runner mission unlink <id>`，确认 `linked_chat` 是空的，你的工作就结束了。

## 第 5 步：告诉使用者怎么用

用外行话说，几句就够。没启动的，把这几句写进 `runner/START.md`，启动那天再说：

- 在 Runner 里打开这个任务，直接跟 `@coordinator` 说话。现在停在汇报，说“正式开工”才会动。
- 之后只有四种情况会找你：有完整的东西请你看，要碰红线，要换阶段，终点要变。小事攒在 `runner/pending.md`。
- 你给的意见越具体越好，他们会照原话记下来。
- 想要一个只回答你的助手，用 `runner/README.md` 里加秘书的那一行。
- 换整队的时候，会给你一条命令去跑。

## 已有团队

- **只是接手看看**：只读 `runner mission show`、`runner mission feed` 和状态文件，汇报走到哪、谁在做什么、有什么在等使用者。不重建、不重启、不发消息、不改文件。
- **搭好了没启动**：使用者说可以，再照项目的 `runner/START.md` 启动。
- **要升级或整队换班**：照[运转说明](references/running.md)第九、十三节。先列差异请他定。

## 和别的技能配合

装了就用，没装就照确认单直接做。提示词里不复述它们的内容。

- 问清需求 `dev-kickoff`；验收和审查 `dev-acceptance`、`code-reviewer`；反复修不好 `diagnose`；提交和推送 `git-governance`；给使用者的话 `readable-reply`；找现成的技能 `skill-search`；找读论文 `grad-radar`。
- 页面、图片、幻灯片、视频、三维等成品，用对应的制作技能。各运行时装了哪些技能不一样，搭队时核对一下，值得用的写进目标卡的“手上有的”。

## 交付前看一遍

- 约定、提示词和目标里，没有替人定步骤、轮数、固定汇报间隔的话；红线和不用问的事都写明了范围。
- 每个槽位的运行时、模型、强度都钉死了，写进了 `runner/README.md`。
- 约定不超过 3.5 KB。`team_stats.py --startup-files` 量过开工必读的合计。
- 停在汇报，已经 `unlink`；或者按要求没有启动。
- 没有替使用者确认任何事，没动别的项目的角色、crew 和任务，文件里没有密钥和个人信息；项目要公开的话，留意绝对路径里的用户名。
