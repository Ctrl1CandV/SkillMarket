# 阶段 0b 补采：Gemini 一类的宣传片（每节一个代理）

用户在打分时点名想多看“Gemini 宣传片那一类”。这一类的共同点：主角是抽象的“智能”或软件本身，靠平面动效、渐变光、字标与界面的生长、文字排版和转场取胜，而不是实拍或写实生成画面。用户的口味（已从前 45 条打分里看出来）：动效流畅、衔接递进舒服的给高分；实拍、写实 AI 生成画面、靠重型 CG 才做得出的精致质感给低分。所以**只收以平面动效、界面、字标、抽象图形为主的片段**，以实拍或生成写实镜头为主的不收。

下面这些已经在库里，不要重复收：
- youtube.com/watch?v=Fs0t6SdODd8（Gemini 2.0）、_fuimO6ErKI（Welcome to the Gemini era）、A0VttaLy4sU（Flow）、3NxT1kxL1nY（Veo 3）
- DQacCB9tDaw（GPT-4o）、RDZ3mY10zY8 与 R1cF4T4lgI4（Notion）、FDNkDBNR7AM（Claude）、YeldJ4UezDQ（Comet）、MGlAf4M3de4 与 NHodnYFUT_I（Figma）、ncoaGTnbG7o（Kimi）、bVCRcNlY1yw（Magic Studio）、nKcyU8hh14Q（Copilot）、Fxck1CWjue4（Firefly）
- 任何 OpenAI Sora 相关作品一律不收。

## gemini
Google 自己的 Gemini 系列宣传片与发布片，2023 年 12 月以后。
- 方向：Gemini 1.0 / 1.5 / 2.0 / 2.5 / 3 各代的发布片与功能片（Gemini Live、Deep Research、Canvas、Gemini in Chrome、Gemini 应用、Nano Banana 图像编辑等）；Google I/O 与 Made by Google 的开场片和 Gemini 段落；Pixel 与 Android 上的 Gemini 功能片；Google DeepMind 官方频道的品牌片；为这些片子操刀的工作室（如 Art&Graft、Meister、Buck、ManvsMachine、Hook 等）作品页上的 Gemini 项目。
- 这一节允许 Google 一个品牌收到 20 条，不受“同一品牌最多 4 条”的限制。
- 重点找：Gemini 那颗四角星和蓝紫渐变怎么动、字标怎么拆开又合上、对话框和界面怎么从图形里长出来、抽象的“多模态”“推理”怎么被画出来、片名和口号落在哪一拍。
- 数量：15–25 条。

## ai-motion-peers
其他公司与 Gemini 宣传片同一路数的 AI 与软件发布片，2023 年以后。
- 方向：OpenAI（GPT-4.5、GPT-5 及以后的发布片、ChatGPT 功能片，不含 Sora）；Anthropic Claude 各代发布片；Apple Intelligence；Samsung Galaxy AI；Microsoft Copilot 品牌片；Meta AI；Perplexity、Arc / Dia、Linear、Raycast、Cursor、Vercel、Framer 等以动效著称的软件发布片；国内的通义千问、豆包、Kimi、智谱清言、腾讯元宝、DeepSeek 的宣传片。
- 重点找：同上。另外留意界面演示的节奏（界面里的动作快、叙事层的停顿慢）和文字流、粒子、光带这类“智能”的画法。
- 数量：15–25 条。

## ui-sizzle
用户给的种子片：OpenAI DevDay 2026 主题演讲的开场片（约 43 秒）。逐秒看下来，它几乎全由产品自己的界面和排版构成：
- 米白纸面上的衬线大字逐字打出，关键词被一块色块高亮扫过（“made with ChatGPT”“about OpenAI”）；
- 模型名竖排列表 Luna / Terra / Sol / Astra，高亮在行间跳动，右侧同步换型号小字；
- 绿底上的 logo 展开成字标；深色终端里 Codex 一行行打出代码；星空底上字标周围环绕功能名（Codex、Images、Voice、Canvas、Deep research）；
- 一个设计工具界面里，多个彩色光标同时摆放图层，一张插画被逐层拼出来；选框框住的立方体；图片墙快闪；
- 对话框里打出“Place the moon”，进度条走完出图；推理强度滑块从 Light 拖到 High 再到 Ultra，渐变条随之变色；
- 型号卡片沿时间轴 2022→2026 横向滑过，年份放大；黑底行情屏上数字跳动、K 线一路涨；
- 结尾几个衬线词（There's… imagine）压在微距大图上快切，落到“ChatGPT / For the endlessly curious.”。
请找**同一路数**的片子：以产品真实界面、光标操作、滑块与进度条、时间轴、数据跳动、衬线或无衬线大字排版为主体，节奏紧、转场多在画面内完成（界面变形、缩放、推入），不靠实拍或写实生成镜头撑场。
- 方向：OpenAI 历届 DevDay 与发布会开场片；Apple WWDC 与发布会里的软件功能段；Google I/O 开场；Figma Config、GitHub Universe、Vercel Ship、Stripe Sessions、Linear、Notion、Framer、Arc、Raycast、Cursor、Canva、Adobe MAX 的开场片与发布片；国内的飞书、钉钉、WPS AI、剪映、即梦、豆包等产品发布会开场片。
- 已在库里的不要重复（见本文件开头的列表），Sora 一律不收。
- 每个品牌最多 4 条。数量：20–30 条。

## ui-sizzle2
上一位代理按上面 ui-sizzle 一节的说明查了一个多小时，找到不少候选，但一条也没写出来。这次的重点是**核对时间点并写下来**，不要再大范围检索。
- **写法硬规矩**：每核对完一条，立刻用 bash 把这一行追加到 works.jsonl（`>>`），不要攒到最后一起写。用时超过 35 分钟就停手，直接写 notes.md 收尾。
- 先补最重要的一类：OpenAI 历届 DevDay（2023、2024、2025、2026）主题演讲开头的开场片。在 OpenAI 官方频道找对应的主题演讲或单独上传的开场片，给出开场片在视频里的起止秒数。
- 然后逐条核对下面这些上一位代理找到的候选（YouTube ID | 频道 | 时长秒 | 标题），挑出符合 ui-sizzle 说明的、真正出彩的片段，不符合的跳过：
  - IqrOeK4gyWg | Figma | 35 | 3D Transforms are now in Figma
  - 6dIwFoQ0eVg | Linear | 30 | Introducing Linear Releases
  - WEJ2cZBT3PA | Figma | 41 | Shared context with Figma Specs | Figma
  - QTcUR5BjN2M | Raycast | 53 | A New Start | Raycast for Windows
  - ThXrNXxpS-o | Figma | 24 | More control over your design systems | Figma
  - 5vexXIjRbyQ | The Browser Company | 40 | Dia. Now with a sidebar.
  - 3Up_9gdFOlQ | Framer | 52 | Connect your tools. Put Framer’s Agent to work.
  - 05Os8Cqr7Ic | Framer | 35 | Your website can do more - Framer Automations & Connectors
  - cLojEjVHvVc | Notion | 146 | Welcome to the new era of email: Notion Mail
  - Qz8u00pX738 | Apple | 133 | WWDC 2025: Watch the Highlights
  - LPBC-lP-LQM | Microsoft Design | 32 | Microsoft Designer launch video
  - DlS41IjSR4g | Jitter | 10 | Introducing Jitter 1.0
  - stjr27o9lN4 | The Browser Company | 26 | Introducing Live Calendar | Never be late again
  - pmOJIq7Ah00 | OpenAI | 51 | Introducing ChatGPT for Sales
  - c7ZVocz4sag | Raycast | 376 | Introducing Raycast MCP: control Raycast from Claude and ChatGPT
  - Ybo99Mo1GQk | GitHub | 91 | GitHub Universe 2026 was built different
  - sIfP9h-H23s | Ordinary Folk | 85 | Introducing Spline
  - eKDf7I0TYpg | Linear | 34 | Introducing Code Intelligence
  - LJQsAOon6og | The Browser Company | 37 | Arc on Windows. Download now.
  - 5oEV1OzOXCo | CapCut | 76 | Introducing CapCut Video Studio, a timeline-free way to create videos (with Dreamina Seedance 2.0)
  - MWbSTVGM-Ws | Webflow | 91 | Introducing Webflow Campaigns – Launch While It Still Matters
  - Wgn4JeYI9lY | OpenAI | 127 | Introducing ChatGPT agent
  - uJ70iGerYzE | Raycast | 161 | It's out
- 数量：15–20 条；每个品牌最多 4 条；Sora 一律不收；本文件开头列出的已有作品不要重复。
