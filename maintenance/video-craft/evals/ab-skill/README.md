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

- 模型：pi + `deepseek/deepseek-flash`。用 `gpt-6.1-sol` 前先问用户。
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
