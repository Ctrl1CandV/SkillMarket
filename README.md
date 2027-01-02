# SkillMarket

存放自己常用的 skill 和 plugin，把项目里的经验整理成可复用的方法，再根据实际使用持续改进。

## 做成品

- [frontend-craft](frontend-craft/SKILL.md) 3.3.0：设计、改版或精修网页与界面。先把这一页的主意写下来，把核心对象单独做到位，再做两版首屏（自己的一版和随机抽一个形式方向的一版）看截图选更好的，做完整页后看图批评并升级一轮。带 16 张形式方向牌、开源部件秒级查源与复查机制（`ref.mjs` + `reuse.md`）、6 个可借的局部做法和页面检查脚本。
- [product-design](product-design/SKILL.md) 0.7.2：新建产品、整体重设计或调整核心流程前，理清用户任务和核心对象，定下体验命题和关键取舍，写成一页设计简报交给 frontend-craft 落地。
- [video-craft](video-craft/SKILL.md) 2.1.2：用代码做能直接发布的视频，包括讲题与课程、科普与数据故事、软件演示与产品宣传、MV 和短片。先写下片子赖以成立的那一个画面，再做两版定妆帧（自己的一版和随机抽一个画面方向的一版）看图选更好的。带公式变形、三维场景（支持 `loadGLB` 直连 `meshcraft` 轻量 3D 资产与 Cycles 母带）、旁白与配乐合成，以及版面、镜头和混音的自动检查。
- [presentation-craft](presentation-craft/SKILL.md) 2.0.0：面向严肃知识分享（论文组会、实验进展、开题/学位答辩、顶会 Oral、技术架构与课程教学）的高水准现场汇报幻灯片。坚持去网页化画廊/编辑/剧场极简主义（50%–70% 留白、一页一焦点、5×–8× 排印级差、开放画布图表与 Booktabs 三线表、纯哑光暗场转折与零文字摄影底幕）；先定命题与关键取舍（`brief.py`）、单做核心视觉对象（`object_check.py`）、再经 10 张高定方向牌做 A/B 选型（`draw_direction.py` + `compare_pilots.py`）；通过混合分层编译（`html_to_pptx.mjs`）与 Python 零件库（`slidekit.py`）输出轻量且 100% 原生可编辑 PPTX（JPEG 实景底幕、逐形状中英双脚本、原生左/中/右 OMML 公式、VF 净化双嵌 SVG、分步动画与 Morph 转场），最后经结构体检、真实办公软件导出渲染、8 问看图批评与证据链闭环核验（`finalize.py`）。

## 写文字

- [de-ai-flavor](de-ai-flavor/SKILL.md) 4.0.0：撰写、改写、润色或诊断中文文稿，让它事实准确、逻辑清楚、读着自然。原 write-with-judgment 已并入。
- [readable-reply](readable-reply/SKILL.md) 3.1.0：纯文本、零文件副作用的对话与汇报纪律。单轮先给答案、删铺垫与重复；多步长任务默认静默调工具，仅按认知转折（推翻假设、发现隐患、阶段切换、高危分歧）做 2–4 句中期汇报，终局按决策优先级分层收口并附改动或依据索引；附 279 字两段式全局指令短版。

## 开发流程

- [dev-kit](plugins/dev-kit-plugin/) 0.3.1：开工前把需求问清并写成确认单（dev-kickoff），做完后自测并交给没参与开发的审查者逐条验收（dev-acceptance）；中间按需用 tdd、codebase-design、diagnose、code-reviewer。
- [git-governance](git-governance/SKILL.md) 1.1.1：按项目现状选择 Git 工作流，管理分支、文件入库、提交、同步与清理；提交前列出每个路径的去向。
- [runner-team](runner-team/SKILL.md) 0.5.0（实验性）：用 Runner 为一个项目搭建多模型 AI 团队。开发者是主体，拿到目标、标杆和底线，做法自己定；统筹者当“二把手”，找路、分阶段、配资源；调研者常驻，负责一切要大量采集和筛选信息的事；审查者在并入主线前把关，并给第二视角和红方看法；短活交给用完就销毁的机动手。项目没理清先用 dev-kickoff 问清；每个槽位钉死运行时、模型与思考强度；团队先汇报，使用者下令才开工；之后按目标推进，只在有完整成果、碰红线、换阶段、改终点时找使用者。附整队换班脚本 `shift_team.py` 和只读体检脚本 `team_stats.py`。

## 能力补位

- [gemini-web-hub](plugins/gemini-web-hub/README.md) 0.1.3：面向 Antigravity、Claude Code、Cursor、Pi 及任意 MCP 宿主的跨平台 Gemini 网页端能力枢纽（CLI：`guh`，原 `gemini-ultra-harness`）。复用用户已订阅的 Gemini 网页端权益（Pro / Ultra 均可用；Carbon 需 Ultra），提供 Helium / Neon / Carbon 深度思考与审计、真正的网页端 **Deep Research**（自动绕过底层桥静默降级、生成并确认研究计划与云端长报告，支持 `helium`/`neon`/`carbon` 档位与 `fast_search` 快搜模式）、**历史会话零标签页列表/阅读与指定会话续聊（`guh_conversations` / `guh_consult(conversationId)` / `guh chats`）**、**零 API 费用的网页端生图/改图（`guh_generate_image` / `guh image`）**、零 Token 损耗本地打包与 DLP 脱敏，以及长短双轨记忆与 Chrome MV3 同源 NotebookLM 自动建本/断点上传/原子替换旧快照；内置 MCP 启动异步预拉起、跨进程启动锁与跨平台系统登录自启（`guh autostart`）。
- [capability-kit](plugins/capability-kit-plugin/) 0.2.3（实验性）：当前模型或本机做不到一件事时，借外部订阅、API、本机开源模型和纯 Rust 轻量引擎补上。
  - capability-route：盘点手上有什么（Gemini 赠金、GPT 订阅、本机显卡、OCR 额度、Colab、Rust 轻量 3D），按情况选方案；Gemini key 可在用户目录配置一次，跨项目按编号选择。
  - docvision：读 PDF、扫描件和截图里的文字、公式、表格与图。
  - imagecraft：生成图片，本机 ComfyUI、GPT 订阅、Gemini 三条通道。
  - meshcraft：用纯 Rust 无头三件套（Sculta + Hullyeah + BoneDry）快速完成 3D 建模、自动展 UV 烘焙 AO、3D/2D 机构与骨骼动画、工程三视图与 CAD 导出。
  - clipgen：用视频生成模型出片段素材。
  - soundgen：配乐、旁白语音、音视频转文字。
  - gpu-borrow：本机没有显卡、显存不够或只能降级时，把训练、推理、渲染和批处理放到 Colab 的 GPU 上跑，并查计算单元余额。
- [windows-ops](windows-ops/SKILL.md) 0.2.1（实验性）：在 Windows 上不靠截图识别，直接在浏览器和桌面软件里点击和简单输入；也管理窗口、剪贴板和文档，并给其他 AI 命令行或客户端派任务。
- [skill-search](skill-search/SKILL.md) 0.3.1（实验性）：需要找现成技能来用，或想参考别人同类技能的做法时，检索、读正文、核对来源后再推荐。

## 读研

- [grad-companion](plugins/grad-companion-plugin/) 0.6.0：找论文与读论文（grad-radar）、实验设计（experiment-design）、实验与论断的溯源（run-provenance）、选题台账（idea-ledger）、投稿前核对（submission-gate）、周报（weekly-brief）。

## 仓库约定

main 分支只放技能、插件和本说明；技能目录里只有运行需要的入口、参考、脚本和模板。dev 分支另有 `maintenance/`，按技能分文件夹存放测试记录、修订报告和历史版本。为他人开发的 `course-production`（考研专业课讲解视频的生产流程）只留在 `maintenance/retired/course-production/skill/`，不作为本仓库的技能发布。

标“实验性”的还没有让模型完整实测过一次真实任务；标“暂停维护”的可以用，但近期不再更新。

私人资料、真实配置和凭据不提交到任何分支。往 main 整合时只带运行文件，先核对完整文件清单。
