# maintenance

技能和插件的维护资料：测试记录、修订说明、历史版本和待办。只在 dev 分支；main 只有技能、插件和根目录说明。

## 目录

```
maintenance/
  <技能名>/                 根目录 9 个技能，各一个文件夹
  <插件名>/                 4 个插件；插件里有单独维护记录的技能放在插件文件夹下
  optimization/             跨技能的轮次：阶段评估、任务书、验收、互相配合、整理
  retired/                  不再维护的技能和旧计划，只作历史
  tools/                    维护用的小工具
```

每个技能或插件文件夹里通常有 `reports/`（修订说明、审查）、`evals/`（测试记录和脚本）、`archive/`（旧版本）和 `TODO.md`。名字和 main 上的路径一一对应：`frontend-craft/` 对应 main 的 `frontend-craft/`，`capability-kit-plugin/docvision/` 对应 `plugins/capability-kit-plugin/skills/docvision/`。

## 技能与插件

| 技能或插件 | 版本 | 最近的记录 | 现状 |
|---|---|---|---|
| [frontend-craft](frontend-craft/) | 3.2.0 | [3.2.0 说明](frontend-craft/reports/frontend-craft-3.2.0-notes-2026-12-05.md) | 两轮用户盲评，第二轮带技能的一版四行全胜（见 12-05 验收） |
| [product-design](product-design/) | 0.7.2 | [0.7.2 说明](product-design/reports/0.7.2-notes-2026-12-05.md) | 和 frontend-craft 一起验收 |
| [video-craft](video-craft/) | 2.1.2 | [2.1.2 说明](video-craft/reports/2.1.2-notes.md)；长期记录 [JOURNAL](video-craft/studio/JOURNAL.md) | 新增 `stage3d.js` 的 `loadGLB(fitSize)` 衔接轻量 3D 资产 |
| [presentation-craft](presentation-craft/) | 0.4.2 | [12-03 小修](presentation-craft/reports/fix-2026-12-03.md) | 暂停维护 |
| [de-ai-flavor](de-ai-flavor/) | 4.0.0 | [合并说明](de-ai-flavor/reports/merge-2026-12-03.md) | 合并后只有模型评审的对照 |
| [readable-reply](readable-reply/) | 3.1.0 | [3.1.0 纯文本重构实测](readable-reply/evals/results-2026-12-31-v3.1.md)；[3.0.0 实测](readable-reply/evals/results-2026-12-31-v3.md) | 3.1.0 剥离本地持久化与冗余细则，回归纯文本零副作用双文件结构（279 字两段式全局短版 + 认知转折中期汇报 + 改动/依据二选一收口），已完成 `pi + superai/glm-5.3-flash` 5 场景 17 组实测并归档 3.0.0 |
| [git-governance](git-governance/) | 1.1.1 | [TODO](git-governance/TODO.md) | 没做过模型实测 |
| [runner-team](runner-team/) | 0.3.0 | [README](runner-team/README.md)、[0.3.0 确认单](runner-team/brief-2026-12-20.md) | 实验性：0.1.0 样例实跑到确认关口；0.2.0 加批次与决策窗口；0.3.0 加换班、派活门槛、复盘、顾问与 secretary。批次和换班待真实项目验证 |
| [skill-search](skill-search/) | 0.3.1 | [TODO](skill-search/TODO.md) | 实验性：没让模型完整跑过一次检索 |
| [windows-ops](windows-ops/) | 0.2.1 | [12-03 修复与回归](windows-ops/evals/fix-2026-12-03.md) | 实验性：没有模型端到端任务 |
| [dev-kit-plugin](dev-kit-plugin/) | 0.3.1 | [README](dev-kit-plugin/README.md)、[上游与本地改动](dev-kit-plugin/UPSTREAM.md) | 整项目实跑里独立审查查出过自测漏掉的缺陷（见互相配合一轮） |
| [capability-kit-plugin](capability-kit-plugin/) | 0.2.3 | [0.2.3 说明](capability-kit-plugin/reports/0.2.3-notes-2026-12-13.md)；子技能 [docvision](capability-kit-plugin/docvision/TODO.md)、[imagecraft](capability-kit-plugin/imagecraft/README.md) | 实验性：新增纯 Rust 轻量 3D 技能 `meshcraft 0.1.0`，已完成 7 轮实测与 26 项离线单测 |
| [grad-companion-plugin](grad-companion-plugin/) | 0.6.0 | [12-03 修复](grad-companion-plugin/reports/fix-2026-12-03.md)；子技能 [experiment-design](grad-companion-plugin/experiment-design/TODO.md) | 回归通过，文风没动 |
| [gemini-web-hub](gemini-web-hub/) | 0.1.3 | [0.1.3 真 Deep Research 与会话接力](gemini-web-hub/reports/0.1.3-release-2027-01-02.md)；[0.1.2 防重启断连](gemini-web-hub/reports/0.1.2-release-2027-01-02.md) | 正式版：修复 `guh_deep_research` 命中底层桥静默降级（真机 `Helium` 149.6s / 42 来源长报告验通），新增 `guh_conversations`（零标签页列/读历史会话与落盘）、`guh_consult(conversationId)` 指定会话续聊及 `guh chats` CLI |

## 跨技能的轮次

按时间：

1. [第一阶段评估](optimization/phase1-assessment-2026-12-03.md)（12-03）：每个技能的问题、小修清单和展示素材。
2. [第二阶段任务书](optimization/phase2-tasks/)（12-03）：按技能分派的修改任务。
3. [craft 技能验收](optimization/craft-acceptance-2026-12-05/README.md)（12-05）：frontend-craft、product-design、video-craft 的两轮用户盲评。
4. [互相配合与触发](optimization/linking-2026-12-05/README.md)（12-05）：技能之间的衔接、触发测试和整项目实跑。触发测试脚本在 [trigger/](optimization/linking-2026-12-05/trigger/)，改了描述就重跑它。
5. [审查与整理](optimization/tidy-2026-12-05/README.md)（12-05）：两阶段目的是否达到；仓库和仓库外目录的清理、本目录的重排。

[HANDOFF.md](optimization/HANDOFF.md) 是 11-27 的旧交接文档，内容已过时，只作历史。

## 仓库外的工作区

体积大的东西不入库，放在 `D:\Program Project\VideoCraftLab\`，它的 README 有完整说明：

- `deps/`：playwright-core 等 Node 依赖，环境变量 `VC_NODE_MODULES` 和测试用的 `FC_NODE_MODULES` 指向这里；`tools/` 里是 Blender；`assets/`、`music/` 是素材。
- `evals/`：当前版本的评测运行目录（交付物、源码、日志）。
- `research/`：视频和网页的学习库。
- `showcase/`：给第三阶段个人网站准备的展示素材，README 里注明每件的出处。

## 工具

- [tools/linkcheck.py](tools/linkcheck.py)：检查 Markdown（加 `--html` 也查 HTML）里的相对链接。改动文件位置后跑一次：`python maintenance/tools/linkcheck.py <目录>`。技能目录应当是 0 处失效；`maintenance/` 里旧版本存档和早期报告中还有指向已删除文件的历史链接，不再修。

## 约定

- 技能和插件目录只放运行需要的东西；报告、评测、旧版本放在这里对应的文件夹。
- 提交标题写成 `MM.DD 对象 版本：具体变化`，按技能分开提交；main 只带运行文件和根目录说明。
- 不收入凭据、私人笔记、运行缓存；本机路径写成 `%USERPROFILE%` 这类通用形式。
- 第三方素材保留来源与许可记录。
- 历史报告里的路径和版本号是当时的状态，以这里和 main 的现状为准。
