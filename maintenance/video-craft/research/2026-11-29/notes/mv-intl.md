# 国际音乐录影带采集笔记

## 范围与核对口径

收录 52 部国际 MV。重心是动画、图形与字体、连续运镜，以及用少量场景或单一规则撑起整首歌的作品。《Until The Quiet Comes》虽以短片发行，但由唱片方作为 Flying Lotus 的专辑配乐影像发布，放进来对照研究多曲段落如何共用一套视觉语言。

`verified: true` 指逐条打开了观看和证据链接：在未登录的浏览器里读取各官方 YouTube 观看页，核对上传方、标题、片长和公开播放状态；另打开所用奖项、榜单、行业报道或策展页面，核对对应作品。没有把搜索摘要当作证据，也没有下载视频或大文件。片长取所链接版本，可能包括片头、字幕或片尾；播放量为核对时向下取整的下限，不是实时值。`why` 中的声画对应是供练习的分析读法，不等于制作方确认过的逐拍时间码；本轮也不声称逐帧精看。`code_reproducible` 评估用网页技术重做**核心做法**的难度，而非复制原片资产或达到同等制作规格。

## 用过的榜单、奖项和资料

| 来源 | 用途 |
| --- | --- |
| UK Music Video Awards 官方档案：[2016](https://www.ukmva.com/42-2016)、[2019](https://www.ukmva.com/142-2019)、[2023](https://awards.ukmva.com/years/2023)、[2024](https://awards.ukmva.com/years/2024) | 核对《Wide Open》《Witch Doctor》《Gosh》《cellophane》《Someday》《Infinity Repeating》《LOST!》等的获奖与制作署名；《Can’t Go Back》只记入围。Coldplay 认的是 Raman Djafari 的动画版，不是同歌的真人版。 |
| Recording Academy：[2007 最佳短篇 MV](https://www.grammy.com/awards/categories/best-short-form-music-video/2007/)、[2019 最佳 MV](https://www.grammy.com/awards/categories/best-music-video/2019/)、[《House of Cards》提名档案](https://www.grammy.com/songs/house-of-cards/) | 区分《Here It Goes Again》《This Is America》获奖和《House of Cards》入围。 |
| MTV VMA：[历年年度视频奖汇总](https://www.yahoo.com/entertainment/watch-every-mtv-vmas-winner-220046115.html)、[2002 年获奖名单](https://www.hollywood.com/tv/mtv-2002-video-music-awards-winners-list-57180563)、[Peter Gabriel 官网发行档案](https://www.petergabriel.com/release/sledgehammer/) | 核对《Virtual Insanity》《Tonight, Tonight》《Fell in Love with a Girl》《Sledgehammer》的奖项。 |
| Pitchfork：[2018 年度榜](https://pitchfork.com/features/lists-and-guides/the-best-music-videos-of-2018/)、[1990 年代榜第 2 页](https://pitchfork.com/features/lists-and-guides/7849-the-top-50-music-videos-of-the-1990s/?page=2)；Rolling Stone：[历代百佳](https://www.rollingstone.com/music/music-lists/best-music-videos-1194411/) | 分别核对《MALAMENTE》《FUN!》《Nobody》《oh baby》等、《Sugar Water》，以及《Once in a Lifetime》《Coffee & TV》《Just》等。 |
| [Vimeo Staff Picks](https://vimeo.com/channels/staffpicks/133697756)、[Radio Milwaukee](https://radiomilwaukee.org/2015-07-20/wisconsins-lorn-just-dropped-one-of-the-best-music-videos-of-2015)、[Aeon Video](https://aeon.co/videos/dive-into-a-boundless-cityscape-with-an-immersive-artwork-inspired-by-the-infinite)、[The Line of Best Fit](https://www.thelineofbestfit.com/news/latest-news/flying-lotus-short-film-wins-award-at-sundance-festival-116665) | 核对《Acid Rain》的 Staff Pick、《Repetition》的策展和《Until The Quiet Comes》的 Sundance 短片评审团特别奖。 |
| [Stash 创作者访谈](https://www.stashmedia.tv/max-cooper-symphony-in-acid-typographic-music-video-by-ksawery-kirklewski/)、[《Symphony in Acid》原生网页](https://symphonyinacid.net/)、[NME 分镜报道](https://www.nme.com/news/music/see-daft-punks-original-storyboards-of-the-around-the-world-music-video-3204503)、[Promonews《Gold》](https://www.promonews.tv/videos/2014/08/14/chet-faker-gold-hiro-murai/28480)、[Promonews《Can’t Go Back》](https://www.promonews.tv/videos/2023/12/11/sampha-cant-go-back-saad-moosajee/84471) | 类型与工艺核对：生成式排版、声部走位、一镜轮滑、黑白摄影与混合媒介。 |
| [Coldplay 官方制作说明](https://www.coldplay.com/watch-the-feelslikeimfallinginlove-lyric-video/)、[Animation World Network](https://www.awn.com/news/blinkink-crafts-coldplay-feelslikeimfallinginlove-lyric-video)、[Studio Wayne McGregor](https://waynemcgregor.com/productions/wide-open)、[The A.V. Club](https://www.avclub.com/car-washes-and-lego-models-10-insanely-complicated-o-1798284091) | 补充 15 位动画师的协作方式、实拍与数字替身的技术栈、正倒放双路编排。其余单片资料和官方观看页见 `works.jsonl`。 |

## 八种反复出现的做法

1. **把声部做成不同的空间轨道。** 《Around the World》让服装、队形和步态充当声部标签；《Star Guitar》把标签换成窗外物件和视差层。临摹时先只挑鼓、人声和低音三轨，分别指定横向位置、通过标线的时间和尺度，确认不剪镜头也能分辨声部。
2. **重复歌词不等于重复镜头。** 《Infinity Repeating》保持落脚相位、替换材质和身体；《Repetition》保持建筑纹样、只缓慢改密度或尺度。为同一乐句做三轮，每轮只动一个变量，检验下次循环到来时母题能否被认出。
3. **用机位把表演变成图形。** 《Here It Goes Again》的固定镜头把跑步机变成网格；《Witch Doctor》把围绕主唱的人群从地面表演抬成同心环；《Gosh》延迟揭晓方阵的全貌。可以用同一套编舞试一版固定全景和一版逐渐升高，比对何时开始从看人变成看队形。
4. **先教观众规则，再用一次反例做结尾。** 《Just》先让所有对白都有字幕，临到关键反而留白；《FUN!》先用街景式运镜，再揭晓屏幕外的观看者；《oh baby》先用成对装置演示通行，后用同一通道写失去。关键是前几次重复足够清楚，最后不必另加解释。
5. **不对口型也可以给声部一个身体。** 《Feel Good Inc.》切换唱段也切换虚拟角色所在的暗塔和明亮风车；《Gold》让轮滑的连贯位移承接长推动、让摆臂接短音；《Skipping Like a Stone》干脆把这种职责交给同一颗不断换背景的石头。先选一个轮廓和一种可反复辨认的动作，不必先造完整人物。
6. **让变化跨过拍线。** 《No Surprises》的水位跨越多个乐句，观众关注的是缓慢消失的嘴；《Wide Open》的网格逐段替换身体，但舞步不中断；《cellophane》的竖轴把上升拉成一个长乐句，坠落才逆转方向。选一个不可逆变化做长进度条，其他短重音交给姿态和细节。
7. **不让剪辑抢走声音，可以改画面里两层的关系。** 《This Is America》把前景的编舞和背景变化放在同一段时间里；《Lone Digger》保留舞曲的轻快规律，画面却把不同桌的动作剪得越来越密。《MALAMENTE》则用掌声和短促辅音切换方画幅内的位置相似、语义相反的物件。测试时分别看静音版和仅音轨版，判断变化究竟靠节奏、景别还是反差成立。
8. **把排版当作运动系统，不只是给画面贴字幕。** 《Symphony in Acid》让单字、词、句、文本块随段落增加信息量；《The Writing’s on the Wall》让字形只从特定机位成立；《Californication》以恒定 HUD 让连续换关卡仍可读。试做一套动态版式时，先指定必须读到的时刻和最低停留时间，再让其他字形或图层响应声音。

**建议先拆四部：**《Star Guitar》做三轨视差；《Symphony in Acid》做段落状态机；《Someday》做消失点与圆心对齐；《Sugar Water》做一次正倒放动作会合。四个练习能分别检验声部映射、生成排版、匹配剪辑和时间结构，不需要复制原片美术。
