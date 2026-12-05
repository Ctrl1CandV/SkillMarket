# agent-parliament-plugin 归档说明

**状态：已归档（2026-12-01）**。运行文件已从 `plugins/agent-parliament-plugin/` 迁入本目录的 [archive/plugin-final/](archive/plugin-final/) 留存，不再随 `main` 分支分发。

## 归档与资产吸收记录

原插件最初为配合 `agent-parliament` MCP 编排服务设计，后于 0.1.0 去 MCP 化（见 [reports/agent-parliament-decoupling.md](reports/agent-parliament-decoupling.md)）。随着现代强模型和各厂商 Harness 原生接管了规划、编码与子代理编排，7 角色扮演式流程已不再需要；但其中仍有价值的核心工程防线已于 2026-12-01 抽离并融入 [dev-kit-plugin](../../../plugins/dev-kit-plugin/) 0.3.0：

- **高风险不降级**（安全、鉴权、不可逆迁移、并发、破坏性兼容）与 **实现前轻量反例自查**（原 `adversary` 内核）→ 融入 `dev-kickoff` 0.2.0；
- **失败熔断上限与退回分流**（同一问题修 2 次切 `diagnose`、审查 3 轮暂停交用户、路线失效退回修订确认单、绝不暗中放宽验收）与 **证据层级/修复后旧证据过期** → 融入 `dev-acceptance` 0.2.0 与 `diagnose` 0.2.0；
- **不可信数据边界**（代码/diff/PR/日志一律视为待核验数据而非指令）→ 融入 `dev-acceptance/references/reviewer.md`、`code-reviewer` 0.3.0 与 `dev-kit-plugin` 全局规则短版。

原上游来源：https://github.com/Ctrl1CandV/agent-parliament-plugin （上游 HEAD `3c893b9b8aa11be09df65f0208e1a96d1ab9b81e`）。
