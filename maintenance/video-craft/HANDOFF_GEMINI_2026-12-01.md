# video-craft 交接手册：Claude → Gemini（2026-12-01）

这份手册写给接手 `video-craft` 技能和 `VideoCraftLab` 工作区的 Gemini（Antigravity / gemini-cli）。Claude 的私有记忆里关于用户和项目的要点，已全部抄进第二、十两节，不必再找别处。

## 一、一句话现状

- **长期目标**：把 `video-craft` 的第 4 层（参考与启发层）填起来。带上技能后，大多数视频要比不带技能好，并能出现少数惊艳的片子。
- **当前阶段**：执行 [`research/2026-11-30-plan/PLAN.md`](research/2026-11-30-plan/PLAN.md) 的阶段 0“定尺子”，已完成大半。
- **暂停中**：用户的盲选和打分都暂停了，用户说“先不做”。

## 二、用户的目标和偏好（必读）

### 目标

用户原话（2026-11-30）：

> 大部分的视频效果比起不带 skill 要好，并且能出现少数惊艳的视频，无论是参考模板还是自己创新。如果有部分视频出现不如无技能，不必过于纠结，部分视频好的不明显也并无大碍，我们的目标并不是要达到顶尖。

- **衡量标准**：衡量的是质量和离目标的距离，不是花了多少时间。
- **适用模型**：技能可能给任何模型用（DeepSeek、ChatGPT、Gemini、Claude、Qwen、GLM），但不逐个模型验收。要求是技能真能指导、激发模型做视频，投入少的模型也要被带着做足“看片、改片”。
- **配乐**：不自己作曲。借用现有音乐或其他工具。声音方面只学选曲用曲、音效同步和旁白节奏。
- **聚焦**：常见视频优先，包括讲题和科普、软件与产品宣传、MV、片头。不要钻窄方向，比如照片级 3D；用户批评过这种做法是“死磕适用领域较小的方向”。每一轮开始前先问：这能改善多少常见视频？

### 口味

依据是 65 条盲打分，全文见 [`stage0/0b-taste.md`](research/2026-11-30-plan/stage0/0b-taste.md)。

- **不要的素材**：实拍和写实 AI 生成的画面跟项目无关。重型 CG 的精致质感算“炫技”，不当学习对象，镜头运动可以学。**Sora 相关内容一律不准出现在项目里**，这是用户明确要求。
- **动效**：动效流畅、转场递进是给高分最常见的理由。看得出的卡顿会把本属惊艳的片子降一档。
- **想法**：一个好的类比或想法，能把画面平平的片子拉到惊艳。太朴素、太短、模板式的片子只能到“不错”。
- **讲题片**：先要讲清楚、声音好。画面上压着文字时，排版要像做前端版面一样讲究。
- **风格**：不喜欢阴暗、猎奇、吓人的风格。
- **宣传片**：要展示产品用途，不能只拍外观。
- **种子片**：OpenAI DevDay 2026 开场片，本地在 `VideoCraftLab/research/2026-11-30-seed/seed-gpt.mp4`。整片由产品界面和排版构成，衬线字高亮、模型列表、光标操作、滑块、时间轴、行情屏。这是用户心目中“要学的那一路”。

### 判断方式

- **写实度**：要和真实物体或照片比，不是和 A/B 里较弱的那一版比。
- **参考片标准**：在画面、声音、动效、创意上要顶尖，大多数人看了觉得惊艳。只有名气或奖项不够格。每支片子只学它最出彩的那一两个维度，并按代码学不学得来分级：
  - 代码能学：精确的字、版式、数据、界面、同步、连续变形；
  - 要重工具：按硬件分档；
  - 学不来：只借结构。
- **知识的落点**：往四层上放，越靠下越可靠：
  - ① 机械检查；
  - ② 导演必答题；
  - ③ 工具组件和默认值；
  - ④ 示例与临摹件。
- **分档**：技能按“硬件 × 需求”分档。每条规则都要写明在哪一档验证过。

## 三、仓库、分支和版本

- **仓库**：`D:\Program Project\SkillMarket`。协作约定见根目录 `AGENTS.md`。
- **分支**：
  - `main` 只放技能、插件和根目录说明，现在是 `video-craft` 1.1.3。
  - `dev` 是开发分支，技能 1.4.3 尚未发布到 main。维护文档全在 `dev` 的 `maintenance/`，**严禁把 `maintenance/` 合并进 main**。
  - `dev` 比 `origin/dev` 多 27 个左右的提交，**都没有推送**。不经用户允许不得 `git push`。
  - `exp/1130-a`、`exp/1130-b` 是实验分支，不合并。等用户盲选揭晓后，再决定哪些改动提炼进技能。
- **技能本体**：`video-craft/`，包括 `SKILL.md`、`references/`、`kit/` 工具、`examples/`（14 个示例目录）。
- **维护区**：`maintenance/video-craft/`：
  - `README.md` 是版本记录；
  - `studio/JOURNAL.md` 是工作日志，最新一条就是阶段 0；
  - `research/` 放学习库脚本和笔记；
  - `evals/ab-skill/` 放评测脚本；
  - `MIGRATION_4060_LAPTOP.md` 是上一次迁机手册，硬件账本仍然有效。

## 四、工作区 `D:\Program Project\VideoCraftLab`

大文件、渲染和评测输出都放在这里，不放进仓库。用户要求资源尽量放 D 盘，因为 C 盘小。

| 目录 | 内容 |
|---|---|
| `deps/` | playwright-core（环境变量 `VC_NODE_MODULES`、`NODE_PATH` 指向这里） |
| `evals/ab-1130/` | 本轮实验 A/B：`runs/`（31 路）、`metrics.json`、`blind-1130/`（盲选页和密封钥匙）、`aborted/`（被中断和余额不足的 3 路） |
| `evals/ab-skill-112x*` | 更早几轮的评测 |
| `research/2026-11-30-taste/` | 打分页：`items.json` 134 条、`focus.json` 16 条重点、`page/ratings.json` 存用户打分 |
| `research/2026-11-30-gemini/` | 补采的 3 组共 70 条（`*/works.jsonl` 和 `meta.json`），`picked.json` 是选进打分页的 16 条 |
| `research/2026-11-30-seed/` | 种子片和它的 1 秒一格总览图 `sheet.png` |
| `research/study-videos/` | 51 支精读作品的总览图、关键帧和 `facts.json`（原片已删） |
| `music/`、`assets/`、`renders/`、`tools/`、`cache/` | 素材、渲染、工具、缓存 |

其他 D 盘位置：
- conda 环境：`D:\conda\envs\skillmarket`；
- ModelScope 缓存：`D:\Program Files\modelscopeModel`；
- `HF_HOME`：`D:\Program Files\huggingfaceModel`。

## 五、环境与运行

- **Python**：`D:/conda/envs/skillmarket/python.exe -X utf8 -I ...`。`-I` 防止从当前目录误加载同名模块。
- **代理**：外网一律走 `http://127.0.0.1:7897`。有些会话注入的 `17894` 代理会让 TLS 握手失败。npm 要加 `--registry https://registry.npmmirror.com`。HF 用镜像 `hf-mirror.com`，已在用户级设置。
- **显卡**：RTX 4060 Laptop，8 GB 显存。**显卡任务一律串行**，渲染、配音、转写不要同时跑。
- **pi 代理**：`node C:\Users\LiuYiJie\.pi\agent\bin\pi-launcher.js`。它是评测和采集的执行框架。
  - **出样片、做评测主模型**：`openai-codex/gpt-6.1-sol`，**每次开跑前先问用户**，说清几路、哪几题。
  - **检索和采集**：只用 GPT sol 系列，`openai-codex/gpt-6.2-sol`，不用 DeepSeek。
  - **便宜的侧参考模型**：`qwen-token-plan-individual-cn/qwen3.8-flash`。`qwen-token-plan-cn/...` 会返回 403 未购买，不能用。DeepSeek 已停用，用户嫌贵，余额也用完了。
- **评测**：`maintenance/video-craft/evals/ab-skill/` 下的脚本：

  | 脚本 | 用途 |
  |---|---|
  | `run_ab.py <task> <noskill\|skill> <out> [--rev R] [--model M]` | 单路运行 |
  | `run_1130.py` | 本轮串行批 |
  | `metrics_1130.py <eval_root>` | 只算过程数据 |
  | `blind_1130.py <eval_root> [--drop P05,...]` | 生成或精简盲选页 |
  | `audit_ab.py` | 旧版，只能按每题两路配对 |

  - 技能快照用 `git archive` 按 `--rev` 导出，不动工作树。
- **学习库**：`maintenance/video-craft/research/` 下的脚本：

  | 脚本 | 用途 |
  |---|---|
  | `collect.py <out_root> --briefs X.md --spec Y.md [--only name]` | pi 代理并行采集 |
  | `study.py fetch/analyze/purge/status` | 下载、抽帧、出 `facts.json`、删片 |
  | `taste.py build/serve` | 打分页 |
  | `verify_links.py`、`verify_recognition.py` | 核对链接和认可证据 |

- **打开打分页和盲选页**（两页都要服务开着才能用）：

  ```powershell
  Start-Process -FilePath "D:\conda\envs\skillmarket\python.exe" -ArgumentList '-X','utf8','-I','"D:\Program Project\SkillMarket\maintenance\video-craft\research\taste.py"','serve','"D:\Program Project\VideoCraftLab\research\2026-11-30-taste\page"','--port','8770' -WindowStyle Hidden
  Start-Process -FilePath "D:\conda\envs\skillmarket\python.exe" -ArgumentList '-X','utf8','-I','"D:\Program Project\SkillMarket\maintenance\video-craft\research\taste.py"','serve','"D:\Program Project\VideoCraftLab\evals\ab-1130\blind-1130"','--port','8771' -WindowStyle Hidden
  ```

  - 打分页 http://localhost:8770/ ，盲选页 http://localhost:8771/ 。
  - 打分结果自动写到各自目录的 `ratings.json`。

## 六、阶段 0 各步的状态

| 步骤 | 状态 | 产出 |
|---|---|---|
| 0a 日志回看 | 完成 | `stage0/0a-run-behaviour.md`：投入只是门槛；赢片有贯穿全片、从题材里长出来的世界，并让本体出镜；照搬示例外壳的多半输 |
| 0b 口味校准 | 大部分完成 | `stage0/0b-taste.md`。新加的 16 条“Gemini / 界面排版”重点还没打分 |
| 0c 短板表 | **未做** | 用 `study.py analyze` 量我们历次成片，和同体裁标杆并排，列出每类前三个短板 |
| 0d 设计页 | 完成（8 页看了 5 页） | `stage0/0d-design-constants.md`：界面内动作 70–400 ms 和叙事层 0.12–0.6 s 两套时间尺度要分开 |
| 0e 耳朵校准 | **未做** | Gemini 能直接听带声音的视频，正适合做这一步。拿我们自己的成片（有已知的音效事件表）校准，看能不能当参考片的“耳朵” |
| 0f 评测方案 | 部分完成 | 实验 A/B 已跑完，见第七节。留出题 6 道和方案定稿还没做 |
| 关口 G0 | 未到 | 用户认可口味档案、短板排序、配额和评测方案后，才进阶段 1 |

## 七、实验 A/B（盲选未揭晓）

- **题目**：4 道开发题，`run_ab.py` 里的 `moon`、`bsearch`、`drift`、`teardown`。这些题**永远不能写进技能文字**。
- **`exp/1130-a`**：在 `SKILL.md` 里加了三条：
  - 动笔前必答两问：观众要看见的本体是什么、第几秒出现；贯穿全片的世界从题材哪里长出来；
  - 借鉴要落到具体秒数；
  - 看片改片的下限：每镜一张静帧、问题清单至少 3 条、至少改一轮。
- **`exp/1130-b`**：只改示例的读法。先读构思和拆镜页，代码按需搜一段，不整篇读 `scene.js`、不抄外壳。
- **过程数据**：每路的数字在 `ab-1130/metrics.json`，下表是各组平均：

  | 组 | 路数 | 平均分钟 | 看过的图 | 看图后改动 | 用了示例外壳 | 计划答了两问 |
  |---|---|---|---|---|---|---|
  | GPT 无技能 | 8 | 6.6 | 4.5 | 4.2 | 0/8 | — |
  | GPT 当前技能 | 8 | 11.9 | 8.8 | 5.9 | 2/8 | 0/8 |
  | GPT 实验版 A | 8 | 12.5 | 13.6 | 4.9 | 5/8 | 8/8 |
  | DeepSeek 当前 | 4 | 36.0 | 45 | 4.2 | 2/4 | — |
  | DeepSeek 实验版 B | 3 | 33.9 | 42 | 13.7 | 0/3 | — |

- **盲选**：盲选页共 12 组：A 主对比 8 组、对无技能 2 组、B 2 组。用户已选 7 组，P09、P10、P13、P14、P15 未选。
- **揭盲规矩**：
  - 揭晓前**不要打开 `blind-1130/SEALED_KEY.json`**，也不要向用户描述任何一方的画面。
  - 汇报只说交付数、失败原因、用时这类过程数据。
  - 用户选完后再开钥匙，把输赢、过程数据和用户的标签与评语放在一起分析。

## 八、建议的下一步（按优先级）

1. **0e 耳朵校准**：发挥 Gemini 能看能听视频的长处。如果靠得住，以后参考片的声音拆解（起音、音效对动作的时间差、旁白节奏）就交给它。
2. **0c 短板表**：拿 `research/study-videos/` 里标杆的 `facts.json`，和我们历次成片的同一套指标对比。
3. **种子片精拆**：按 `maintenance/video-craft/studio/benchmarks/2026-11-27-openai-showreel/` 的深度，逐秒拆 DevDay 种子片和 16 条重点里的界面排版片，拆出可写成组件的招式：
   - 字块高亮扫过、列表高亮跳行；
   - 光标多人协作、滑块和进度条；
   - 时间轴卡片、行情数字。
4. **复盘**：等用户恢复盲选和打分后，揭盲并复盘实验 A/B，决定 exp-a 和 exp-b 的改动是否进技能、进哪一层。
5. **阶段 1 起步**：按 `PLAN.md` 先做 51 支重新分级和招式台账 `moves.jsonl`，再到关口 G1。

## 九、已知的坑

- **后台进程会被连带结束**：宿主应用重启时，挂在会话下的后台进程会一起被结束（11-30 夜里打分服务和实验 B 都是这样断的）。长任务用 `Start-Process -WindowStyle Hidden` 独立起，进度以各路 `log/run.json` 的 `status` 为准。
- **采集代理到时没交稿**：pi 采集代理容易一直检索、攒到最后才写，到时就一条也交不出。`SPEC_SEGMENTS.md` 已加“边核对边写”。若还是被停，可以用同一个 `--session` 续跑，让它立刻写出。
- **日志很大**：pi 的 `events.jsonl` 可能有几百 MB，用完可删，`session.jsonl` 里内容齐全。
- **yt-dlp**：要加 `--js-runtimes node`，否则会有 YouTube 警告，部分格式取不到。只取元数据用 `-j --skip-download`。
- **Vimeo**：一律不登录，找官方的其他来源，找不到就换同类作品。

## 十、硬规矩清单

1. 向用户的汇报、总结、提问一律用中文。
2. 未获允许不 `git push`。只在一个完整、验证过的单元做完后提交，不必每轮都问要不要提交。
3. 由 Gemini 协助的提交，信息末尾附：`Co-Authored-By: gemini-cli <218195315+gemini-cli@users.noreply.github.com>`（见 `AGENTS.md`）。
4. 下载视频前先征得用户同意。采集代理只收文字和链接。不登录任何网站。
5. 跑 `gpt-6.1-sol` 前先问用户。检索用 gpt-6.2-sol，不用 DeepSeek。
6. 技能文字（`SKILL.md`、`references`、`examples`）里**不得出现评测题名和用户的评测选择**，只写中性原则。案例只记在 `maintenance/`。
7. 盲评揭晓前只报过程数据，不描述画面。
8. 显卡任务串行。大文件放 D 盘的 VideoCraftLab。下载文件按价值保留一段时间，但要注意总占用。
9. 单次输掉的结果只进待办，技能只在里程碑批量改。不顺着输家一路修。
10. 照片级写实的镜头直接走 Cycles，不用 Three.js 去追。但这不是当前重点。
