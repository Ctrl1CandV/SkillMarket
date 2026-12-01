# SkillMarket

存放自己常用的 skill 和 plugin，把项目里的经验整理成可复用的方法，再根据实际使用持续改进。

- [write-with-judgment](write-with-judgment/SKILL.md)：1.2.0，围绕切口进场、展开材料内部关系与真实摩擦、按篇幅配额压透主场景、按文体定温度与事实边界四个动作，指导文章、深度评论、故事叙事、教学讲稿、操作说明、工作汇报与通知邮件的新写、实质改稿及审校诊断；1.2.0 新增动笔前四档温度与 1–2 主场过半篇幅配额（反冷 AI 均温流水账）、提对策“写一条配一坑”、伪具体边界及交稿前 3 秒一票否决区扫雷。
- [de-ai-flavor](de-ai-flavor/SKILL.md)：3.2.0，覆盖虚词外壳与抽象主语、长定语与连接词拐杖、假二分/破折号/加粗卡片碎片、2026 金句中毒与伪具体、节拍器节奏与段尾微闭环、播音员腔与报幕起手、冷 AI 流水账与制作痕迹七类两极 AI 习气清洗；按载体定四档温度，有作者样稿时先抓声线，附 2026 金句长评与反冷 AI 叙事对照范例。
- [readable-reply](readable-reply/SKILL.md)：2.0.0，让任何 Agent 的回复先给答案、删掉铺垫与重复、少用标题加粗，更容易抓住重点；附可粘进全局指令的短版。
- [product-design](product-design/SKILL.md)：0.5.0，为新建产品、整体重设计与核心流程调整建立可执行设计依据；动手前先输出一页式《空间与分视图蓝图》，从六种反 CRUD 空间原型中定好主舞台、顶层 3–4 个视图 Tab 分流、题材心智色卡与推荐厚母本，彻底避免退回“学生管理界面”或单屏堆叠显乱。
- [frontend-craft](frontend-craft/SKILL.md)：2.0.0，覆盖严肃分析平台、物理空间预约、多轨工作台、品牌发布页、3D 展陈与数据新闻的页面设计与精修；内置 7 套经 `pagecheck.mjs` 零告警验收的成品级厚母本（`examples/`，各附 `brief.md` 改装说明）、零依赖题材锁死色卡（`assets/kit/themes.css`）与按容器像素重绘永不缩字的 SVG 图表积木（`assets/kit/charts.js`）、6 个双皮肤局部单招、暗色三大原型与反廉价 AI 科技风七条红线、3D 空间工艺指南及 12 个当代标杆实测索引；提供面向多模态宿主的实机看图闭环（`pagecheck.mjs` 新增暗色霓虹发光检测）与面向 Claude 桌面端/纯文本弱模型的 8 条纯代码数字硬栅栏，实测纯文本 DeepSeek/Qwen 亦可稳定一次产出高完成度页面。
- [grad-companion](plugins/grad-companion-plugin/)：辅助读研期间的论文阅读、研究记录、实验积累与阶段复盘；新增 [experiment-design](plugins/grad-companion-plugin/skills/experiment-design/SKILL.md)，把研究想法转成可执行、有判别力的实验计划。
- [dev-kit](plugins/dev-kit-plugin/)：0.3.0，面向现代强模型与多宿主的轻量开发技能组，定位为“人机协作的契约与验真层”。[dev-kickoff](plugins/dev-kit-plugin/skills/dev-kickoff/SKILL.md) 开工前查清事实、按决定树追问六个方面（含高风险不降级与中大型轻量反例自查），写成确认单并附长任务短交接模板；[dev-acceptance](plugins/dev-kit-plugin/skills/dev-acceptance/SKILL.md) 做完后开发者先自测，再交给干净上下文的独立审查者逐条验收并附证据层级，内置不可信数据边界、失败熔断（2 次切 `diagnose`、3 轮交用户拍板）与路线退回分流，按完整功能提交。中间按需配 `tdd`、`codebase-design`（取自 mattpocock/skills）、`diagnose` 排错和 `code-reviewer` 代码审查；插件 [README](plugins/dev-kit-plugin/README.md) 附可粘进各宿主全局指令的极简短版；product-design 与四个 craft 技能会先读确认单。已完全替代并归档原 `agent-parliament` 插件。
- [skill-search](skill-search/SKILL.md)：0.3.0，针对明确的技能搜索请求或复杂项目中的能力缺口，寻找能直接使用、或开发时值得借鉴的技能；检查已有能力、读候选正文、分清指标口径与许可，找不到就停止。
- [docvision](docvision/SKILL.md)：0.5.2，数字 PDF 批量筛读与本地 OCR，筛读时会提示页面上看不见的文字；疑难区域按需用 PaddleOCR API 对照纠错，图表与架构图实际看图。保留原稿和有依据的校正，支持云任务续接、文献搬家、环境验收与回退。
- [imagecraft](imagecraft/SKILL.md)：0.3.4，辅助型生图：文章配图、页面方案比较、无字素材，也为没有生图能力的宿主补上出图链路。首次使用先判断本机硬件（能分清“没有显卡”和“显卡被沙箱挡住”）并复用现有 ComfyUI，显卡正被别的任务占用时不提交：FLUX.2 klein 默认用于极速素材与参考编辑，Z-Image Turbo 可选用于短中文标题；本机不合适时用官方 Codex 订阅脚本出图（需授权，一次一张）。内容要精确或还要反复修改时改用 HTML/SVG/TikZ。固定权重来源与哈希，实际看图验收，产物放项目 `.imagecraft/` 便于清理。
- [course-production](course-production/SKILL.md)：面向考研专业课的 AI 讲解视频。含单课生产单、土木／物理／408 试讲小样、口播与批注工具；课件和试卷按需制作。开发范围与验证见[本轮交接](maintenance/course-production/AI讲解视频开发交接.md)。
- [presentation-craft](presentation-craft/SKILL.md)：0.4.1，面向论文组会与实验进展，提供 12 种学术样式、科研页型、数据图表选型与表格展示规则及样张；用免费本地工具生成 PPTX 与基本点击动画，检查实际导出与放映。结构审查会标出字号过小、标题不到正文两倍和中文未标语言的页面，渲染脚本从实际导出里找出行首标点、拆开的词等断行问题；缺渲染器时只做一次常规安装尝试，装不了就如实说明未验证。
- [video-craft](video-craft/SKILL.md)：1.1.3，用代码做出能直接发布的硬核课程与考研讲题、定量科普、软件演示与产品宣传、歌曲 MV、电影感短片与片头。入口先做本机显卡负载与代码表达边界双重预判，再按「课程与讲题轨」与「宣传与视听轨」隔离体裁话术、共享底层工艺：讲题轨采用「硬工程底线 + 上游导演构思三问 + 无风格工具底座 + 开放多向启发」四层设计（避免绑定固定版式或模板色号），提供离线 MathJax v3 SVG 子项弧线公式变形、语义配色自适应 `resolveTheme`（内置讲义白/暖纸/蓝图/黑板/深空五套起手参考，支持任意自定义主题）、词级时间线、分幕清场序列器与按需选用的几何/物理/离散模具（`kit/lesson.js`），配固定音色神经旁白（`narrate.py` 内置口语流畅度检查，保留短设问与长推演节奏自由并拦截蹦词电报腔与提纲报幕；显卡高占用时支持 CPU 本地克隆或轻量回退）、事件微音效与软字幕轨；视听轨提供分层光影着色器、版面动态零件（`kit/graphic.js`）与歌曲拍点歌词地图；支持 `--draft` 快渲预览、`boardcheck.mjs` 无偏置碰撞/堆积/卡片碎片化检测及分模式镜头表审查。附十三个可运行工程和三条[离线有声参考片](video-craft/examples/screening.html)。
- [git-governance](git-governance/SKILL.md)：1.1.0，按项目需要选择 Git 工作流，管理分支、文件入库与本地保留、提交、协作、发布和安全清理；提交前按固定清单列出每个路径的去向，无仓库约定时用个人默认提交写法；区分 Git 机制、团队约定与发布清单。
- [windows-ops](windows-ops/SKILL.md)：0.2.0，让 Harness 在 Windows 上直接操控浏览器、桌面软件、其他 AI 客户端/CLI 与系统基础设施。先走 `preflight.mjs` 环境自检，再按五级路由执行：命令行与统一 UTF-8 JSON 基础设施脚本（`win.mjs` 管窗口、多屏 DPI、剪贴板、端口进程、回收站与 WPS COM）、双轨浏览器与 Electron CDP（内置零依赖 Node 22+ `cdp.mjs` 常驻 Named Pipe daemon 直连已登录 Chrome/Edge 及 Electron 应用 + `agent-browser` 隔离会话）、跨 AI 软件任务分发（`ai-dispatch.mjs` 支持 `claude`/`codex`/`pi` 默认只读后台派单与桌面 Electron AI 客户端带任务单/CDP 启动）、COM 后台读写，最后才用 `agent-desktop`（`batch`/`--wait-for`/`--skeleton`）或截图兜底；主入口瘦身并拆出四份按需参考分册。

main 分支保留技能、插件及 README；技能与插件目录只放运行所需的入口、参考、脚本和模板。dev 分支另保留测试记录、优化文档和历史版本，统一放在 `maintenance/` 目录（按技能/插件分文件夹）；两个页面样例（晚间电台、街角植物志）在 dev 分支 `maintenance/frontend-craft/evals/`。对已有技能逐个优化的计划、现状和交接说明在 dev 分支 `maintenance/optimization/HANDOFF.md`。

私人资料、真实配置、凭据与一次性测试草稿不提交到任何分支。向 main 整合时只选运行资源与索引变更，先核对完整文件清单，避免把 dev 的 maintenance 一并带入；提交说明写清具体技能、实际变化与必要验证。
