# 《纸鸟》· 原创中文歌曲 MV

一张画着心的红纸被折成鸟，飞过街角，落在收信人手上。歌里出现两次“飞呀”。第一次拉远看它飞向哪里，第二次切近看见出发时印在翅膀上的邮戳。全片约 23 秒。工程为 1440×900、24 fps；随附的 MP4 预览为 864×540、24 fps。规格不作参照，交付按[母带规格](../../SKILL.md#5-交付)核对。

[从成片解码的三格画面](frames.jpg) · [有声预览](preview.mp4) · [完整歌曲母带](song.ogg)

本版采用 AI 合成演唱，声库为 **绮萱 v2.7.0**，歌唱引擎为 **DiffSinger**，使用 OpenVPI 的 PC-NSF-HiFiGAN 2025.02 声码器。全片使用四句原创歌词与原编配。公开发布本版时在作品说明、字幕或片中醒目处写明绮萱、DiffSinger 和 AI 合成演唱。声库作者允许发布合成音乐并指定了署名方式，模型权重另行下载。[绮萱使用条款](https://github.com/yqzhishen/qixuan-diffsinger/blob/main/terms_of_use/Terms_of_Use.zh-CN.md) · [声码器说明](https://openvpi.github.io/vocoders/)

## 对着四句歌拆镜头

| 母带时间 | 演唱 | 对照画面和工程 |
|---|---|---|
| 0–2.40 秒 | 拨弦前奏 | 俯看桌面。红纸上有心形笔迹和邮戳，折之前先让人认得它。 |
| 2.40–7.20 秒 | 把心折成鸟 | 唱到“折”（3.60 秒），纸上的三角面沿同一组折线收起。4.8 秒起的“鸟”拖长，把这段时间留给轮廓成形和离桌。见 [折纸的两组顶点](print.js) 与 [桌面镜头](scene.js)。 |
| 7.20–12.00 秒 | 飞过旧街角 | 从桌面切到跟拍。远屋慢移、近屋快移，晾衣绳从鸟的下方经过。同一只红鸟在青绿、赭黄的街道上容易找。 |
| 12.00–16.80 秒 | 飞呀，飞呀 | 12.0 秒的“飞”在日轮前用小全景，14.40 秒再次唱“飞”时切到近景。此时看清折纸的邮戳，前后两句有了不同的意思。 |
| 16.80–22.80 秒 | 飞进你掌心 | 手从画右伸入；19.20 秒唱到“心”时鸟落定。尾奏留纸翼缓缓收住，把投递动作做完。 |

## 重新渲染

在本示例目录运行，输出副歌的 4.8 秒有声样片；完整输出时去掉 `--from 12 --to 16.8`。

```sh
node ../../kit/render.mjs index.html video out/picture.mp4 --from 12 --to 16.8 --audio song.ogg --mux out/film.mp4
```

换成自己的演唱录音时，把 `song.ogg` 换成自己的母带，按录音改 [song.mjs](song.mjs) 的 `cues`、`duration` 和 `lines`。

重新合成演唱时，[song.mjs](song.mjs) 里每个音的四项是字、开始拍、持续拍和 MIDI 音高，每句的 `pinyin` 按相同顺序填不带声调的拼音。前两个位置参数指向已解压的[绮萱 v2.7.0 OpenUtau 包](https://github.com/yqzhishen/qixuan-diffsinger/releases/tag/v2.7.0)和 [OpenVPI 2025.02 声码器](https://github.com/openvpi/vocoders/releases/tag/pc-nsf-hifigan-44.1k-hop512-128bin-2025.02)目录；第一条命令末尾加 `--line 3` 只唱副歌。

```sh
python sing.py path/to/Qixuan_v2.7.0_DiffSinger_OpenUtau path/to/vocoder out/vocal.wav
python make-song.py out/vocal.wav out/audio
node ../../kit/render.mjs index.html video out/picture.mp4 --audio out/audio/song.ogg --mux out/film.mp4
```

## 核对折纸轮廓与咬字

把 5.7、15.8 和 20.2 秒的画面缩小对照，确认纸鸟换景后仍能认出。重做演唱时，按乐句把歌词和音符送入歌声模型，不用拉长单个朗读字。若某字的辅音占掉太多时值，试听后用 `onsetMs` 调整，把拖长的部分留给韵母。
