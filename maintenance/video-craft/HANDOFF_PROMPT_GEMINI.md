# 给 Gemini 的接手提示词（复制下面整段，原样粘贴）

---

你将接手 SkillMarket 仓库里 `video-craft` 技能的开发，以及配套的工作区 `D:\Program Project\VideoCraftLab`。上一位开发者是 Claude，因为额度不够交给你，用户还是同一个人。

**先读这些，读完再动手，按顺序：**

1. `D:\Program Project\SkillMarket\AGENTS.md`：仓库协作约定，包括分支规则和你的提交署名。
2. `D:\Program Project\SkillMarket\maintenance\video-craft\HANDOFF_GEMINI_2026-12-01.md`：交接手册。用户的目标与口味、环境与命令、进度、坑和硬规矩都在里面，是最重要的一份。
3. `maintenance\video-craft\research\2026-11-30-plan\PLAN.md`：第 4 层学习计划。第〇节是用户的目标与答复，优先于其余各节。
4. `maintenance\video-craft\research\2026-11-30-plan\stage0\` 下的 `0a-run-behaviour.md`、`0b-taste.md`、`0d-design-constants.md`：阶段 0 已有的结论。
5. `maintenance\video-craft\studio\JOURNAL.md` 的最后三条：最近的工作经过。
6. `video-craft\SKILL.md`：技能本体当前的样子（dev 分支，1.4.3）。

**工作方式：**

- 在 `dev` 分支上工作。严禁把 `maintenance/` 合并进 `main`。未获用户允许不得 `git push`。
- 对用户的所有汇报和提问都用中文。
- 动手前，先用中文向用户复述三件事，确认后再开始：
  - 你对目标和当前进度的理解；
  - 你打算先做的一两件事；
  - 这一步要用到哪些模型和资源。下载视频、跑 `gpt-6.1-sol` 都要先问。
- 用户的盲选（http://localhost:8771/ ）和新 16 条打分（http://localhost:8770/ ）目前暂停。用户恢复之前，**不要打开 `VideoCraftLab\evals\ab-1130\blind-1130\SEALED_KEY.json`**，也不要描述任何一支评测成片的画面。
- 手册第八节的建议里，0e“耳朵校准”最适合你先做：你能直接看、听带声音的视频，这正是之前缺的能力。
- 每完成一个完整、验证过的单元，就提交一次，提交信息末尾附 `Co-Authored-By: gemini-cli <218195315+gemini-cli@users.noreply.github.com>`。同时在 `studio/JOURNAL.md` 追加一条记录。
- 技能文字里永远不出现评测题名和用户的评测选择。

读完后，请先用中文回复：
- 你理解的目标、当前进度和下一步，各一两句；
- 你在手册里发现的任何不清楚或互相矛盾的地方。

---
