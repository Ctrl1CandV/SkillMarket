# Gemini 出图

没有合适的显卡，也没有可用的 GPT 订阅时，可以用 Gemini 生成栅格图。需要照片感素材，或希望按参考图改图时，也可以考虑这条通道。文字必须逐字准确或成品还要反复改时，优先用可编辑的方式绘制。

## 准备和授权

安装、配置 API key 和检查认证，见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/gemini-setup.md](../../capability-route/references/gemini-setup.md)。脚本不把密钥写进回执。提示词和所选参考图会发给 Gemini；先告诉用户发什么、生成几张、预计花费，得到本次授权后再传 `--approve-cloud`。价格见 `capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 [references/pricing.md](../../capability-route/references/pricing.md)。

使用默认 CLI 时，`cloud_gemini.py` 先看 `GEMINI_API_KEY` 环境变量，没有则通过同插件的 `capability-route` 读取用户级 `~/.config/gemini-api/.env`。文件不存在时保留 CLI 自身的凭据来源。传 `--key-index 2` 可明确指定全局 2 号，不回退。单独安装本技能或自定义 CLI 时不加载共享文件，不支持指定编号。

## 预览和提交

把 `<python>`、`<skill>` 和文件路径换成实际值，从项目目录运行。每张图用一个新的任务目录。

```text
<python> <skill>/scripts/cloud_gemini.py --prompt-file .imagecraft/briefs/hero.txt --output .imagecraft/jobs/hero-gemini --aspect-ratio 16:9 --image-size 1K --approve-cloud --dry-run
<python> <skill>/scripts/cloud_gemini.py --prompt-file .imagecraft/briefs/hero.txt --output .imagecraft/jobs/hero-gemini --aspect-ratio 16:9 --image-size 1K --approve-cloud
```

`--dry-run` 只让 CLI 预览请求，不上传、不计费，也不创建任务目录；预览可能包含提示词和参考图数据，不要转发给无关人员。按参考图改图时，把改动写进提示词，加 `--reference .imagecraft/scratch/source.png`；需要多张可重复加。脚本只使用明确指定的本地文件。找不到 CLI 时用 `--gemini-api` 指定可执行文件，也可设置 `GEMINI_API`。

成功后，任务目录有图片文件和 `job.json`。回执记下提交时间、提示词哈希、图片尺寸／字节数／哈希，以及 CLI 版本和它返回的模型；缺省值标为“未提供”。打开图片检查要求、文字和构图；尺寸检查不能代替看图。没有视觉能力时只报告技术检查，请用户看图。结果不明时先检查原任务，不要自动换目录重交。

## 验证范围

官方 CLI 已实测 1K、16:9 的 JPEG 文生图。按参考图改图、2K 和 4K 没有实测；参数按 CLI 帮助提供。`cloud_gemini.py` 的授权、预览、回执和错误处理用本地假 CLI 验证，未通过这个脚本调用真实服务。
