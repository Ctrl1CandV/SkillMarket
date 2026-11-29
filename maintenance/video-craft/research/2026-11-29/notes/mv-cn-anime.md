# 中文、日文、动画与歌词 MV 采集笔记

## 样本与核对方式

- 共 50 条：华语 19 条（其中 B 站 5 条）、日语 26 条、英语歌词版 5 条。`region` 按作品所属音乐语境分为 `cn` / `intl`，不按站点或导演国籍分。英语样本只补充可迁移的歌词编排手法。
- 逐条打开官方或创作者原上传的观看页，核对版本、片长、播放数及可取得的署名；奖项、榜单、策展分别核对对应证据页。播放数是 2026-11-30 采集时的快照，不是榜单名次。未采用需登录的版本、无证据的转载和未经确认的榜单说法，没有登录、提交表单或下载视频。
- 观察主要来自 YouTube 观看页的多个时间点预览帧，以及 B 站浏览器内跳看。时间是定位镜头用的近似值，不是逐音节时间码；歌词观察指片内排版，不把平台字幕和弹幕当成作品设计。未对全片逐帧或逐音节标注。`code_reproducible` 评估核心手法的网页复刻成本，不等于能低成本重制原片。
- 同曲不同剪辑只在手法确有区别时分列：〈怪美的〉剧情版凭第 30 届金曲奖提名与播放量，歌词版是另一条官方上传，只引用该版本的播放量。〈Slow / Oriental〉只算一部连作，奖项按名单归在〈Slow〉。

## 使用的榜单、奖项和资料

- **中央社金曲奖名单或颁奖报道**：[第29届](https://www.cna.com.tw/news/firstnews/201806235003.aspx)（〈身後〉获奖）、[第30届](https://www.cna.com.tw/news/firstnews/201905155002.aspx)（〈Slow〉获奖，〈怪美的〉入围）、[第31届](https://www.cna.com.tw/news/amov/202010030211.aspx)（〈紅〉获奖，〈ZOEA〉入围）、[第32届](https://www.cna.com.tw/news/firstnews/202105125002.aspx)（〈家常音樂〉获奖，〈一一〉入围）、[第34届](https://www.cna.com.tw/news/amov/202307010219.aspx)（〈Little Balcony〉获奖）、[第35届](https://www.cna.com.tw/news/amov/202406295005.aspx)（〈社交恐懼癌〉获奖）。
- **B 站原上传页**：入站必刷标签见 [〈普通DISCO〉](https://www.bilibili.com/video/av2129461/) 与 [〈万神纪〉](https://www.bilibili.com/video/BV1Sx41117dD/)；全站历史最高排行见 [〈达拉崩吧〉](https://www.bilibili.com/video/BV1sx411k7ug/)、[〈权御天下〉](https://www.bilibili.com/video/BV1fx411A7hz/)、[〈冠世一战〉](https://www.bilibili.com/video/BV17t411y7D2/)。标签、名次与播放数分别记录。
- **YouTube 官方上传**：逐条链接及播放量见 [`works.jsonl`](./works.jsonl)。代表来源有 [YOASOBI〈アイドル〉](https://www.youtube.com/watch?v=ZRtdQ81jPUQ)、[Eve〈ドラマツルギー〉](https://www.youtube.com/watch?v=jJzw1h5CR-I)、[米津玄師〈メトロノーム〉](https://www.youtube.com/watch?v=Qa9PkDZkyHg)、[ZUTOMAYO〈秒針を噛む〉](https://www.youtube.com/watch?v=GJI4Gv7NbmE)，以及 [CeeLo Green 的官方歌词版](https://www.youtube.com/watch?v=CAV0XrbEwNc)。
- **日本奖项与动字策展**：[MTV VMAJ 2023 发布方公告](https://prtimes.jp/main/html/rd/p/000000302.000023241.html)（〈アイドル〉获最佳动画 MV）；[People’s Graphic Design Archive](https://peoplesgdarchive.org/item/8845/ceelo-green-fuck-you-lyric-video)（收录 CeeLo Green 的〈Fuck You〉歌词版）。
- **制作资料**：[ENISHIYA〈心予報〉案例与分工](https://www.enishiya-inc.co.jp/works/2020_008.html)、[ZUTOMAYO〈正しくなれない〉发布说明与映像署名](https://zutomayo.net/news/125/)、[CREWS〈ただ君に晴れ〉制作资料](https://crews.jp/w/mv-vkiqrvvopo)、[OTOIRO〈ヴァンパイア〉素材索引](https://otoiro.co.jp/special/)（仅核对页面）、[仙草影像〈少年他的奇幻漂流〉Vimeo 制作说明](https://vimeo.com/223416258)、[〈ZOEA〉官方影片简介](https://www.youtube.com/watch?v=PYUFz7VIZQs)、[Hypebeast〈Slow / Oriental〉发布报道](https://hypebeast.com/zh/2018/11/sunset-rollercoaster-slow-oriental-music-video)。

## 可迁移的反复做法

1. **主读区固定，重词才越界。** 〈冠世一战〉在多个画风段落保留底部窄词条；〈うっせぇわ〉以蓝黑段的小字列对比红段冲到画心的大字；〈シャルル〉则用整屏单字打断细竖列。做原型时先标常规字幕安全区，再单独挑出少数允许跨区的重词。
2. **副歌复用一套构图，不只复用文案。** 〈普通DISCO〉多次返回灰底青色标签，〈Fuck You〉反复回到青底的问答字块，〈New Rules〉重新点亮相似位置的霓虹字与图标。可以把副歌做成一个组件，只替换词组、显隐顺序和字号。
3. **素材少时先换景别，再考虑新增画。** 〈ヴァンパイア〉反复裁切同一立绘，用前后两条字轨改变遮挡；〈ド屑〉在同一幅灰白人像上变亮度和构图；〈メトロノーム〉维持纸底与人物大致位置，让清线和乱线交替。把底板、主体、文字和暗场分别做层，一张图就能有数种读法。
4. **把字当成世界里的物件。** 〈达拉崩吧〉用手写纸和纸牌分配角色与长名字，〈Roar〉把字当短信输入，〈お勉強しといてよ〉区分监视器招牌、像素界面和下方词行。先规定每类字由谁说、出现在什么介质上，再给它不同的进入方式。
5. **每章可换色，但整首保留视觉坐标。** 〈怪物〉的红黑街道和黄线楼群共享硬轮廓与深暗区；〈お気に召すまま〉换了夜景和亮底仍靠蓝色人形轮廓辨认；〈パプリカ〉让暖红从物件转到花果和烟花。可在色脚本里锁定一种轮廓规则或一个点色，其余空间按段落换色。
6. **先用短循环建立预期，再用中断做换气。** 〈ラグトレイン〉以少量手势和身体姿势重复，黑场切断循环；〈ナンセンス文学〉从密线场景抽到近白底细字。素材复用要给观众看出规则，但中断时应改变密度或亮度，而不只加一个转场特效。
7. **把现成的空间当作剪辑组件。** 〈家常音樂〉在同一桌面里叠加窗口与设备图；〈PLAY我呸〉保持浴缸与桃粉底，靠斜置词组改变同一张画面的重心；〈玫瑰少年〉则在同一厂房通过队形变换分段。从固定空间开始做四种状态，往往比准备四套背景更容易维持风格。
8. **环境应给标题或歌词留出位置。** 〈山海〉把书写片名放到山脊上方的灰天，〈万神纪〉用侧栏保全宽幅插画，〈ギラギラ〉把竖字插进装饰框边列。画分镜时先给最宽词组画占位框，再安排人物眼线、手势与高光，避免事后叠字遮住动作。
