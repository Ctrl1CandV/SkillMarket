# 模型参考（仅供参考）

**查阅日期 2026-12-20。仅供参考。** 模型更新很快，怎么分配以本机能用的模型列表、额度、使用者的偏好和项目里实际试下来的效果为准。写进推荐表时附一句理由，不要把这里的说法当事实转述给使用者。

## 默认推荐

| 角色 | 默认 | 可以怎么调 |
|---|---|---|
| coordinator | Claude Opus，`high` | 活很简单、额度紧时先降思考强度，再考虑换小一档 |
| developer | 要探索、要看图、改动大的用 Claude Opus；目标写得很清楚的可以用 Sonnet 或 Gemini | 有第二条工作线时，用另一家模型分担额度 |
| reviewer | Codex 里当前最强的 GPT，`high` | Codex 额度不够就走备用通道。审查者和开发者不要用同一家模型 |
| assistant（顾问） | 和 coordinator、developer 不同家的模型，常用 Gemini | 要看图时，先确认它能看图 |
| verifier 等打杂角色 | pi | **模型由使用者按价格等因素选**，不替他定，搭队那一轮问 |

这些是起点。每个项目按自己的任务、额度和模型列表调整，改了什么、为什么，写进槽位表。

## 各家大致长处

| 模型家族 | Runner 里常见的运行时 | 大致长处 | 注意 |
|---|---|---|---|
| Claude | claude-code | 长任务里的智能体式编码，指令遵循稳，统筹和写作都在线 | 大档额度消耗快，多个槽位共用一份订阅 |
| Gemini | antigravity | 长上下文、看图和多模态、资料整理、出图 | 当开发者的实际质量还没有实测结论 |
| ChatGPT（GPT） | codex | 推理严谨，代码审查和找边界问题较细 | 本机曾遇到周额度先见底，审查要留备用通道 |
| DeepSeek | pi | 便宜、快，中文好，日常编码和验证够用 | 当备用审查时能按条目核对，但数数出过错；复杂设计不宜交给小档 |
| GLM | pi（经对应 provider） | 中文理解与写作好，成本低 | 不同通道的上下文和输出上限差别大，先看 `pi --list-models` |

## 选档位

- **想省，先调低思考强度，再考虑换小模型。** 官方编码测试里，Opus 5.5 的低档和 Sonnet 5.5 的 `high` 解题率和单题花费都很接近。
- Opus 5.5 从 `high` 升到 `xhigh`，提升很小，花费高得多，一般不值得。
- Sonnet 5.5 默认用 `high`。官方建议写得清楚的编码任务可以从 `medium` 试起，但官方的长任务编码测试里 `medium` 明显低于 `high`，也更容易中途停下来请示。
- 这些来自接口价格和公开测试，不是订阅额度。拿不准时，用同一张任务卡各试一次，结果写进项目的决定记录，不要据此改这张表。

来源：Anthropic 的[成本与能力](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)、[Sonnet 5.5 提示指南](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5)。其余各行是本机使用中的印象。
