# 第三阶段前的整理方案（2026-12-05）

> 状态：用户已确认全部内容（包括删除 ab-1130 和第七节的四处小修），已照做，结果见 [README.md](README.md)。

范围：SkillMarket 仓库工作区，以及开发中用到的仓库外目录 `VideoCraftLab`、`FrontendCraftLab` 和 Claude 的临时目录。原则：缓存、可重建的副本、已被新版本取代的评测产物删除；当前版本的交付物、源码、过程日志、学习库和展示素材保留；目录结构按 main 的技能与插件一一对应。

大小均为盘点时的约数。

## 一、仓库外：VideoCraftLab（现 23 GB）

### 删除（约 17.4 GB，另 ab-1130 3.3 GB 单独确认）

| 内容 | 大小 | 理由 |
|---|---|---|
| `evals/ab-skill-1128`、`ab-skill-1128-v140`、`ab-skill-1128-v140-no-balance`、`ab-skill-1129-gpt`、`ab-skill-1129-gpt-nokey`、`ab-skill`（空） | 9.2 GB | video-craft 1.x 的 A/B 运行目录，结论已写进 `maintenance/video-craft`，技能已到 2.1.1 |
| `evals/2026-12-03-blind` | 2.3 GB | 12-03 盲评（旧版技能），已被 12-05 验收两轮取代 |
| `evals/stage6-wild` | 0.07 GB | 1.5.0 的里程碑基线，已过时；跑批脚本 `run_stage6.py` 在仓库里，仍可复用 |
| `evals/stage5-carrier` | 0.28 GB | 1.4.3 载体实验。第一阶段报告点名的展示片 `wavelength-arm-combo-r1` 的成片先移到 `showcase/`，其余删除 |
| `evals/ab-1130` | 3.3 GB | **单独确认**：1.x 时期的盲选，暂停至今、答案未开封。删掉就永远不会揭盲 |
| `evals/2026-12-05-accept` 里每次运行的 `.agents/` 技能副本、`out/` 里的中间视频和音轨（保留定妆图） | 0.28 GB | 副本可按记录的提交重建；交付物在 `output/`，源码和日志保留 |
| `evals/2026-12-05-linking` 里触发测试的 `work/` 与 `skills/` 副本、`natural-mixed` 的 `.agents/`、`music-fair` 的 wav | 0.54 GB | 结果只依赖各次的 `log/` 和 `report.md`，这些保留；配乐对比已决定不做 |
| `research/*/*/log/`（三轮采集代理的 events/session 日志） | 1.3 GB | 采集过程日志；目录、清单、拆解结果和打分页都保留 |
| `renders/00-*` 到 `11-*` | 0.53 GB | 早期练习曲，结论在 `studio/JOURNAL.md`；README 里的关键参考是 12–24 |
| `cache/pip`、`cache/npm` | 2.9 GB | 安装 skillmarket 环境时的下载缓存，环境已装好，重装时会重新下载 |
| `media/` | 0 | 空目录 |

### 保留

`deps/`（`VC_NODE_MODULES`、`FC_NODE_MODULES` 指向这里）、`tools/blender`（Cycles）、`assets/`、`music/`、`setup/`；`renders/12-*` 到 `24-*`；`research/` 的学习库、清单与打分页（`taste-page` 预览要用）；12-05 两轮验收和关联测试的交付物、源码与日志。

### 新增

- `showcase/`：给第三阶段个人网站用的展示素材，一个 README 列出每件作品的出处、版本、是模型带技能产出还是手工练习、需要标注的地方（如生成底版、AI 摄影）。仓库外的作品搬进来，已在别处保留的只写路径不复制。
- 重写 `README.md`：这里是 SkillMarket 所有技能在仓库外的工作区（依赖、评测运行、展示素材），不只是 video-craft。

## 二、仓库外：FrontendCraftLab（182 MB）

- 搬到 `VideoCraftLab/showcase/web/`：`gemini-media-demo/` 的 celadon、museum、subagent-showcase（第一阶段报告点名，摄影为 AI 生成需标注），`pi-eval-final/`（有无技能对照，第一阶段报告点名）。
- 搬到 `VideoCraftLab/research/frontend-2026-12/`：`research/`（网页标杆的截图与打分，约 18 MB，和视频学习库同等对待）。
- 其余删除（约 115 MB）：`deps/`（与 VideoCraftLab 的重复）、`etudes/`、`eval-stage4/`、`pi-eval-v2/`、`pi-eval-v21/`、`release-zips/`（2.2.0 / 0.6.1 旧包）、`gemini-media-demo/` 的其他变体。
- 之后整个 `FrontendCraftLab` 目录删掉，仓库外只剩一个工作区。

## 三、仓库工作区（不入库的部分）

- 删除 `maintenance/optimization/craft-acceptance-2026-12-05/blind/`、`blind-r2/`（265 MB）：盲评页里的作品是从 VideoCraftLab 复制的，`node blind.mjs` 可重建。对应关系 JSON 保留。
- 删除 `maintenance/frontend-craft/evals/2026-12-03-blind/` 下的 `runs*`、`blind*`、`skills-old`（约 230 MB）：旧版盲评运行，已被取代。对应关系 JSON 保留。
- 删除仓库内所有 `__pycache__`。
- `.claude/launch.json` 去掉指向已删盲评页的 `accept-blind-r2`。
- 三个一直没入库的页面 `evals/2026-12-01-acoustic-m1`、`evals/2026-12-01-gpu-cost`、`practice/2026-12/kiln-biennale`：入库 `index.html` 和第一阶段报告引用的那张截图，删掉 `_pagecheck/` 截图。

## 四、仓库目录结构（dev 的 `maintenance/`，用 `git mv`）

现在顶层 26 项，按年代堆放；退役技能、插件内的子技能和跨技能的轮次混在一起。调整后与 main 一一对应：

```
maintenance/
  README.md                 重写：每个技能和插件的当前版本、维护目录、最近一轮记录；约定；仓库外工作区
  de-ai-flavor/ frontend-craft/ git-governance/ presentation-craft/ product-design/
  readable-reply/ skill-search/ video-craft/ windows-ops/          （根目录 9 个技能，不动）
  capability-kit-plugin/    并入 docvision/、imagecraft/
  dev-kit-plugin/
  grad-companion-plugin/    并入 experiment-design/
  optimization/             跨技能的轮次：第一阶段评估、互相配合、并入 craft-acceptance-2026-12-05/、新增 tidy-2026-12-05/
  retired/                  不再维护的：agent-parliament-plugin、write-with-judgment（已并入 de-ai-flavor）、
                            course-production、google-ai-ultra（已由 capability-kit 取代）、mineru（已由 docvision 取代）、
                            modern-web-guidance、skill-eval（只立过案）、ROADMAP.md（10-28 的旧计划）
  tools/                    linkcheck.py（检查 Markdown 和 HTML 里的相对链接）
```

配套修改：
- 用脚本改写被移动文件之间的相对链接，以及代码里写死的 `maintenance/<旧目录>` 路径；移动前已失效的历史链接不动。顺带修好 imagecraft、docvision 记录里 13 处指向插件迁移前位置的链接。
- 层级变深的脚本改 `parents[N]`：docvision 的评测脚本、course-production 的检查脚本、write-with-judgment 的检查脚本等。
- `optimization/HANDOFF.md` 开头注明是 11-27 的历史交接，以新 README 为准。

## 五、Claude 临时目录（C 盘）

删除 `%LOCALAPPDATA%/Temp/claude` 下已结束会话的大目录：12-03 那次会话的工作目录（823 MB）、两个旧草稿目录（约 74 MB，其中链接检查脚本先移进 `maintenance/tools/`）。当前会话的目录和空目录不动。

## 六、不动的

Meridian（第三阶段起步包）、skillmarket-dist、单独仓库 grad-companion-plugin、其他项目；conda 环境 skillmarket、pi / agy / codex 自己的数据；本机装着的技能副本；HuggingFace 与 ModelScope 的模型（large-v3-turbo、VoxCPM 在用；ChatTTS、faster-whisper-medium 是 7–8 月下载的，早于本项目，不属于这次范围）；凭据文件。

## 七、审查发现、建议这次一并做的小修

独立审查（Opus 5.5 子代理，只读）的结论：前两阶段的目的基本达到，没有必须先修才能进入第三阶段的问题。以下几处我核对属实，都很小：

1. **dev 上的个人路径。** 仓库是公开的，dev 的 `maintenance/` 里有 57 个文件共 107 行写着本机两个 Windows 用户目录的完整路径（旧报告、评测原始记录）。统一换成 `%USERPROFILE%\…`。已推送的历史和提交作者邮箱改不了，除非重写历史，不在这次范围内。
2. **dev-kit README 两处口径。** 第 10、27 行还写“提交前用 dev-acceptance”。它的描述已经改成“要收尾验收时使用”，就是为了不让“提交并推送”误触发它，这里跟着改。
3. **根 README 的分档。** presentation-craft 已搁置，README 里仍和主推技能并列。给它标“暂停维护”，给 windows-ops、skill-search、capability-kit 标“实验性”（第一阶段报告的建议，至今没有模型端到端实测）。
4. **capability-kit README 补插件版本号 0.1.1。**

2–4 会改动 main 上的说明文件（不动任何 SKILL.md），按惯例同步到 main。

## 八、以后再做（审查列出的，不在这次）

video-craft `references/spectacle-3d.md` 里的“铁律/严禁”和五个具名美学预设改成推导式；docvision `references/evaluation.md`（版本评测史）移到 maintenance；skill-search 跑一次完整的真实检索；capability-kit 配好 key 后实跑；craft 验收加次数并换新题复验；LICENSE 与插件清单；提交历史里的个人信息是否处理。

## 九、执行与验证

1. 先把要删的东西移到同盘的暂存目录（瞬间完成、可撤回），C 盘临时目录直接删。
2. 验证：技能目录链接检查仍为 0 处失效，`maintenance/` 的失效链接只减不增；docvision、imagecraft 的单元测试，pagecheck 61 项，course-production 检查脚本，所有移动过的 `.py` 编译、`.sh` 语法检查；`video-craft/kit/doctor.mjs` 确认依赖、Blender、素材仍可用；触发测试脚本能导入。
3. 验证通过后永久删除暂存目录（总量远超回收站容量，删后无法恢复）。
4. dev 上按单元提交（目录调整、整理记录），main 不受影响。推送等你开口。
