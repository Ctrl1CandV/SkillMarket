# 中文讲解视频采集笔记

收录 46 条 B 站中文作品，全部为 `lesson`：动画科普、实物实验、地理与人文解说，以及高中和考研讲题。播放与收藏按 2026-11-29 核对时的稿件快照记录。数字用于说明传播或收藏规模，不是对内容准确性的背书。

## 找片与核对来源

| 来源 | 用法 |
| --- | --- |
| [B站「入站必刷」](https://www.bilibili.com/v/popular/history) · [官方榜单数据页](https://api.bilibili.com/x/web-interface/popular/precious?page_size=100&page=1) | 核到何同学的 5G、麦金塔两条以及罗翔的读书一条，逐条回原稿件页看播放器与数据。 |
| [B站「知识」排行榜](https://www.bilibili.com/v/popular/rank/knowledge) · [官方榜单数据页](https://api.bilibili.com/x/web-interface/ranking/v2?rid=36&type=all) | 发现《大气压强》《秦汉纹样》、一数的解三角形以及多个人文和工程解说。不同入口、访问时刻的返回名单可能不同；JSONL 如注明名次，指稿件页显示的**历史最高全站名次**，不是知识区即时排名。 |
| [B站「每周必看」](https://www.bilibili.com/v/popular/weekly) | 检查了入口，但未把当期浏览结果归给未逐项对上的作品，也不以频道入榜代替作品入榜。 |
| B站视频搜索：[考研数学·武忠祥](https://search.bilibili.com/video?keyword=%E8%80%83%E7%A0%94%E6%95%B0%E5%AD%A6%20%E6%AD%A6%E5%BF%A0%E7%A5%A5&order=click)、[宋浩·线性代数](https://search.bilibili.com/video?keyword=%E5%AE%8B%E6%B5%A9%20%E7%BA%BF%E6%80%A7%E4%BB%A3%E6%95%B0&order=click)、[高中物理实验](https://search.bilibili.com/video?keyword=%E9%AB%98%E4%B8%AD%E7%89%A9%E7%90%86%20%E5%AE%9E%E9%AA%8C&order=click)、[柴知道](https://search.bilibili.com/video?keyword=%E6%9F%B4%E7%9F%A5%E9%81%93&order=click) 等 | 按播放找候选，再以每条 `watch_url` 对应的投稿页核对标题、作者、年份、时长、播放及收藏；搜索页不是认可证据。未把回形针的讨论、致敬或搬运当成作者原稿；本批没有纳入未逐项对上的抖音、视频号或其他平台链接。 |

- `verified: true` 表示未登录在浏览器逐条打开并核对了公开稿件页、记录的证据链接，以及可播放的片段。不表示完整看过每套课程或核实了视频内的所有主张。
- 主要对照开头与早期讲解画面，部分补看后续镜头与其他分 P。时间为分 P 内的近似播放位置；分 P 作品的 `length_s`、播放和收藏是整条稿件的口径。`why` 里的配合与节奏判断主要来自可见字幕、笔迹和画面状态，未逐字转录音轨或测语速。没有核到可单独引用的幕后资料，不用搜索结果或原视频填充 `breakdowns`。
- 本批仅保存文字和链接；未登录、未提交表单、未下载视频。

## 反复出现、可迁移的做法

1. **先给观众能自己判断的东西，再给概念。** 毕导的[蓝莓](https://www.bilibili.com/video/BV1mT421Y7mE/)先让观众从暖色果蔬里想一种蓝色，才把蓝莓摆上讲桌；何同学的[5G](https://www.bilibili.com/video/BV1f4411M7QC/)从报道转到校门现场和可见的手机测试界面。自己做时，可把脚本开头的背景陈述改成“一张画面＋一个待验证的问题”。
2. **原图不动，把解答分次写上去。** [一数·解三角形](https://www.bilibili.com/video/BV1GXZAY7EWe/)让几种角形共享底线，后续在原图补色；[光电效应实验电路](https://www.bilibili.com/video/BV1nK4y1t7Zn/)把红色指示叠到原电路。做网页课件时分设题面、结构图和批注轨，暂停时仍能同时看到已知条件和推导。
3. **字幕、大字、资料标签别抢同一个位置。** 毕导的[不可证明](https://www.bilibili.com/video/BV19u4y1D7GT/)用中央大字落关键词、下沿放短字幕；[古画细读](https://www.bilibili.com/video/BV1DuQtYwEG3/)又加了黄色资料层，节奏能分清，但缩到手机上内容偏密。三层分别定字号和停留时长；对手机先砍资料字数，而不是缩小所有字。
4. **用出镜动作替代无谓剪切。** 李永乐的[四维空间](https://www.bilibili.com/video/BV1zs41177ku/)从面对观众到侧身写黑板，[薛定谔的猫](https://www.bilibili.com/video/BV1Ks411L7Mi/)转为直接指圈图。机位与字幕基线都可以不动，让“转身—落笔—指位置”本身标出讲解阶段。
5. **公式课要拆页，但读题位置要固定。** [陈汉·严选题](https://www.bilibili.com/video/BV1QTm1BwE1W/)用题号拆分 P，题面钉在上方；[宋浩·线代450题](https://www.bilibili.com/video/BV13vSuYyEjT/)在原题下重写正在算的行列式，右下再留教师位。给观众一键跳题的同时，不让每次回看来回找标题或公式。
6. **竖屏优先用纵轴与颜色，不缩小横版图。** [燎结构的桥墩](https://www.bilibili.com/video/BV1AoZbY6EmW/)以红、黄分构件，字幕就排模型下方；[秦汉纹样](https://www.bilibili.com/video/BV1eXo9YxEEC/)将纸币上下摆，继续讲时让一个纹样占满宽度。先用手机宽度看模型与纹样轮廓能否辨识，再决定要不要加标注。
7. **从概念切到案例时保留一个视觉符号。** [大气压强](https://www.bilibili.com/video/BV1uFZBY6EzZ/)把活塞里的灰色粒子带进喝饮料的场景；[柴知道·乱码](https://www.bilibili.com/video/BV1cB4y177QR/)从手机换成旧屏幕，但仍让异常字符担当主角。例子可以换，负责指代原理的图标或字形不要同步换掉。
8. **尺度换了，给读者留一个稳定的阅读锚。** 星球研究所的[山地造桥](https://www.bilibili.com/video/BV1fXnXzJETg/)从部件近景拉到跨谷景，下沿留给字幕；小约翰的[苏联为何强大](https://www.bilibili.com/video/BV11i4y1L7QQ/)从旧电视框换到旗帜，短字幕仍贴底。转场可以跨度很大，但口播文字不必跟画面一起换位置。
9. **把不同证据分给不同画面。** [队友去质器·日本世博会](https://www.bilibili.com/video/BV1EPZEYKEvW/)在现场镜头报尺寸，另用一张新闻画面给出处；[小Lin说·贸易逆差](https://www.bilibili.com/video/BV1Pho9YrEre/)用真人抛问题，换到加拿大城市资料时先上旗帜。拍一条知识视频时，可逐段问“这帧是给地点、尺寸还是出处”，让观众一次只找一类信息。
