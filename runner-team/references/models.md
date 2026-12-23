# 模型参考（仅供参考）

查阅日期 2026-12-23。模型更新很快，以本机能用的列表、使用者的额度和偏好、项目里的实际表现为准。写进槽位表时附一句理由。

## 起步推荐

| 角色 | 推荐 | 说明 |
|---|---|---|
| 统筹者 | Claude Opus，`high` | 要长时间记住方向，还要写得清楚 |
| 开发者 | Claude Opus、GPT、Gemini 的顶尖档，`high` | 两条线用两家，分担额度，也能互相看出盲点 |
| 调研者 | `deepseek-flash` 这类便宜、快、能读图的 | 量大。具体由使用者按价格选 |
| 审查者 | GPT 的顶尖档，`high` | 和主力开发者不同家：主力开发者用了 GPT，这里就换 Claude 或 Gemini 的顶尖档。额度紧先少叫 |
| 机动手 | 同调研者，`low` 到 `medium` | 每次叫的时候都能换 |
| 秘书 | 便宜的，或使用者额度宽裕的一家 | 只读、讲解，不用顶尖档 |

审查者和主力开发者用不同家的模型：同一家更容易放过自己的毛病。

## 各家大致长处

| 家族 | 常见运行时 | 长处 | 注意 |
|---|---|---|---|
| Claude | claude-code | 长任务、大工程、统筹和写作 | 多个槽位共用一份额度 |
| GPT | codex | 推理和代码审查严谨，会抓边界 | 周额度可能先见底 |
| Gemini | antigravity | 看图、长上下文、多模态 | 汇报偏长 |
| DeepSeek | pi | 便宜、快，查资料和跑腿够用 | 链接和数字要抽查 |
| GLM、Kimi、Grok | pi 接对应的服务 | 中文、代码、长上下文各有所长 | 不同通道的上下文、输出上限和能否读图差别很大 |

## 选的时候

- 槽位里写完整的模型 ID。pi 看 `pi --list-models`，带上服务商前缀，如 `deepseek/deepseek-flash`；Antigravity 看 `agy models`；Claude 和 Codex 看 Runner 建角色时的列表。
- 先看能不能读图：同一个模型在不同通道里不一样。`pi --list-models` 有 images 一列，但仍要拿一张图实测。
- 想省额度，先降思考强度，再换小模型。Claude Opus 5.6 官方建议从 `medium` 起试，提升值得多花的额度时再往上调。表里的 `high` 是已有团队一直在用的，没和 `medium` 对比过。不同模型的档位名相同，含义不一定相同。
- 拿不准，就用同一张目标卡让两个模型各做一次，看成果选。

来源：Anthropic 的[成本与能力](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)、[思考强度](https://platform.claude.com/docs/en/build-with-claude/effort)；其余来自本机使用印象。
