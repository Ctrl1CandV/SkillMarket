# grad-companion 0.6.0

辅助研究生查阅论文、设计实验、记录结果并准备投稿和组会。

## 技能

- `experiment-design`（0.1.1）：规划对照、指标和预算，在开跑或调整实验前用。
- `grad-radar`（0.5.1）：发现论文、整理导读和管理阅读记录，在选文或读论文时用。
- `idea-ledger`（0.1.1）：登记想法和取舍理由，在选题、调整方向或检查停滞时用。
- `run-provenance`（0.1.1）：登记实验、核对论文论断和生成表格，在补录结果或验证稿件数字时用。
- `submission-gate`（0.1.0）：查截稿日期、核对投稿规则和排序审稿意见，在选会、投稿前或准备 rebuttal 时用。
- `weekly-brief`（0.1.0）：整理一周进展并核对上期承诺，在写周报或准备组会时用。

## 项目记录

```text
.grad/
├── runs/<run-id>/                 # 实验结果与来源
│   ├── meta.json
│   ├── metrics.json
│   └── config_snapshot[.<扩展名>]  # 有提供配置时写入
├── claims.jsonl                   # 论文论断与 run、指标的绑定
├── claims_checks.jsonl            # 可选的核对日志
├── ideas.jsonl                    # 想法及状态变化
├── config.json                    # 共享配置，grad-radar 管理自己的字段
├── radar/
│   ├── YYYY-MM-DD.md              # 按需保存的文献简报
│   ├── papers/<paper_id>.json     # 论文与阅读状态主记录
│   └── digest/                    # 笔记；history/<paper_id>/ 存修订快照
├── briefs/YYYY-MM-DD.md            # 周报
├── plans/<短名>.md                # 可选的实验方案路径
└── cache/
    ├── arxiv/                     # HTML 与 .meta.json
    └── ccfddl/allconf.yml          # 截稿日期数据缓存
```

- `run-provenance` 写入 runs 和 claims，再用它们核对论断或生成复现材料。`submission-gate` 可引用这些实验表，`idea-ledger` 会读 runs 和 claims 计算停滞信号。
- `grad-radar` 写入文献简报、论文记录和笔记。`weekly-brief` 在汇总时读取这些资料，区分 AI 整理和用户已读。
- `weekly-brief` 保存周报。下次对账脚本读取上一期周报、Git 历史、runs 和 claims。

## 运行

脚本示例使用 `uv` 和 Python 3.12 或以上版本。没有 `uv` 时，可直接用 Python 3.12 或以上版本运行脚本，保留原参数。联网取 arXiv 或截稿日期的脚本还需要 `httpx`；使用 `uv` 时由脚本依赖声明提供。采集提交记录时需要 Git。
