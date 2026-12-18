# runner-team（草稿 0.1.0，dev 分支）

## 来源

- 2026-12-18 Atelier3D 第 0 阶段首次 Runner 团队搭建（复盘见 `runner-team/references/lessons.md`）。
- 按使用者反馈修订：初始模型必须显式选定并记录；团队独立于搭建会话；搭好团队并分配完基础任务后停下汇报；大部分推进和开发先汇报、等使用者确定任务目标和停止条件后再实施。

## 文件

- [SKILL.md](../../runner-team/SKILL.md)
- [references/role-prompts.md](../../runner-team/references/role-prompts.md)
- [references/lessons.md](../../runner-team/references/lessons.md)

## 待 Claude 进一步开发

1. 按新流程真的跑一遍：全新 Agent 用技能搭队 → 只分配基础任务并停下 → 等使用者确认 → 确认目标与停止条件后实施；记录摩擦和漏项。
2. 把角色提示词和 mission 目标模板按实际 Runner 版本核对一遍（`--model` / `--effort` 可用值、`role update`、`crew set`、`mission add-role --runtime/--model`），必要时补命令行校验。
3. 给使用者的操作说明是否够外行；确认关口和停止条件的说法是否太长或重复，可压缩。
4. 评估要不要把“确认请求”和“停止条件”单独拆一份参考页，还是保持现在合并的版本。
5. 确认通过后，再由主开发把 `runner-team/` 和 README 条目并入 main 并同步到各宿主。

## 自审记录（2026-12-18）

对照使用者要求的流程逐条核对：

- 全新 Agent 先搭好/理解项目 → SKILL.md 开头和“第 0 步”写明，未懂项目先用项目自己的 kickoff 方法。
- 用技能搭建团队 → 第 1–3 步；模型显式选定并经使用者确认写在核心原则第一条和第 1 步。
- 分配完基础任务，不直接往下推进 → 第 4 步把 mission 第一阶段定死在“成员就绪 + 基础任务分配方案 + 停下等使用者确认”；coordinator 提示词、crew 共同约定、mission 目标模板都加了确认关口。
- 推进任务和开发先汇报等确定，确定目标和停止条件后再实施 → coordinator 提示词“推进节奏与确认关口”，共同约定第 4 条，任务目标/停止条件模板，确认请求模板，每项任务汇报后停下。
- 团队独立，不受搭建 Agent 管控 → 核心原则第 3 条、第 4 步脱钩、第 6 步接手只读不控制、共同约定第 10 条、复盘教训 3。
- 经验教训写进技能 → `references/lessons.md` 已含模型未选、速度过快、团队独立、配额、Bypass、add-role person-only、通知默认关闭、仅 dev 分支维护等；SKILL.md 开头列核心原则并引用复盘。
- 已知限制：新版流程还没在 Runner 里实跑过；`dev` 分支的草稿不会同步到各宿主，等 Claude 评审后再决定并入 main。
