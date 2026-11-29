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
| `2026-11-29/` | 第一批：`catalog.*` 总表 390 条，`notes/` 各代理笔记（用过的榜单和反复出现的做法），`SHORTLIST.md` / `shortlist.json` 精读名单 |

搜索和采集只用 GPT sol 系列（用户要求）。Python 用 `-X utf8 -I` 跑：`-I` 会忽略 `PYTHONIOENCODING`，不加 `-X utf8` 时控制台输出是 GBK。
