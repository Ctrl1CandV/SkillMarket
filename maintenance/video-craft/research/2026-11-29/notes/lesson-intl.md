# 国际讲解视频｜采集笔记

## 核对口径

共收录 49 部，均可从发布方、制作方或作者的 YouTube 页面公开打开；其中 15 部另有奖项、长名单、策展或档案收录记录。用未登录的浏览器逐条核对标题、发布频道、时长和播放状态；播放量取 2026-11-29 查阅快照，之后会变化，也不是获奖或评审背书。年份优先用可核对的原作年份，例如《Powers of Ten》是 1977 年原作，不按上传时间算。

`verified` 指观看链接和认可证据已打开并核对，不代表逐帧审看。镜头笔记结合官方课程图解、案例页、简介和章节整理；标注的时间点取自可核对的章节，不把其余开头分析硬套成精确的前十秒。未登录、未下载视频。伦敦项目只列长名单；Gross Science 三部是同一获奖参赛组里的作品，不是三座单片奖。

## 主要来源

- **The Webby Awards**：[Vox 转描讲解](https://winners.webbyawards.com/2020/video-film/general-video-film/how-to-explainer-diy/128836/the-trick-that-made-animation-realistic)、[Stanford 归责研究](https://winners.webbyawards.com/2023/video/general-video/how-to-explainer-diy/249358/quick-study-whos-to-blame)，均按单片的 How-To, Explainer & DIY 获奖记录入库。
- **AAAS Kavli 科学新闻奖**：[BBC 树木动画银奖](https://sjawards.aaas.org/awards/recipients/jennifer-green-2164)、[2016 儿童科学新闻金奖与三部参赛作品](https://sjawards.aaas.org/awards/field_award_category/childrens-science-news-1/field_award_year/2016-84)。
- **Information is Beautiful Awards**：[太阳系动画](https://www.informationisbeautifulawards.com/showcase/148-the-solar-system-our-home-in-space)、[二战伤亡片](https://www.informationisbeautifulawards.com/showcase/773-the-fallen-of-ww2)、[气候不确定性](https://www.informationisbeautifulawards.com/showcase/5495-degrees-of-uncertainty)、[BBC DNA](https://www.informationisbeautifulawards.com/showcase/346-bbc-knowledge-dna-explainer)、[全球树木数量](https://www.informationisbeautifulawards.com/showcase/772-how-many-trees-are-there-in-the-world)、[伦敦疫情数据电影](https://www.informationisbeautifulawards.com/showcase/5593-london-under-the-microscope)。
- **策展、档案和制作资料**：[TED-Ed Best of Web 地图投影](https://ed.ted.com/best_of_web/uTE96JbJ)、[Eames Office 作品档案](https://www.eamesoffice.com/the-work/powers-of-ten/)、[零的故事制片笔记](https://edprosser.com/blog/2016/07/01/video-the-story-of-zero)及 [Aeon 策展](https://aeon.co/videos/a-history-of-nothing-how-zero-went-from-nil-to-something)、[D&AD 的 DNA 奖项](https://www.dandad.org/work/d-ad-awards-archive/dna-explainer-animation)及 [Territory 的制作案例](https://territorystudio.com/project/bbc-knowledge/)。
- **课程与原始资料**：[3Blue1Brown 傅里叶图解](https://www.3blue1brown.com/lessons/fourier-transforms/)、[TED-Ed 过桥谜题](https://ed.ted.com/lessons/can-you-solve-the-bridge-riddle-alex-gendler)、[MinuteLabs 演化模拟](https://labs.minutelabs.io/evolution-simulator)、[Quanta 数学人物报道](https://www.quantamagazine.org/videos/the-17-year-old-student-who-solved-a-major-math-mystery/)、[Nature 全球森林密度研究](https://www.nature.com/articles/nature14967)。每部的官方播放页、其余课程或制作页见 `works.jsonl`。

## 八种可迁移的做法

1. **先亮出反常现象，再给术语。** Vox 的地图片让剪开的地球仪先说明为什么难以摊平；TED-Ed 的过桥谜题先让拉杆失误造成逃生困局，桥的限制因此不是突然冒出的规则。脚本开头先写观众能指给别人看的矛盾，再决定必须解释哪个概念。`vox-world-maps`、`teded-bridge-riddle`
2. **指定一个贯穿全片的物件，并把它做成状态指针。** 过桥谜题只移人和灯，到了对岸才更新时间；WSJ 的当日达用包裹串起拣货、输送和装车。画分镜时把同一物件保留在每步，让它的位置解释进度。`teded-bridge-riddle`、`wsj-amazon-same-day`
3. **换映射，不换参照物。** 线性变换里静止底网格托住会剪切的活动网格；地图片反复展示同一批地理对象；贝叶斯讲解把分母改圈在同一个总体上。沟通两个状态时，把不变层做成始终可见的参照。`3b1b-linear-transformations`、`vox-world-maps`、`veritasium-bayesian-trap`
4. **用固定读法跨越多个数量级。** 《Powers of Ten》把十倍距离绑定固定节拍；ScienceClic 拉远后按相反顺序回到地球；Halloran 用等单位的小人累加，用拉镜头而非重画单位揭示异常高的列。跳尺度前先让观众学会读尺，再保留重叠区域或一个熟悉锚点。`eames-powers-of-ten`、`scienceclic-observable-universe`、`halloran-fallen-ww2`
5. **先演示一个小样本，再展示系统统计。** Primer 先演一只生物找食物，再汇总多代特征；Collatz 先跟一条轨迹，再把多个起点叠成分支。单次示范和统计图共用颜色或索引，协助观众追溯总体结果是怎么来的。`primer-natural-selection`、`veritasium-collatz`
6. **把不可见的量绑定到可追踪的运动。** 傅里叶片固定追踪绕线质心，缠绕速度和偏移构成一条可见关系；BBC 在同一个地下剖面里沿根与真菌网络移动信号。先决定什么在动、什么始终不动，再加公式或标签。`3b1b-fourier-transform`、`bbc-trees-talk`
7. **编码的不只是数据，还有数据的地位。** Halloran 把重建、观测和投影区分开，伦敦疫情影片把病例、出行和死亡分给不同的形、运动和声音。先列变量与证据类型，再为每项指定编码；新变量加独立层，不夺用已有的图例。`halloran-degrees-of-uncertainty`、`london-under-the-microscope`
8. **以可检验的结果收尾，而不只是重念标题。** 《To Scale》在日出时拿实物太阳校验模型视大小；Nature 在样地和密度模型之后才给回开头问的总数，并保留估算性质。结尾尽量回到同一件物体或同一个问题，让观众看到前文提供了哪条新证据。`to-scale-solar-system`、`nature-world-tree-count`
