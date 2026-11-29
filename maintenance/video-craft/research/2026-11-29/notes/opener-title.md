# 片头与标题设计采集笔记

本批共 **50 件**：剧集与网络剧、电影及纪录片、游戏、活动与发布会、频道 ident。`works.jsonl` 中 **23 件有官方观看链接**；没有把转载、预告片、错误季度或未能核实的播放器补作官方链接。样本以可核对的国际策展及奖项为主，不用来推断其他地区的制作趋势。

## 来源与核对口径

- **Art of the Title 年度十佳**：[2016](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2016/)、[2017](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2017/)、[2018](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2018/)、[2019](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2019/)、[2020](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2020/)、[2021](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2021/)、[2022](https://www.artofthetitle.com/feature/top-10-title-sequences-of-2022/)。逐项核对名次、作品版本和制作署名；有独立案例则优先用其署名与说明。榜单名次不是发行年份，例如《Persona 5》是 2016 年日本首发、入选 2017 榜单；《Sickos》作者版于 2016 年上传、入选 2017 榜单；《Babylon Berlin》S1–2 的作者版标为 2017 年、入选 2018 榜单。
- **Television Academy：Outstanding Main Title Design**：[2017](https://www.televisionacademy.com/awards/nominees-winners/2017/outstanding-main-title-design)、[2018](https://www.televisionacademy.com/awards/nominees-winners/2018/outstanding-main-title-design)、[2021](https://www.televisionacademy.com/awards/nominees-winners/2021/outstanding-main-title-design)、[2022](https://www.televisionacademy.com/awards/nominees-winners/2022/outstanding-main-title-design)、[2024](https://www.televisionacademy.com/awards/nominees-winners/2024/outstanding-main-title-design)。获奖和提名分别标注，不把提名写成获奖。
- **设计奖与专业档案**：[The One Show：Apple Event](https://www.oneclub.org/awards/theoneshow/-award/36361/opening-film-apple-event-march-2019-launching-apple-tv/)、[D&AD：BBC One Idents](https://www.dandad.org/work/d-ad-awards-archive/bbc-one-idents)、[D&AD：Channel 4 Idents](https://www.dandad.org/work/d-ad-awards-archive/channel-4-idents)、[Design Museum：Babylon Berlin](https://designmuseum.org/exhibitions/beazley-designs-of-the-year/graphics/babylon-berlin-title-design)。Channel 4 使用 D&AD 收录及评审原话所支持的评价，不据此猜测具体奖级。
- **作者案例和行业采访**：[Maxon：Semi Permanent 2018](https://www.maxon.net/zh/article/creating-the-semi-permanent-2018-titles)、[Shine：Dickinson](https://www.shinestudio.com/project-pages/broadcast/dickinson)、[Le Club des DA：Paris est à nous](https://leclubdesda.org/archive/generique-du-film-paris-est-a-nous-26753)、[STASH：Nine Perfect Strangers](https://www.stashmedia.tv/hulu-nine-perfect-strangers-titles-by-antibody/)、[AWN：Raised by Wolves](https://www.awn.com/animationworld/how-studio-aka-captured-chaos-and-destruction-main-titles-ridley-scotts-raised-wolves)、[GEMA：Shōgun](https://www.gema.org/brief/hot-spot-elastic-sets-sail-on-main-titles-for-fxs-shogun)、[Eye：Saskia Marka](https://www.eyemagazine.com/feature/article/jump-cuts-saskia-marka)。官方观看来源另有 FX、HBO Max、Apple、Official ATLUS West、Imaginary Forces、活动方及作者的 YouTube / Vimeo 和制作公司站点，逐项列在 `watch_url`。
- **时长与可访问性**：`length_s` 取列出的官方版本或策展播放片段，按整秒记录。时长核对用页面的播放器元数据、Vimeo oEmbed 或策展播放器的文本清单，不下载视频。几处同名剪辑有不同片长：如《Made in the Middle》作者版 79 秒、策展版约 100 秒；`spring-2019-apple-event` 链接是官方全场录像，但只记开场约 115 秒；《Dickinson》记单集约 15 秒，不是 S1 合辑；Channel 4 的 208 秒和 BBC One 的 340 秒分别是官方全片／成套演示，不是任一支单播 ident。浏览器有时对 Vimeo 返回安全验证，已用可公开读取的原页面内容与 oEmbed 核对上传者和版本，没有提交验证表单。`verified: true` 表示所列链接和认可记录已核对，不表示逐帧放映；`watch_url: null` 表示没有填入可确认的官方观看入口，仍可从该条证据或案例页复核作品。

## 反复出现的做法

1. **先让观众辨认笔画，再给出词。** 《Stranger Things》把红色衬线放到超过画幅，再收成双行片名；《Split》把字切进网格、错位后才回到可读状态。练习时分别标出第一次能辨认字形和第一次能读完整词的两拍，不要两件事同时发生。
2. **让材质露字，而不是让字自己淡入。** 《The Invisible Man》的浪花决定哪里显字；《St-Nickel》把署名做成夜景里会亮和熄的招牌。先选一个确有理由出现、消失的光或遮挡，再定字的位置。
3. **用一个坐标约束变化。** 《Counterpart》借轴线和相邻画面的轮廓缝合不同空间；BBC One 让同地点、不同时态在移动圆窗里互相对位；Channel 4 用穿越“4”的同一根轴拼起不同生活片段。先画穿越线或共同透视，再挑镜头；切点可以换素材，不必同时换坐标。
4. **一条稳定声轨允许画面做更多变化。** 《Nine Perfect Strangers》的歌声给流动变形一个连续底层；《Dark》的低沉主题撑住反复空间折叠；《Made in the Middle》反过来拿口述的重词与停顿写字的运动谱。不要把每次视觉变化都配上同样的撞击音。
5. **用表演重音而不是统一快切。** 《Peacemaker》先让群舞定格，再让 Eagly 接前景最后一拍；《After Yang》让不同家庭跳同一支舞，观众看到的是不同步的细节；《Pachinko》的歌曲与步态把跨代角色放进同一场表演。做分镜时先标动作和视线重音，再分配署名的位置与停留。
6. **声音、画面和字选一个明确的反差。** 《Deadpool》用温柔歌曲配凝固的混乱；《Pearl》保留旧好莱坞式的大字和田园色，不因情节转暗就换恐怖字体。只让一两层唱反调，避免每层同时改风格。
7. **把片头做成看得懂但未解释完的装置。** 《The Politician》把履历变成可填充的人偶剖面；《Bad Sisters》用红线把彼此牵动的道具连成因果链；《Shōgun》让庭园沙面在不同尺度间兼作海面与地图。观众先读懂装置的运动规则，之后才逐一发现隐喻。
8. **延迟更强的声画事件，给它一个真正的入场。** 《Paris est à nous》在偏冷、粗颗粒的铺垫约一分钟后才放入深红和低音；《Fire of Love》让直升机进镜触发吉他切入。先写下哪一件事该改变能量，再同时调色、调剪辑或声音，而不是不断抬高全片强度。

建议先做三个可独立对照的小练习：用 SVG 重做《Split》的字格与可读停顿，用 Canvas 试《BBC One》的双圆对位，用 WebGL 试《The Invisible Man》的浪形遮罩。先用自制字与素材验证机制，再分辨哪些难点来自设计，哪些来自真实表演或专门拍摄。
