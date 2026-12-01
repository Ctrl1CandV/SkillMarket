# 成品级厚母本索引（Examples）

本目录沉淀了覆盖全部 4 条核心轨道的 **7 套完整成品级 HTML 母本（每套自带 `index.html` + `brief.md` 改装说明书）**。无论在 Claude 桌面版会话、本地代理还是 Pi 纯文本模型（DeepSeek / Qwen）下，都应**先按题材认领最匹配的 1 套母本完整阅读，直接继承其经过验证的空间骨架、顶层视图划分、呼吸留白与配色体系，再替换为真实业务数据**——禁止跳过母本从零拼凑“四张 KPI 白卡 + 表格”或“黑底紫光 AI 模板”。

| 母本目录 | 轨道与适用题材 | 锁定配色与风格气质 | 核心空间机制与破局点 | 什么时候不要选 |
| --- | --- | --- | --- | --- |
| [analytical-console/](analytical-console/brief.md) · [index.html](analytical-console/index.html) | **轨道 2 · 严肃数据、财务预算与经营分析平台** | `lab-crisp`（冷白石板 + 深靛蓝，附哑光暗色切换） | 权威顶层 4 视图 Tab（总览/对比/试算/明细）+ 单行指标带 + `ResizeObserver` 出版级折线与子弹图 + `<dialog>` 抽屉；每屏只留 1 个主舞台，彻底告别“学生管理界面”与单屏堆叠显乱 | 单人高频一秒审一条的纯流水队列（走 `assets/starters/queue/`） |
| [spatial-floorplan/](spatial-floorplan/brief.md) · [index.html](spatial-floorplan/index.html) | **轨道 2 · 物理空间、工位、场馆与设备态势预约** | `mineral-mist`（矿物青雾 + 实心白面 + 墨青） | 交互式 SVG 空间平面画布占据 ≥60% 视口，原位点选状态、右侧详情检查与 `<dialog>` 即时预约，彻底取代增删改查列表 | 对象之间没有真实空间位置或拓扑关系 |
| [timeline-workbench/](timeline-workbench/brief.md) · [index.html](timeline-workbench/index.html) | **轨道 1 · 音视频剪辑、多轨时间轴与批注协作** | `industrial-black`（哑光工业黑 + 单一信号橙，附工程白图切换） | 高 DPI 多轨波形时间轴 + 播放头拖拽/缩放/电平表 + 右侧同步时间戳批注；强制外圈 `16px+` 呼吸留白，零霓虹发光 | 普通表单、静态阅读或非时间轴业务 |
| [framed-showcase/](framed-showcase/brief.md) · [index.html](framed-showcase/index.html) | **轨道 3 · 消费硬件、软件旗舰与温暖品牌发布页** | `mist-warm`（暖象牙纸面 + 衬线展示 + 琥珀主色，附暮蓝皮肤） | 全幅框景光影首屏 + 四角锚定 HUD + 中央产品主角 + 四时辰光学切换 + 非对称 Bento 实测曲线 | 严肃分析后台或高频重复操作表单 |
| [spatial-3d-stage/](spatial-3d-stage/brief.md) · [index.html](spatial-3d-stage/index.html) | **轨道 3/4 · 精密硬件、机械与建筑立体空间展台** | **默认瑞士冷白展台**（附暗室工业黑双光场） | 100vh 三维相机轨 4 镜切换 + 垂直钢轴爆炸拆解 + 360° 拖拽与倍速控制；内置零外链 60fps 透视引擎与 Three.js PBR 升格配方 | 常规文字博客、表格后台或无立体结构的纯概念 |
| [scrolly-atlas/](scrolly-atlas/brief.md) · [index.html](scrolly-atlas/index.html) | **轨道 4 · 当代数据新闻、地理图谱与交互原理长文** | `editorial-ink`（高反差纯白印报 + 2px 浓黑硬框 + 朱红/钴蓝，附石板夜读） | 零 WebGL 的 `sticky` 16 样本矩阵滚动叙事 + 点击详情档案 + 文内 60fps Canvas 物理机理滑块模拟，彻底打破“暖米纸宋体”同质化 | 纯 API 速查文档或高频检索词典 |
| [dual-pane-reader/](dual-pane-reader/brief.md) · [index.html](dual-pane-reader/index.html) | **轨道 1/4 · 论文精读、长报告核对与条款批注** | `mist-warm`（晨雾暖石 + 象牙稿纸 + 宋体舒适长文） | 舒适 35 字行宽正文 × `sticky` 同步批注双栏双向定位，坚决砍掉挤成窄条的三栏布局 | 需要强图形冲击的视觉新闻或落地页 |

配套零依赖积木见 [assets/kit/README.md](../assets/kit/README.md)（`themes.css` 题材锁死色卡 + `charts.js` 永不缩字 SVG 图表）；单招碎片见 [assets/moves/README.md](../assets/moves/README.md)。
