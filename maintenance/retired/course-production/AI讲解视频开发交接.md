# 下一位从哪一题接手

这次交接以 AI 讲解视频为主。课程规范、授课平台和每门课的附属材料还未确定。先拿一道题走通“学生先判断 → 老师给出依据 → 画面揭晓 → 换条件再做”，再据实决定是否值得做一整套 PPT、讲义或题库。旧机构简洁的 PPT 可用来研究怎么控制揭晓顺序，新课程可以重新选择版式和画面。

从[技能入口](skill/SKILL.md)复制[单课生产单](skill/assets/一课生产单.md)。本分支包含上一轮的[完整复盘](802课程项目复盘.md)、[课程与命题案例](课程与命题案例.md)和[已验证的滚动讲义样片](环境传感器-自备WAV桥接样片.mp4)。样片里的系统中文声音用来检验声画接合，主讲音色需另外定样。

## 三轮调优留下了什么

| 起因 | 已经可以用什么 | 接手时怎样验 |
| --- | --- | --- |
| 课件与试卷的固定目录容易让新课先做 PPT，再找需要讲的东西 | 按判断选动态图、可编辑课件或滚动讲义。简支梁用力臂解释反力，简谐运动用同位置的两条切线分清速度，直接映射 Cache 用第三次访问后的一行内容解释缺失。[原创试讲片段](skill/references/跨学科讲题小样.md) | 独立解原题和变式。暂停在揭晓前，让人指出已知条件、当前状态和下一步。 |
| 讲义解析和动态视频用不同配音输入，手工转抄容易念出批注 | `parse_lecture.py --video-cues` 可从标记讲稿额外导出只含段号与台词的 `cues.json`。纸面动作留在 `script.json`，场景按自己的对象和配音时点实现。已有的新场景可直接写 cue。[操作与字段](skill/references/视频制作与听审.md) | 从同一份稿分别跑旧入口和新开关，核对口播与批注。增删段落后，按实际文字重对已有声音和场景。 |
| 工程或物理单位容易读成字母、乘号或除号 | 讲稿工具对明确数量和部分常用单位作有限转换。歧义记号在教师句子里写明含义，屏幕按学科习惯保留正式记号。[有覆盖的单位和例外](skill/references/讲稿与画面工具.md) | 先运行 `python -B maintenance/retired/course-production/check_stem_speech.py`，再用目标音色听本题最易错的量。 |

讲稿润色使用 [de-ai-flavor](../../../de-ai-flavor/SKILL.md)。主讲确认其早期开发借鉴了 802 文稿经验，后续优化另行开展。动态图走 [video-craft 课程轨](../../../video-craft/references/course-and-stem.md)。如需可编辑 PPT，再用 [presentation-craft](../../../presentation-craft/SKILL.md) 安排图、公式和逐击出现。开发分支的 video-craft 为 1.2.0，主讲提供的安装版为 1.1.3；本轮所用的讲题指南、配音入口、渲染入口和版面检查脚本两版相同。

## 验证记录及入口

在 SkillMarket 的仓库根目录运行，下面两次解析分别使用新的空目录。PDF 步骤需要 PyMuPDF，场景版面检查需要 Node、Playwright 和可启动的浏览器。

```powershell
python -B maintenance/retired/course-production/check_video_cues.py
python -B maintenance/retired/course-production/check_stem_speech.py
python -B maintenance/retired/course-production/skill/scripts/parse_lecture.py maintenance/retired/course-production/skill/assets/worked-example.md work-paper
python -B maintenance/retired/course-production/skill/scripts/export_pdf.py maintenance/retired/course-production/skill/assets/worked-example.pdf work-paper
python -B maintenance/retired/course-production/skill/scripts/parse_lecture.py maintenance/retired/course-production/skill/assets/worked-example.md work-dynamic --video-cues
node video-craft/kit/doctor.mjs
node video-craft/kit/boardcheck.mjs video-craft/examples/stem-lesson/index.html --every 3
```

- 原创传感器稿的两段台词进入了 dev 的真实 `narrate.read_cues`，通过中文课程口播检查。带开关和不带开关的 `script.json`、人工核对稿、PDF 定位与页面图逐一比较一致。负例也覆盖了跳过不口播节、末尾没有台词、禁止覆盖非空目录，以及点击、划线和停顿指令不混入台词。
- 既有斜拉极值场景每 3 秒采样，共 13 帧。版面检查报 0 个结构错误、2 个低密度提示。实际查看了 18.4 秒和 21.4 秒的 1080p 静帧，受力图及其标签可读，后一帧开始拼接分力。右侧留白给后续全反力作图。这里验证的是场景入口和画面，两帧不能证明逐词同步或声音自然。
- 三个新例题已经核过数值和离散状态，当前交付是可试讲脚本与画面说明。上一次 30.87 秒传感器视频走的是滚动讲义路线。把 PDF 批注坐标带入新的动态图、跨学科成片与学生试讲，都还需要实际制作或试用。

## 下一轮的最小开发任务

先挑[简谐运动那一题](skill/references/跨学科讲题小样.md)。做一个只有“同一位置，两次经过”的有声镜头。让轨道上的小球和位移曲线共用同一组参数；到第 1 秒、第 5 秒时均落在 +2 cm，切线斜率异号，加速度两次向左。题中的秒数属于运动时间，镜头播放可以暂停，二者单独记录。确认学生看清了两个时刻，再出速度、加速度箭头；口播、箭头名称和正方向逐项对照。保留课题数据、场景源、配音清单与一次有声预览，交给另一人用“最右端速度为零时，加速度指哪边”复核。

这段试过，再决定是否扩展第二题或制作可编辑 PPT。要做成套试卷时启用命题与核答流程。批量合成前优先补缺段、错用旧声的测试；完整打包和发布由后续开发者完成后交主讲确认。旧 WAV 桥接另需有权访问的 802 渲染器及 NVENC；本技能的讲稿解析和 PDF 定位可以独立使用。原生动态图路线使用本仓库内与 course-production 并列的 video-craft 技能和它的依赖，也可以在没有 802 仓库的机器上开始。
