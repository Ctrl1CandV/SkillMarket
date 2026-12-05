# 第一阶段评估：全部技能与插件的价值、质量与小修清单

日期：2026-12-03。范围：main 分支 13 个技能、2 个插件（14 个子技能），dev 分支的 course-production 与 `maintenance/` 维护记录，以及仓库外的 `VideoCraftLab`、`FrontendCraftLab`。

方法：主代理通读全部 SKILL.md；七个子代理分组做文件级只读审计（参考文件、脚本、样例、维护记录、验收截图）；主代理抽查了 8 条关键证据并亲眼看了 5 张成品图。除本文件外仓库未改动。标“待确认”的项没有实测。

未做：pi + GPT 的同质化文字探针（启动时被权限分类器拦下）。

---

## 一、跨技能的五个共性问题

这五条比任何单个技能的瑕疵都重要，第二阶段应先处理。

### 1. 最近几轮“验收通过”的可信度不够

| 技能 | 记录里的结论 | 实际口径 |
|---|---|---|
| video-craft Stage 5 | arm-combo 5.00/5 | `eval_stage5.py:190-231` 的 5 项自动勾选（fps≥55、代码里出现 `macroFocus`、亮像素≥40%、尾声降 10 dB、无禁用词），正是那一版新加的规则。测的是服从度 |
| video-craft Stage 6 | 三题全面胜出 | 每题 1 次，由开发模型自己看片写评语；`ab-1130` 用户盲评至今未揭盲 |
| frontend-craft 阶段 4 | — | 12 月唯一一次用户盲评：无技能 11 分、旧版 10 分、新版 10 分（满分 16），没有一个 4 分 |
| frontend-craft 阶段 5–7、v2.2.0 | “代差级提升”“四维彻底正交” | 无用户评分，指标是 pagecheck 告警数；新增样例与留出题同题材 |
| de-ai-flavor 3.2.0 / write-with-judgment 1.2.0 | 用户盲评胜出 | 盲评覆盖的题目里，有题目的原词和同构题材被写进了技能正文与范例 |

共同模式：改技能的人自己出题、自己评分，评分项与新规则同源，题目或样例回流进技能。结果是版本号涨得快（frontend-craft 43 小时内 6 个版本），而用户实际观感没有跟上。

### 2. 后期版本的文风在往“喊口号”走

| 技能 | 正文字数 | 严禁/绝不/必须等 | 加粗数 |
|---|---|---|---|
| readable-reply | 1,619 | 0 | 3 |
| git-governance | 4,922 | 3 | 2 |
| presentation-craft | 4,449 | 2 | 9 |
| de-ai-flavor | 2,278 | 4 | 27 |
| write-with-judgment | 2,330 | 6 | 38 |
| video-craft | 6,813 | 12 | 32 |
| frontend-craft | 8,128 | 16 | 42 |

早期版本（readable-reply、git-governance、presentation-craft、product-design 前半）是平实的说明文；11 月下旬之后的版本密集使用加粗、“绝不”、自造术语，并把禁止的反模式逐字写出来。被点名的反模式反而成了锚点（见 frontend-craft 一节）。

### 3. 仓库不能直接安装，本机有多份重复安装

- 两个插件目录都没有 `.claude-plugin/plugin.json`，仓库根没有 marketplace 清单，也没有 LICENSE。清单在仓库外的 `D:\Program Project\skillmarket-dist\`。别人克隆 main 装不成插件。
- 本机 grad-companion 装了 4 份、dev-kit 3 份（CLI 插件缓存、`~/.claude/skills/` 下带 plugin.json 的一份、裸名副本、桌面端上传版），内容相同；grad-companion 的版本号在三处分别是无、0.4.1、0.5.0。
- 插件缓存里还留着 `agent-parliament/0.1.0` 等孤儿目录。

### 4. 公开展示前要处理的私人信息

- dev 分支维护记录里旧机用户名 `%USERPROFILE%` 共约 64 处。
- `docvision/.credentials.env` 是真实凭据文件，已被忽略、未入库，但在技能目录内，按目录拷贝会带走。
- 本地 `maintenance/.env`、`maintenance/capability-kit-plugin/docvision/.env` 未入库，同样注意。
- `git-governance/SKILL.md:124` 写着“用户本人的几个仓库（如 SkillMarket）”。
- `windows-ops/scripts/ai-dispatch.mjs:74,92,93`、`preflight.mjs:230,233` 写死 `D:\Program Files\...` 路径。
- `thesis-cn` 描述里的“（重邮）”，`career-bridge` 里的具体公司与秋招年份。
- video-craft 多份参考里有“studio 第 N 轮”“用户选 b”这类开发过程记录。

### 5. 技能之间的依赖没有统一说明

- `google-ai-ultra` 在仓库里被引用 20 处（video-craft 10、frontend-craft 3、README 4、自身 3），改名会带动两个 craft 技能。
- video-craft 与 frontend-craft 把 `-i` 改图、图生视频当现成能力引用，这两项在 google-ai-ultra 的未验证清单里。
- imagecraft 正文没有 Gemini 出图这条通道，三条出图路线（本机 ComfyUI、GPT 订阅、Gemini API）分在两个技能里。
- de-ai-flavor 与 write-with-judgment 大段雷同（四档温度、金句限流、报幕清单、“3 秒扫三处”几乎逐字相同）。
- 三个展示技能各自重复写配色、字体、看图审查，互不引用。
- grad-companion 引用了仓库里不存在的 `academic-writing`、`paper-reader`、`mineru`。

---

## 二、逐项评估

网站分档：**主推** / **展示**（可上，需标注或先小修）/ **暂缓**（修好或合并后再上）。

### frontend-craft 2.2.0 + product-design 0.6.1 —— 主推（先修同质化）

价值：仓库里投入最多的一对，样例、kit、pagecheck 都是真资产。底线提升有证据（无技能对照里带技能版更干净、无 NaN、四宽不坏）。

问题一，同质化，源头可定位：
- 首屏公式：8 张展示页里 7 张是“标题 + 说明 + 一行三个数字指标 + 大图”。`SKILL.md:45,69`、`references/media-assets.md:30,67` 反复点名“双按钮三指标”，模型去掉了圆角框和双按钮，留下了三指标。
- 分析台骨架：4 张都是“3–4 个 Tab + 四格指标带 + 左主图 + 右告警列”。来自 `SKILL.md:28`、`product-design/SKILL.md:58`（“3–4 个视图 Tab”）、`examples/analytical-console/brief.md`。
- 样例 brief 自称“母本”，写着“严禁改坏的 3 条铁律”“换题目时只改这 3 处”（7 份里 6 份，已抽查确认），与 SKILL.md“不是死模具”直接矛盾。
- 配色：11 张浅色页里 6 张主色是深墨绿或松青、5 张配赭橙。来自 `SKILL.md:52` 的四个十六进制底色、`SKILL.md:57` 的题材取色举例、`assets/kit/themes.css`。
- 组件：每页一个带场景名的暗色切换钮、一个“滑块 + 三段切换 + 折线”模拟器、彩色小眉标。
- 规则文字漏进界面文案（“本图录不往器物摄影上叠压一字”）。
- “三候选发散”在同会话内有效（1 对样本），跨会话无效：5 份头注释里的候选 A 都是照抄技能点名的反模式，属于稻草人。

问题二，不惊艳：硬规则几乎全是减法（低眩光、1px 细线、字阶≤8、禁发光、每屏≤2 个舞台）。真正让人停住的成品只有三类：3D 爆炸展台、真实摄影页、印报风，亮点来自模型、照片和强风格。

问题三，正文过载：description 698 字节含自我评价；98 行里第 43、46 行各约 800 字节；三代 references 并存；三套配色并存（`kit/themes.css`、`recipes/surfaces.css` 同名不同值、九组配色方向）；7 个样例里 6 个没有 `prefers-reduced-motion`，违反自己的第 6 条底线。

小修清单：
| 位置 | 改法 | 量 |
|---|---|---|
| 7 份 `examples/*/brief.md` | 去掉“母本、铁律、只改这 N 处”，改成“可拆的机制 + 不要带走的东西（骨架、色号、指标带）” | S–M |
| `SKILL.md:24,45,69`、`media-assets.md:30,67`、`product-design/SKILL.md:58` | 删掉逐字点名的反模式长句；候选 A 改为“写出你此刻真会先做的版本，不得引用本技能用词” | S |
| `SKILL.md:54` | 交互主舞台只对数据与机理类题材生效；写明三数字行、眉标、模拟器、暗色钮都是可选 | S |
| `SKILL.md:52,57`、`dark-mode-craft.md:10-13` | 删色值与题材取色举例；合并 themes.css 与 surfaces.css | M |
| `SKILL.md:67`、`assets/kit/README.md:3` | 去掉“Pi 纯文本模型”“Claude 桌面端”等评测宿主名 | S |
| `references/scenarios.md:5`、`review.md:64`、`examples/README.md:9-15` | 修三处指向已删内容的引用 | S |
| `assets/starters/dashboard/`、`workbench/` | 全技能零引用，删除或接入 | S |
| description | 重写为触发条件，删口号与自评 | S |
| `product-design/references/spatial-archetypes.md:5` | “优先从 6 个原型选 1 个”与“不指定模板”矛盾，改措辞 | S |

需要大改的：给上限一个正向机制（一个记忆点、尺度对比、真实素材）；SKILL.md 重构到 60 行内，底线交给 pagecheck；合并三代 references；补一次题材避开 7 个样例的三组真盲评。

展示素材：`maintenance/frontend-craft/evals/2026-12-01-acoustic-m1/_shots/1440-ch2.png`（3D 展台，最强）；`FrontendCraftLab/gemini-media-demo/` 下 celadon、museum、subagent-showcase（摄影为 AI 生成，需标注）；`maintenance/frontend-craft/practice/2026-12/kiln-biennale/`（印报风）；有无技能对照 `FrontendCraftLab/pi-eval-final/audit/r1-luna-metro-*.png`。

### video-craft 1.5.1 —— 主推（先修同质化）

价值：kit 是完整的工程（46 个文件无死代码，链接与语法全通过），课程讲题轨与声画同源链路是独有能力。

问题一，同质化，源头可定位：
- `references/inspiration.md:26-33` 的六行“世界观参考谱”每行写死了底色、字族、BPM 区间和落版样式，被当菜单点选（评测 brief 原文“选择 C 日光液态玻璃”“风格 D 工业银铝蓝图”）。用户曾说过“都是一个味道”，当时的修法是把菜单从 1 行扩到 6 行。
- 版式：多支评测片是同一套落地页结构（顶栏品牌条、左两行大标题、右设备或卡片、胶囊按钮尾卡），一个版面用到底。技能没有任何版式多样性约束。
- “滑块微距”母题：`explain-and-demo.md:36`“至少一处 ≥1.8× 局部微距”、`SKILL.md:40,61`、样例 `macro-evidence-dual` 本身就是滑块加柱状图。
- 亮底：“默认亮调”在 6 处重复。
- 声音：5 路宣传片的 score.js 全是 glass + uiClick + epiano/subBass，全部 `tailDrop`，3 路 `-18`。“骤静加玻璃余韵”成了全体签名。
- 字体：不带中文字体，成片几乎都是微软雅黑粗体。

问题二，不惊艳：用户评“基本惊艳”的是开发者手工做的练习曲 16/17/20/23，回流进技能的只有抽象规则和两个很薄的 dual 样例（激活率 0/2）。模型带技能自主产出里明显有作品感的只有 wavelength 一支。24-hybrid 的提升来自生成底版。

问题三，正文：description 413 字是功能清单；“片场四层架构”正文没有定义（正文写的是“三阶”）；同一概念三个名字（能量/密度/松紧换挡）；`explain-and-demo.md:24`“三条硬底线”实列 4 条等补丁痕迹；`look.md:43` 与 `SKILL.md:31` 矛盾；`spectacle-3d.md` 说不锁暗黑而唯一的起手代码是暗底。

与用户目标的出入：用户定的是“不自己作曲，借用音乐”。Lyria 作为“其他工具”不冲突，但默认路径 `sound.md:5-28` 仍在教模型写和弦，宣传片没有“借用现成音乐”的入口。

小修清单：
| 位置 | 改法 | 量 |
|---|---|---|
| `inspiration.md:26-33` | 六行表改成推导维度（物性、时辰、受众各问一句），删写死的 BPM、字族、落版 | S |
| `explain-and-demo.md:36-37`、`SKILL.md:40,42` | “≥1.8× 微距”“tailDrop -18”“60fps”改成命中对应难题才启用；补“证据动作不默认是滑块” | S |
| `SKILL.md:35-37` 三帧定妆清单 | 加一问：三帧是否同一版面？是否只是网页落地页？ | S |
| 多份 references | 亮调、tailDrop、CSS 禁令各留一处；统一“任务单”为 `brief.md`；修补丁痕迹与 `review.md:44` 的失效指向 | M |
| `look.md:14,28`、`motion.md:11`、`spectacle-3d.md:27,154`、`examples/README.md:14`、moves 下 4 份 brief | 删“studio 第 N 轮”“用户选 b”等过程记录 | S |
| `examples/product-spot`、`sung-mv` | 非 1080p（1536×864@24、1440×900@24），与“母带一律 1080p”冲突；替换或标注 | M |
| `examples/` | 回流练习曲 16、23 中 1–2 支完整弧线样例 | M |
| `sound.md` 开头 | 改成“先找用户提供、现成授权或工具生成的曲子，用 songmap.py 卡点”，编曲降为回退 | M |
| `kit/doctor.mjs:51`、`kit.md:180` | 去掉写死的 Blender 路径与机器型号 | S |
| description | 重写为触发条件 | S |
| `examples/moves/README.md:3,14`、`examples/README.md:20` | 修数量与事实错误（“四个”实为六个；字体文件不存在） | S |

需要大改的：评测改为用户盲评、评分项不与规则同源、每格至少 2 次；带中文字体与多套版面骨架。

展示素材：`VideoCraftLab/renders/16-promo-flagship-sizzle/final.mp4`、`23-style-industrial-hardware/final.mp4`（开发者手工）；`VideoCraftLab/evals/stage5-carrier/runs/gpt-6_1-sol/wavelength-arm-combo-r1/task/output/final.mp4`（模型带技能自主产出，最能证明技能有效）；`24-hybrid-mistleaf`（注明用了生成底版）。展示时要区分手工练习曲与模型产出。

### dev-kit 插件 0.3.0 —— 主推

价值：dev-kickoff 与 dev-acceptance 通用、文字清楚、宿主适配写成能力分支，有两个宿主两个模型的实测，并和五个展示技能真实打通（已核对五处“先读确认单”）。diagnose 可操作性好。

问题：
- 0.3.0 新机制（高风险不降级、反例自查、熔断、短交接）没有实测。
- dev-kickoff、diagnose 自述改编自 mattpocock/skills，但目录内无 LICENSE，frontmatter 无 `license`/`upstream`。
- tdd、codebase-design 基本是上游英文原文；code-reviewer 的规则库来自第三方。展示时标“收录/改编”。
- 上游改动清单只在 dev 的 `maintenance/dev-kit-plugin/UPSTREAM.md`。

小修清单：补 LICENSE 与 frontmatter（S）；README 加“来源与本地改动”一栏（S）；`tdd/SKILL.md:42` 指向不存在的重构步骤（S）；`code-reviewer` 三处加载说明互相矛盾（S）；语言文件里已删脚本的遗留标题（S）；入库 `plugin.json`（M）。

### windows-ops 0.2.0 —— 展示，标“实验性”

可行性判断：方向对（协议直连优先、截图兜底），但要分开看。命令行与 `win.mjs`、对自己启动的浏览器做 CDP，这两块可以做扎实。接管用户已登录的 Chrome、给各桌面 AI 客户端的对话框注入任务，是大工程：每家界面不同且随版本变，安全模型也没建。

证据：0.2.0 约 2,000 行新脚本只有开发者手工冒烟，没有任何模型做过端到端任务；核心卖点“接管已登录 Chrome”只测过 headless 独立实例；claude/codex 派单只做过 `--dry-run`。

已确认的缺陷：
- `ai-dispatch.mjs:221`、`preflight.mjs:129`：cmd 引号问题，可执行文件路径和参数都带空格时必然失败（本机 claude、codex 正好在带空格目录），参数含 `&` 会被当命令执行。
- `win.mjs:226-228`：剪贴板内容走命令行，约 9K 字符上限，与“支持长文本”不符。
- 写死个人路径（见共性问题 4）；本机 VS Code 路径不在候选里。
- `ai-dispatch.mjs:296-312`：`--dry-run` 仍会写文件建目录。
- `cdp.mjs:551-553`：`cookies` 把含 HttpOnly 的全部值输出到 stdout，直接进模型上下文。
- `cdp.mjs:440-443`：`fill` 默认先全选再删除，在 IDE 编辑区会清空整篇。
- 端口不查占用；`preflight.mjs:272` 把 WindowsApps 占位程序当真 Python。

安全边界缺口：没有“首次挂载已登录浏览器先征得同意”、敏感站点、不读其他标签页的规则；网页 AI 派单是把项目内容外发给第三方，没列进确认红线；派单无花费确认与深度限制。

五级路由把“优先级”和“按对象分类”混在了一起，建议改成“按目标类型的决策表 + 类型内降级”。

小修（S）：cmd 引号、剪贴板走 stdin、去写死路径、dry-run 不落盘、端口查占用、cookies 默认不输出值、Node 版本检查、补帮助文本。中等（M）：超时杀进程树、登记自己开的标签。展示时附“已验证/未验证”矩阵。

### google-ai-ultra 0.2.0 —— 展示（改名后）

质量：结构干净，薄入口、官方 CLI 做事、脚本只补 Windows 的坑。4 个脚本语法通过，命令参数与本机 gemini-api 0.5.1 的 `--help` 一致。

改名：仓库内 10 个文件 20 处，运行时零影响（环境变量、输出目录、安装目录都不含技能名）。候选：`google-ai-plans`（官方对 Pro/Ultra 的统称，推荐）、`gemini-media-colab`（按能力命名）、`google-ai-credits`（Colab 用的是计算单元，不准确）。还要改目录名、H1、dev 的 `maintenance/retired/google-ai-ultra/`、各宿主已装副本。

小修（都是 S）：`pricing.md` 补 Pro 行（Pro 赠金额度待确认）；`doctor.py:32` 解码顺序（GBK 会被 utf-16-le 解成乱码）；`install_gemini_api.py:105-106` 无 checksums 时只警告仍安装，与“校验后解压”不符；`.env` 读取命令与 doctor 的写法不一致；写明 Python ≥3.12 与 doctor 首次会联网。

未验证：`-i` 改图、图生视频、`--async`、2K/4K、A100/H100、macOS/Linux。

展示素材：缺成品（实测生成的图、视频、音乐未入库），要重新生成一组。排障故事（Windows 凭据管理器 2560 字节上限）和“一次全链路 $0.81”可讲。

### imagecraft 0.3.4 —— 展示

局限确实大：本机路只有 16 GB 显存实机验证，12.45 GB 权重只走 huggingface.co 且重定向白名单锁死（国内是硬门槛）；本机模型画连线 0/9，实际只够无字素材。订阅路绑在 Codex CLI 0.154.0 的实验接口上，之后没复核。

独特价值：给纯文本宿主接出图通道，加一套验收纪律（“连线两端分别看”）。

小修：`ic/cli.py:148` 帮助文案过期（S）；版本号硬编码 5 处（S）；Codex CLI 版本不符时告警（S）；预检失败后任务目录作废，与 `SKILL.md:89`“不新开目录重交”冲突（S–M，待确认）；`SKILL.md:35-65` 下沉到 references（M）。

方向：承认订阅路是主力，本机路降为可选；把 Gemini API 作为第三条通道接进选路表（现在正文完全没提）。

展示素材现成：`maintenance/capability-kit-plugin/imagecraft/results/cloud-2026-11-12/` 的 cover-title、page-mock-a/b、RAG 流程图三路对照。

### de-ai-flavor 3.2.0 + write-with-judgment 1.2.0 —— 暂缓（合并并清理后展示）

这里与“相对完善”的印象不一致。

- 评测污染：`de-ai-flavor/SKILL.md:35` 的示例词（已抽查确认“习惯每天扫地”“第 12 页”出现在第三轮评测题 01 里）；`references/exemplars.md` 的范例 1、2 与评测题 01、04 同构；write-with-judgment 的范例 5 与评测题 02 同构（人名、绿皮车、回老城、与家长和解）。用户盲评恰好只覆盖了这几题。
- 正文自己用了它要治的写法：加粗 + 破折号 + “绝不”，自造行话（“37°C 冷淡白描”“一票否决区”“金句中毒”）。write-with-judgment 56 行 38 处加粗。
- “对冲词间隔”指标是靠换词得到的：检查脚本只数“不要/不能/可能”，正文改用“绝不”和“零……”。
- 范例违反自己的规则：`de-ai-flavor/references/exemplars.md:123` 的好稿用了假二分；多处“严格忠实”的改稿补了原稿没有的内容。
- 两个技能大段雷同（见共性问题 5）。10 月 30 日的改造建议就主张合并。
- “2026 金句”“v3.1 新增”会过时。

建议：合并成一个写作技能（表层清洗 + 篇章判断两节），换掉被污染的示例与范例，降加粗密度，用未被污染的第二轮评测做展示数据。工作量 M–L。

### readable-reply 2.0.0 —— 展示

五个文字技能里最自律的一个，没有硬缺陷。评测显示按需触发在普通问答里 0/6 加载，真正起作用的是全局短版（字数减 41%）。

小修（都是 S）：把“想每次生效请用全局短版”提到开头；短版补“风险、条件、数字不因压缩而改”；description 补 write-with-judgment 的分工。未做：用户盲评、GPT 复测。

### git-governance 1.1.0 —— 展示

内容扎实，机制与约定分得清。没有做过模型实测。

小修：`SKILL.md:124` 删个人仓库那句（S）；`SKILL.md:114`“沿用最近且占多数”在两者分叉时给不出答案，本仓库正是这种情况（最近 7 条里 6 条是 `release(...)` 式，全历史 81 对 7）（S）；`testt/` 4 处改成中性说法（S）；合并重复命令块（M）。

### grad-companion 插件 —— 展示通用的五个

通用且适合展示：run-provenance、idea-ledger、experiment-design、grad-radar、weekly-brief。过于个人化：thesis-cn（重邮）、career-bridge（具体公司与秋招）。

已确认的脚本缺陷，都在最常用路径上：
- `run-provenance/scripts/table_gen.py:223-224`：caption 第二段不是 f-string，`}}` 原样输出，LaTeX 编不过（已抽查确认）。
- `judge_agreement.py:158-162`：全布尔评分（pass/fail）配对数为 0；`:80` 混合类型抛未捕获异常。
- `grad-radar/scripts/arxiv_html.py:273-275`：符号是数学式的列表项正文被静默丢弃。
- `repro_pack.py`：SKILL.md 给的命令（同时带 `--out` 和 `--json`）会报错。
- `claim_check.py:261`：一个无指标的失败 run 把整条 claim 拖成 pending（设计意图待确认）。
- `radar_config.py`：只含 `thesis_rules` 的配置被判无效。

打包缺口：无 README、LICENSE、插件版本号；8 个技能写 `license: MIT` 但无许可正文；引用三个不存在的技能；所有命令只给 `uv run`，要求 Python ≥3.12。

### presentation-craft 0.4.1 —— 暂缓（升级后再展示）

效果不好的原因已经清楚，主因是技能形态，路线上限是次因：
1. 没有做稿零件。7 个脚本全是检查或样张重建，两次实测模型各自从零写了约 50 KB 的生成代码。
2. 反馈环只量可读性底线，不量构图；模型把字号正好调到警告线。
3. 指导以禁令为主（约 182 处“不要/不能/避免”），几乎没有可照着做的画面。
4. “12 种学术样式”是配色表：`themes.json` 里 12 个主题的字体与字号完全相同，差别只有 7 个色值和一句 recipe。

证据面：只测过 deepseek-flash、一个任务、一个主题，没有无技能对照。内容方法论（story-and-evidence、charts-and-tables、academic-layouts）质量高，`chart-gallery` 是最好的资产。

小修：`references/styles.md:108` 标题字号 30 改 36（S）；默认引擎口径不一（文档写 PptxGenJS，样张与实测全用 python-pptx）（S）；折线页纵轴 0–100 把线挤在顶部（S）；两个 `build_*.py` 缺依赖时 `--help` 直接报错（S）；“试做两页”升级为定妆门禁（M）。

升级方向（二选一）：
- 方向一（推荐）：保留原生 PPTX，亲手做 2–3 套成品级整稿，提炼页骨架与图表零件库，样式砍到 3–4 套真正不同的，加无技能盲评。工作量 L。
- 方向二：新增 HTML 幻灯片轨。观感上限高，但丢可编辑与原生动画。工作量 L–XL。

### docvision 0.5.2 —— 暂缓或仅列名

与宿主能力重叠大：fast 档只是 pypdf 文字层，精读是裁图后交给宿主看，图表解释完全靠宿主视觉。剩下的独特价值是扫描件本地 OCR、带页码坐标的落盘、批量续跑、校正留痕。

证据：276 项单测，但真实任务只跑过 3 次；用户声明的主用途（批量）没测；本机 MinerU 环境缺十几个依赖。

小修：`references/troubleshooting.md:60,115-116,140` 已删云端路线的残留（S）；7 处死代码（S）；`read.py:239` 同页不同块裁图互相覆盖（S）；`evaluation.md` 停在 0.5.0（M）；`SKILL.md:49-64,78-84` 下沉，能减三到四成（M）。

方向：收窄为“批量、可定位、可续跑的 OCR 落盘层”，砍掉单篇阅读指导。展示缺素材，仓库里没有 OCR 前后对照图。

### skill-search 0.3.0 —— 暂缓

逻辑清楚，但 0.1 到 0.3 全是桌面推演，从没做过一次真实检索。`SKILL.md:79` 要求引用数字写明口径和日期，`:68` 自己引了“740K”却没有。小修两处 S；上站前做一次真实检索并留记录（M）。

### course-production（仅 dev，1.1.0-dev.1）—— 不展示

进行中的预发布，不是废弃品。依赖仓库外的私有项目（`../SpecialtyCourses/tools/...`），references 是具体机构课的复盘口吻，与 video-craft 课程轨抢触发。先完成交接里的下一个任务再评估。

---

## 三、建议的处理顺序

1. 三大 craft 的同质化文字修订（表里标 S 的项），随后各做一次题材避开样例的用户盲评。
2. 安全与正确性缺陷：windows-ops 的 cmd 引号与 cookies 输出，grad-companion 的 6 个脚本缺陷。
3. 第二阶段的结构性工作：改名、合并两个写作技能、插件打包入库、清理重复安装、统一依赖说明、私人信息脱敏。
4. presentation-craft 升级、windows-ops 的大工程部分，单独立项。

---

## 四、用户决定与执行方案（2026-12-03 晚）

用户读完上文后的决定。本节取代第三节的顺序。

### 总原则

- 这一轮多数技能只做小修，不追求大幅提升。
- 三个 craft（frontend-craft + product-design、video-craft）允许较大成本，放在最后做，可以大批量用 pi 子进程。
- pi 可用模型：`openai-codex/gpt-6.2-sol`、`openai-codex/gpt-6.2-astra`（已用 `pi --list-models` 确认）。

### 逐项决定

| 对象 | 决定 | 执行方式 |
|---|---|---|
| de-ai-flavor + write-with-judgment | 合并 | 先写清合并规格，再交 opus 子代理或 gpt-6.2-astra |
| dev-kit | 本轮不动 | — |
| grad-companion | 只修缺陷；删除 thesis-cn、career-bridge | gpt-6.2-astra 或 gpt-6.2-sol |
| windows-ops | 目标收窄为“不截图的点击与简单输入”；能做到就留，做不到可舍弃 | 见下方实测 |
| course-production | 暂留在 dev，给别人开发工作流用 | — |
| skill-search | 能达到“找到更优质的技能来用或借鉴”就保留 | 见下方实测 |
| docvision、imagecraft、google-ai-ultra | 合成一个“能力补位”插件：本机或本模型能力不足时，按自己的条件找外部通道（Gemini 订阅、GPT 订阅、图生视频模型、OCR 模型与 API） | 重组为主，小修为辅 |
| 三个 craft | 最后做，允许较大篇幅 | pi 批量生成 + 用户盲评 |

presentation-craft 用户这次没有提，暂按“只做小修、升级另议”处理，待确认。

### 当晚两项实测

**windows-ops 浏览器链路可用。** 用隔离配置目录的无头 Chrome（端口 9333）：
- 本地测试页：`snap` 列出 2 个可操作元素，`fill` 填入中英混合文本，`click` 两次，`text` 读回“你好，刘同学 Test 123（点击 2 次）”，`wait --text` 命中。每步 0.5–1.0 秒，全程无截图。
- 真实网站（cn.bing.com）：导航、识别搜索框、填写并提交、等页面稳定、读回前三条结果标题，全部成功。
- 结束后关闭了自己启动的浏览器进程与 daemon。
- 桌面软件一侧（UIA）本机没有装 agent-desktop，未测；0.1.0 时在旧机上测过资源管理器、设置、WPS、Excel、VS Code。

结论：用户要的简单场景能做到。建议保留并收窄：主路线只留“浏览器与 Electron 走 CDP、原生软件走 UIA、其余走命令行与 COM”，跨 AI 派单降为实验性分册，修掉已确认的缺陷。

**skill-search 的检索命令可用。** `npx skills --help` 与 `npx skills find "frontend design"` 在本机跑通（需要 `--registry https://registry.npmmirror.com` 和 7897 代理），返回 13 条以上带安装量与链接的候选。技能正文里的 `find`、`add`、`--owner` 与当前帮助一致。当前 CLI 还多了 `skills use <package>@<skill>`（不安装、直接生成使用提示），适合“借鉴参考”用途，可补进正文。还差一次由模型按技能完整走完“检索 → 读正文 → 推荐”的实跑。

### 删除两个技能的波及面

thesis-cn 与 career-bridge 只被自身引用。另有两处提到 `thesis_rules` 字段（`grad-radar/SKILL.md:42`、`radar_config.py:174`），是“其他字段原样保留”的兼容说明，可留可删。根 README 没有单列这两个技能。本机已安装的多份副本要同步清理。

### 执行批次

1. **小修与缺陷**：删两个技能；grad-companion 的 6 个脚本缺陷加回归用例；git-governance、readable-reply、skill-search 的小修；windows-ops 收窄并修缺陷；google-ai-ultra 的脚本与文档小修。
2. **结构调整**：合并两个写作技能；三个能力技能重组为插件，同时更新 frontend-craft、video-craft 里对它们的引用。
3. **三个 craft**：先删锚点文字，再用 pi 批量出“无技能 / 现版 / 修订版”三组成品给用户盲评，根据盲评结果补正向机制与完整样例。

工作分支用 dev，每完成并验证一个单元提交一次，最后向 main 同步运行文件；推送等用户开口。

