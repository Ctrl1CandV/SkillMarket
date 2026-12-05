# dev-kit-plugin 待办

- [x] 用户在 Codex（gpt-6.1-sol）里正式开发图论课程设计（2026-11-17）：开工、实现、独立审查都走通，用户认为效果可以。dev-kickoff 和 dev-acceptance 通过这一轮验收，见 [REPORT](evals/2026-11-17-shortest-path/REPORT.md)。
- [x] tdd、codebase-design、diagnose、code-reviewer 各做一个预先定好标准的小实验（2026-11-17，deepseek-flash，各一次），全部通过，见 [实验结果](evals/2026-11-17-method-skills/REPORT.md)。观察项：tdd 没给每个接缝写“能发现什么”；diagnose 的时好时坏和性能两条路线没测。
- [x] 2026-11-17 按用户决定在 Codex 里停用 superpowers 插件（`~/.codex/config.toml` 中该项 `enabled = false`）。
- [x] 用户 Python 的 site-packages 在 Codex 会话期间（22:38）新装的 edge-tts 及其依赖：用户确认是其他项目装的，与 dev-kit 无关。
- [x] pi + deepseek-flash 试用（2026-11-17，开工由优化者代答）：开工、实现、子代理审查都走通了；看到的 4 个问题已在 0.1.1 补上，见 [REPORT](evals/2026-11-17-shortest-path/REPORT.md)。0.1.1 还没重跑。
- [x] code-reviewer 的三个打分脚本：实验中运行过的那个没有任何真实发现，0.2.0 删除。
- [x] Codex 的提问工具：VS Code 里的 Codex 在默认模式下用的是 request_user_input_async，可以带选项，用户也能自己写回答（2026-11-17 实测）。
- [x] 2026-12-01 迭代至 0.3.0：定位明确为“人机协作的契约与验真层”；吸收 `agent-parliament-plugin` 的高风险不降级、轻量反例自查、失败熔断（2 次切 `diagnose` / 3 轮暂停交用户）与路线退回、证据层级与过期失效；结合现代上下文工程补齐不可信数据边界、阶段交接短单模板（`handoff-template.md`）、并行防卡死与插件 README 里的极简全局规则短版；将 `agent-parliament-plugin` 归档至 `maintenance/retired/agent-parliament-plugin/archive/plugin-final/`。
- [ ] 待实测：0.3.0 新增机制（高风险不降级、轻量反例自查、2 次失败熔断切 `diagnose`、阶段交接短单、不可信数据边界）在真实任务或对抗用例中的实际触发效果。
- [ ] 待核实：ZCode 的提问工具、子代理与用户技能目录位置（Antigravity 已确认原生具备 `ask_question` 和 `invoke_subagent`）。
- [ ] 留给负责安装的 Agent：
  - 把 0.3.0 同步装进各宿主（Codex、Claude Code、Antigravity、pi、ZCode），并在已安装环境卸载旧 `agent-parliament` 插件；
  - 用新版替换 `~/.agents/skills` 里的三份旧技能，design-an-interface 删除；
  - 将 [plugins/dev-kit-plugin/README.md](../../plugins/dev-kit-plugin/README.md) 中的极简全局规则短版按需合入各宿主的全局说明。
