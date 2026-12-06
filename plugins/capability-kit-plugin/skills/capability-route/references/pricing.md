# 价格、赠金与实测产出

数据抓取于 2026-12-02，来源：<https://aistudio.google.com/docs/pricing>、<https://aistudio.google.com/docs/google-ai-plans>。价格会变，向用户报价前先看这两页，或者让用户看 <https://aistudio.google.com/billing>。不要凭记忆报价。

## 订阅给开发者的是什么

Google AI Pro 和 Ultra 都有每月 Google Cloud 赠金，额度随档位不同，可按 API 价格用在 Gemini API 上。Flow 网页积分不能用于 API。

| 订阅 | 每月赠金 |
|---|---|
| Pro | $10 |
| Ultra 5x（$99.99/月） | $40 |
| Ultra 20x（$199.99/月） | $100 |

- 按首次领取日每月发放，可以累积；每笔自发放起 12 个月有效。（2026-12-06 按 Google Developer Program 权益说明核对。）
- 订阅主账号本人在 Google Developer Program 权益页领取，再在 AI Studio 给项目绑定 Cloud 结算；预付账号最低充值 $5。步骤见 [gemini-setup.md](gemini-setup.md#3-用户本人领取赠金并配置-key)。

Colab 的 GPU 用的是另一套计算单元，不走上面的赠金：Google AI Pro 每月 200，Ultra 每月 1,000 或 2,000（看档位），也可以单独买。余额和当前消耗速率用 `colab usage` 查，各卡的消耗速率与套餐见 `gpu-borrow` 的 [plans-and-balance.md](../../gpu-borrow/references/plans-and-balance.md)。

## 单价

| 能力 | 模型 | 单价 |
|---|---|---|
| 图片（默认） | `gemini-nano-banana-2.1` | 1K $0.0336；2K $0.0504；4K $0.113（每张） |
| 图片（高质量） | `gemini-3-pro-image` | 1K、2K $0.134；4K $0.24（每张） |
| 视频（默认） | `gemini-omni-1.2-flash` | 360p 约 $0.023/秒；720p 约 $0.07/秒；1080p 约 $0.104/秒；4K 约 $0.209/秒 |
| 音乐（默认） | `lyria-3.5` | $0.08/首 |
| 语音 | `gemini-3.8-flash-tts` | 按 token 计；按官方定价和本次请求估算 |

转写和分析按所选模型及输入计费，以官方定价为准。请求中断时先核对原任务和结算记录，不把客户端失败当成未扣费。

## 实测产出（2026-12-02，原生 Windows，gemini-api 0.5.1）

| 命令 | 结果 | 估算花费 |
|---|---|---|
| `image … --image-size 1K --aspect-ratio 16:9` | JPEG，约 650 KB | $0.034 |
| `video …`（默认 720p，不指定时长） | 1280×720 H.264 + AAC，10.0 秒，约 55 秒出片 | 约 $0.70 |
| `music …` | MP3，44.1 kHz 立体声，约 2.5 分钟 | $0.08 |
| `tts …` | 24 kHz 单声道 WAV | 几美分 |
| `colab run`（CPU 冒烟） | 自动开机、执行、回收 | 约 0.02 计算单元 |
| `colab run --gpu T4`（冒烟） | 检测到 Tesla T4，自动回收 | 很少 |

估算方法：视频按“秒数 × 分辨率单价”。不指定时长时一条约 10 秒，720p 下约 $0.70。一次生成 3 个视频就是 $2 左右，所以批量生成前要先告诉用户。
