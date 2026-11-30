# 学习库（第 4 层的原料）

先学再做：先收集公认优秀的视频和设计，弄清它们为什么好，再挑最好的逐帧拆解、模仿、实践，最后才改技能。这里只放文字、链接和脚本；视频和采集日志放在 `D:\Program Project\VideoCraftLab\research\`，不入库。

| 文件 | 用途 |
|---|---|
| `SPEC.md` | 采集规范：字段、认可证据、不编 URL、数量与范围 |
| `BRIEFS.md` | 分工，每个 `## 名字` 一节，对应一个代理 |
| `collect.py` | 并行跑 pi 代理：`python -I collect.py <out> [--model openai-codex/gpt-6.2-sol] [--jobs 4] [--minutes 60] [--only a,b]` |
| `merge.py` | 合并各代理的 `works.jsonl`，按链接或标题加作者去重，输出 `catalog.jsonl` 和 `catalog.md` |
| `verify_links.py` | 用 YouTube/Vimeo oEmbed 和 B 站 view 接口核对每个观看链接存在、标题对得上 |
| `verify_recognition.py` | 打开奖项、榜单和报道的来源页，看页面里是否点名该作品 |
| `study.py` | 精读素材：`fetch` 下载精读名单（≤1080p，超 20 分钟只取前 10 分钟，`section` 字段指定片段，跳过需登录的 Vimeo，有 `--max-gb` 上限），每支抽镜头表、总览图、关键帧、实测数字 `facts.json`（主色、镜长、切点对拍率），非讲题片另出 `songmap`；`purge` 删原片只留这些小文件；`status` 看占用 |
| `STUDY_BRIEF.md` | 给拆解代理的任务说明：看什么、怎么抽帧、每支写什么、不编数字 |
| `2026-11-29/` | 第一批：`catalog.*` 总表 390 条，`notes/` 各代理笔记（用过的榜单和反复出现的做法），`SHORTLIST.md` / `shortlist.json` 精读名单，`study/` 逐帧拆解笔记 |

`facts.json` 的口径变过两次，读第一批笔记时注意：
- 全片主色起初从关键帧算（每镜一帧），镜头少的片子会被个别镜头带偏，之后改为从总览图按时间均匀取样。第一批笔记里引用的 hex 多数是旧口径。
- 卡拍起初只看切点落在拍点 ±70 ms 内的比例，之后加了相位集中度 `beat_phase_r`、整体偏移 `beat_offset_ms` 和整数拍镜长比例 `shot_len_whole_beats`。按拍剪但整体错开一点的片子，只看旧指标会误判。

存储规矩（用户要求）：原片只为拆解临时下载，拆完一类就 `purge` 一类，只留几百 KB 的小文件。

搜索和采集只用 GPT sol 系列（用户要求）。Python 用 `-X utf8 -I` 跑：`-I` 会忽略 `PYTHONIOENCODING`，不加 `-X utf8` 时控制台输出是 GBK。
