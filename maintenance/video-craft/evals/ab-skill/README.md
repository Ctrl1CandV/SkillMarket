# 带 skill 对不带 skill 的对照评测（2026-11-28 起）

第六轮复盘后定下的尺子：第 4 层有没有用，要看模型在常见视频任务上，带 skill 是否远好于不带。这个评测也决定下一步补什么。

## 题目（覆盖四类常见任务）

| 题 | 类型 | 要求摘要 |
|---|---|---|
| `ice` | 科普 | 40–60 秒，给初中生讲“为什么冰会浮在水上”，中文旁白 |
| `sum` | 数学讲题 | 45–75 秒，给高一学生用图形证明 1+2+…+n = n(n+1)/2，中文旁白 |
| `tomo` | 产品宣传 | 25–35 秒，番茄钟 App「Tomo」三个卖点，有配乐或音效 |
| `mv` | MV | 给《She Dreams in Blue》副歌 30 秒（CC BY 4.0）做 MV，带原曲音轨 |
| `podcast` | 片头 | 8–12 秒，城市历史播客《旧城新声》片头，有声音 |

题面全文见 `run_ab.py` 的 `TASKS`。每题都要求交付 `output/final.mp4`（1920×1080）和可编辑工程，并说明实际检查过什么。

## 两组

- 模型：pi + `deepseek/deepseek-flash`（2026-12-01 起侧参考模型改为 `qwen-token-plan-individual-cn/qwen3.8-flash`，DeepSeek 花销太大）。用 `gpt-6.1-sol` 前先问用户。
- **noskill**：`--no-skills`，不加载任何技能。
- **skill**：另加 `--skill <快照>`，快照是 `git archive HEAD video-craft`，提交号记在 `run.json`。
- 两组的 `REQUEST.md`、`ENV.md` 逐字相同，都不点名技能或工具。环境说明只写本机有什么（Node、Python 包、FFmpeg、playwright-core、显卡），不写怎么做。
- 运行目录在仓库外：`VideoCraftLab/evals/ab-skill-1128/runs/<题>-<组>/`。每组上限 90 分钟；没交付就在原会话续跑一次，上限 30 分钟。
- 显卡串行：一次只跑一路。

## 审查

```text
python run_ab.py <题> <noskill|skill> <输出目录>
python audit_ab.py <评测根目录>
```

`audit_ab.py` 统计这些指标：
- 用时、工具调用次数、读图数、token 与花费；
- 技能组读了哪些技能文件，是否读了 `inspiration.md` 和哪些样例；
- 成片的分辨率、时长、音轨和响度。

它还会抽四帧，把每题两组用固定种子随机标成 X/Y，生成盲评包 `blind/`：两支视频，外加一张 X 左 Y 右的四行对照图。密钥 `SEALED_KEY.json` 先不看。

评判分两步：
1. 用户看片盲选，记下原话；
2. 我对照真实的优秀作品逐条写缺口（见 `memory: judge-against-real-reference`），再拆盲。

## 记录

- 2026-11-28 试跑：`podcast` 两组，快照 3cf6dd9（1.3.0，参考层重组之前），用来验证流程。
- 2026-11-28 正式批：五题两组，技能组钉在 cf26d11（1.3.2）。根目录 `VideoCraftLab/evals/ab-skill-1128/`。
  - 交付：技能组 5/5；无技能组 4/5。无技能组 MV 两次都没交付：分别读了 40 张、33 张 1080p PNG（base64 约 73、78 MB），DeepSeek 先断连再报 550，续跑也失败。两次的运行目录在 `runs_failed/mv-noskill-try1/` 和 `runs/mv-noskill/`。为了能比质量，按它留下的工程和它自己的 `tools/render.mjs` 代为渲染了一版（`salvage/mv-noskill/`），不算它交付。
  - 技能组 5 路里 4 路读了 `inspiration.md`（冰那题没读），求和与 MV 的 brief 写了借来的镜头决定。
  - 审计修正：模型多用 `sed`/`grep` 从快照目录读技能文件，原审计只认 read 工具，漏算；已改为同时匹配 bash 命令里的技能路径。
  - 盲评失效：拆封前我在汇报里描述了技能组的画面，前四题不再是盲评，改记为非盲偏好。以后汇报评测时，在用户评完之前只报交付和过程数据，不描述画面。
  - 讲题两路的技能组只挂软字幕（mov_text），无技能组烧硬字幕；中文发布平台多半不显示软字幕，规则待用户定。
  - MV 源曲 true peak +0.5 dBTP 来自 `run_ab.py` 的裁剪重编码，不是模型的问题；已在裁剪时降 1.5 dB。
  - 用户评价（非盲，综合偏好）：冰、求和、片头选技能组；Tomo 选无技能组（手机样机体现真实使用）；MV 选技能组（对代为渲染的无技能组版本），用户说艺术类难评细项。原话和据此要补的四件事见 `studio/JOURNAL.md` 同日条目。
- 2026-11-29 1.4.0 复测：冰、求和、Tomo 只重跑技能组，钉在 0808e6d，根目录 `VideoCraftLab/evals/ab-skill-1128-v140/`（第一次因 DeepSeek 余额不足 402 中断，失败目录 `ab-skill-1128-v140-no-balance/`）。交付 3/3。烧字幕、求和改用“排”、Tomo 的手机里放真实界面，三处都生效。新发现“没进水里”的“没”（mò）不在门禁里，已在 1.4.1 补上。详见 `studio/JOURNAL.md` 同日条目。
- 2026-11-29 GPT 验证批：`openai-codex/gpt-6.1-sol`，1.4.2 跑冰、求和、Tomo，1.3.2（cf26d11）再跑一次冰，根目录 `VideoCraftLab/evals/ab-skill-1129-gpt/`。交付 4/4，每路 6.5–13 分钟。`audit_ab.py` 的盲评密钥改记运行名（如 `ice-skill-old`），同一题两个技能版本也分得开。详见 `studio/JOURNAL.md` 同日条目。
