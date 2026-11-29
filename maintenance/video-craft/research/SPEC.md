# 优秀作品采集规范（2026-11-29 起）

目的：为 video-craft 的第 4 层（参考与启发层）先建一个学习库。先大量收集公认优秀的视频和设计，弄清它们为什么好，再挑出最好的逐帧拆解、模仿、实践。采集阶段只收文字和链接，不下载视频。

## 你要交付的两个文件（写在当前目录）

1. `works.jsonl`：每行一个作品，JSON 对象，字段如下。
2. `notes.md`：用过的榜单、奖项和资料来源（带 URL），以及你在这一批里看到的反复出现的做法（5–10 条，每条落到具体作品）。

```json
{
  "id": "kebab-case 唯一名，如 kurzgesagt-immune-system",
  "title": "作品名（原文）",
  "creator": "导演/作者/频道",
  "studio": "制作公司或团队，没有就写 null",
  "year": 2021,
  "category": "lesson | promo | mv | opener | short | design",
  "subgenre": "更细的类型，如 动画科普 / App 发布片 / 歌词 MV / 剧集片头 / 品牌动效规范",
  "region": "intl | cn",
  "watch_url": "能公开观看的官方链接（YouTube、Vimeo、B 站、官网），没有就写 null",
  "length_s": 95,
  "recognition": [
    {"kind": "award | list | views | press", "detail": "如 2022 Emmy 杰出主标题设计奖 / B 站播放 1200 万 / Vimeo Staff Pick", "source_url": "能打开核对的页面"}
  ],
  "why": "2–4 句：它具体好在哪里。落到镜头、构图、版式、配色、运动节奏、转场、声音上，不写“画面精美、节奏流畅”这类空话",
  "techniques": ["可以迁移到别的题目的具体做法，一条一句，例如：‘同一个物体贯穿全片，每次出现尺度都变’"],
  "code_reproducible": "high | medium | low",
  "reproduce_note": "用网页代码（Canvas/SVG/WebGL）做出同类效果的难点，一句话",
  "breakdowns": ["幕后、访谈、案例页、逐镜分析文章的 URL"],
  "verified": true
}
```

## 硬规矩

- **每个作品至少一条能核对的认可证据**（获奖、权威榜单、知名策展、播放量或收藏量、业内媒体报道），并给出处 URL。只凭“我觉得好”不收。
- **不编 URL。** 每个 `watch_url` 和 `source_url` 都要用 `fetch_content` 或浏览器真的打开过；打不开或没核对的，`verified` 写 `false`。
- **`why` 和 `techniques` 要具体。** 能说出“第几秒、哪个镜头、什么颜色、什么字体、怎样的运动”最好；查到幕后文章就引用里面的说法（短引，注明出处）。
- **优先能公开观看的作品**，后面要挑一部分下载逐帧学习。
- **数量**：40–60 个，宁缺毋滥。不同创作者和不同手法要分散，同一个频道或工作室最多 4 个。
- **范围**：只按你这份分工说明里的类别找，别的类别留给其他人。
- 引用原文每处不超过 25 个字，不整段摘抄。
- 不登录任何网站，不下载视频或大文件，不提交表单。

## 收尾

写完两个文件后，用 `python -c` 或 `node -e` 检查 `works.jsonl` 每行都能被 JSON 解析、必填字段都在，再在回复里报告：收了多少条、其中 `verified: true` 多少条、主要来源有哪些。
