# 硬件发布片与品牌动效采集笔记

## 收录和核对口径

- 共 **49 条**：宣传片 `promo` 27 条、设计案例或规范 `design` 22 条（含 7 套公开动效规范）。49 条的认可来源和 28 条非空观看入口均逐条打开核对；23 条有可采用的时长。
- 观看入口优先用品牌、制作方或署名合作方发布的版本。设计系统若有多个片段，可指向制作方的公开案例页，不把整页片段相加当作片长。没有核实到合适的公开版本就写 `null`；例如 Samsung Notebook Plus2 原嵌入已转私有，但仍可从发布资料确认时长。`verified` 指来源、署名和所填入口经过核对，不表示看完影片或逐帧复核。
- 镜头和制作信息以作品页、幕后文章及公开元数据为依据。Launchscene 是辅助策展来源，章节秒点只作定位线索；无法消除版本或时长歧义则留空。规范字段以官方文档或公开 token 源码为准，第三方文章用于说明收录依据；品牌案例没有公布数值的，不反推曲线或时长。未登录、提交表单或下载视频。

## 使用的奖项、策展与资料

| 来源 | 核对用途 |
| --- | --- |
| [The Motion Awards 2025 获奖档案](https://2025.motionawards.com/winners2025/)、[2016 Commercial Campaign](https://2016.motionawards.com/winner/commercial-campaign/)、[2020 CCTV Kids](https://2020.motionawards.com/winner/tv-streaming-network-branding-2/)、[2022 TV1000](https://2022.motionawards.com/tv1000-rebrand/) | 核对 Hublot 两片、Nike、CCTV Kids 和 TV1000 的作品与奖项类别。 |
| [Motionographer Quickies](https://motionographer.com/quickie/)、[NorthPole 芯片](https://motionographer.com/quickie/ibm-research-northpole-aiu-chip-found/)、[vivo S17](https://motionographer.com/quickie/vivo-s17-final-frontier/) | 业内策展、片段、制作署名和动作设计。 |
| [Stash：Pixel 6 Pro](https://www.stashmedia.tv/google-pixel-6-pro-brand-film-by-media-work/)、[Surface Laptop 5](https://www.stashmedia.tv/microsoft-surface-laptop-5-launch-film-by-buck/)、[MacBook Air M2](https://www.stashmedia.tv/manvsmachine-supercharges-the-new-macbook-air-m2-for-apple/) | 产品片的光线、材质、制作和声音思路。 |
| [It’s Nice That：Instagram](https://www.itsnicethat.com/news/studio-dumbar-instagram-digital-120324)、[Mixcloud](https://www.itsnicethat.com/news/studio-output-mixcloud-rebrand-graphic-design-180220)、[DeafCity Hub](https://www.itsnicethat.com/articles/templo-deafcity-hub-identity-graphic-design-project-220926)、[AWN：CCTV Kids](https://www.awn.com/news/final-frontier-and-artgraft-rebrand-chinas-cctv-kids-channel) | 从采访核对可复用的品牌动效规则、设计意图和发布年份。 |
| [Launchscene 硬件索引](https://launchscene.app/industries/hardware)、[DJI Osmo Pocket 3](https://launchscene.app/v/dji-introducing-dji-osmo-pocket-3)、[OP–XY](https://launchscene.app/v/teenage-engineering-introducing-opxy) | 筛选发布片并找章节线索；观看链接另查品牌频道。 |
| [Roger：Nickelodeon](https://roger.tv/project/nickelodeon-global-rebrand)、[17MARS：TV1000](https://17mars.com/en/projet/tv1000-en/)、[Tendril：Arsham Droplet](https://tendril.studio/work/arsham-droplet/)、[Territory：Chronomark](https://territorystudio.com/project/starfield-chronomark/) | 核对制作方的案例说明及官方嵌入版本。 |
| [Material 3](https://m3.material.io/styles/motion/easing-and-duration/tokens-specs)、[Carbon](https://carbondesignsystem.com/guidelines/motion/overview/)、[Fluent 2](https://fluent2.microsoft.design/motion)、[Atlassian](https://atlassian.design/foundations/motion/)、[Apple Reduce Motion](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/reduced-motion-evaluation-criteria/)、[Spectrum 2](https://spectrum.adobe.com/page/motion/)、[Cloudscape](https://cloudscape.design/foundation/visual-foundation/motion/) | 官方规则：查时长与曲线，区分组件反馈、进出场、层级切换和无障碍替代。Apple 使用可访问的评估标准和 WWDC 资料，未把 HIG 页面壳当成已读正文。 |
| [Marcus Andrey：公开动效规范横评](https://marcusandrey.com/study/motion/what-public-motion-guidelines-teach.html)、[Val Head：Animation in Design Systems](https://www.smashingmagazine.com/2019/02/animation-design-system/)、[RISO：设计系统案例](https://www.riso.tv/blog/motion-design-system-examples)、[Self-Made Design Ops：Motion](https://self-made-orange.github.io/self-made-design-ops/patterns/motion.html) | 第三方对照，避免把旧版 Spectrum 的案例或平台通用建议当成新版 token。 |

## 8 条可迁移的做法

1. **先给材质证据，再交代完整轮廓。** `vivo-s17` 在近乎同色的白场用掠射光区分白玉背壳、透光几何和背景；`google-pixel-6-pro` 则先让纹理、色块和光线建立产品的材质印象。练习时固定相机，先只移动一条软光，看高光能否把倒角和面材质分开，再加全景。
2. **用尺度递进讲工程，不靠旁白念零件名。** `ibm-northpole` 从数据中心到机柜、卡件、芯片，用等轴测/正投影维持方向，借阴影和过曝换层级。`ferrari-hypersail` 把赛车置于船体下方给观众一个熟悉参照。可先排四级镜头，让相邻两级共享一条轴线或一个轮廓。
3. **用触发动作给揭晓一个原因。** `perch-light` 的触碰、暖光和摆动都指向灯具本身；`elektron-analog-heat-fx` 把操作前后的黑白和彩色做成清楚对照。先做“待机—操作—结果”三格，再决定音乐重拍、亮度变化和镜头切点，不要先铺满效果。
4. **用一个形状或一条轨迹串起差异很大的素材。** `tv1000-motion-rebrand` 固定环绕星形的相机动作，仅换环境、图形风格和声场；`nickelodeon-splat` 用同一个 splat 当剪影和遮罩，后面可轮换字形和材质。实现时把镜头轨迹或 SVG 遮罩做成独立组件，再替换内容层。
5. **把品牌语义分配给一个能反复调用的动作。** `mixcloud-identity` 把字母 `i` 的伸缩做出波形感；`dice-glitch-identity` 用不同频率的故障态表现现场能量。标志的阅读形态先固定，再暴露振幅、频率、持续时间三个参数，而不是给每个场景重做一套片头。
6. **入场和退场分开设定，不把同一条曲线倒放。** `material-3-motion` 的强调入场是 `(0.05,0.7,0.1,1)`，强调退场是 `(0.3,0,0.8,0.15)`；`ibm-carbon-motion` 进一步区分 productive 和 expressive。做一个可反复开关的面板，分别比较入场的可读性和退场的等待感，再向全站推广。
7. **频率比戏剧性更能决定时长。** `atlassian-motion` 把悬停/按压放在 50–150 ms，把较大的转场放在 150–400 ms；`fluent-2-motion` 对普通页面切换用快淡变，只有顺序有意义时才错开，大列表不能让最后一项迟到。压测别只开关一次：连续点击、反向关闭，再用长列表检查尾项何时出现。
8. **减弱动态效果时保留状态信息，而不是保留运动路径。** `apple-reduced-motion-swiftui` 用淡变替代容易不适的深度或大位移动画；`atlassian-motion` 则明确给出即时变化的替代。实现时同时测 `prefers-reduced-motion` 与默认版本，确认焦点、选中态、展开后的内容都一样容易找到。
