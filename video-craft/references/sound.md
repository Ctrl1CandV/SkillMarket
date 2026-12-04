# 声音与配乐合成

## 一、先选配乐来源

讲题默认用清楚的旁白和少量事件音效，不必铺乐。需要配乐时，按以下顺序选：

1. 用用户提供的曲子。
2. 找有授权的现成音乐，核对发布范围和署名要求。
3. 用 `soundgen` 生成。不清楚手上有哪些能力时，先看 `capability-route`。使用付费服务前，说明估算费用并取得用户同意。
4. 前三种都没有合适曲子时，再用 `sound.js` 内置合成器编曲。

前三种拿到曲子后，先用 `songmap.py` 取拍点，再排镜头，见[怎样用已有音轨排镜头](#六怎样用已有音轨排镜头)。选好曲子或开始编曲前，先想清声音在这支片子里承担什么作用。

- **把规律直接变成声音**：[sky 的配乐](../examples/sky/score.js) 让红到紫六个波长对应由低到高六个音高——白光是六音齐响，三棱镜拆光时六音依次弹出，日落散射掉蓝光时高音逐个隐去只剩低音红光。
- **用配器收放帮观众分辨段落**：[promo 的配乐](../examples/promo/score.js) 开头用 520 Hz 低通把鼓闷在底下衬托群聊嘈杂，画面豁然变亮那一拍打开滤波器进全鼓，揭晓核心算法时停鼓一拍只留和声，最后印章砸在重拍上。
- 需要用声音引出下一场时，可以先让观众听到那一场的环境声。需要让动作或台词独立成立时，给它留一段安静。

---

## 二、没有合适曲子时，用内置合成器编曲

音色由片子的质地决定，不设固定组合或固定节拍。先分清哪些地方要人声、拟音或留白，哪些地方才需要乐音。

- 人声主导时，可以省掉和弦循环和鼓，只给动作加拟音。需要室内外空间感时，可用 `wind` 随切镜调整滤波。
- 需要和声时，可用 `epiano` 的七和弦、九和弦和轻微 `tremolo`，也可用 `piano` 的稀疏单音或双音。用 `subBass` 或 `bass` 补根音时，给中高音留出空间。
- 需要明确拍点时再写鼓组或切分低音。底鼓和铺底相撞时，用 `sidechain(m.music, beatTimes, { depth })` 让铺底随拍点退开。短乐音可以只留给重要动作。
- `sound.js` 提供带早期反射和高频阻尼的混响。按空间大小调 `reverb`、`irSec`、`irDamp`，需要磁带饱和时再加 `warmth`。

### 写和声时保持清晰

1. **低音区（`< C3` / 130 Hz 以下）只放单音根音**：用单声道 `subBass` 或 `bass`，绝不在低音区叠三度、五度双音，同时笔记本/手机外放靠 `subBass` 自带的温和低通泛音就能听清根音走向。
2. **中音和弦（`A3–C5`）拉开声部间距**：`warmPad`、`epiano`、`piano` 排和弦时优先用开离排列或加九音/挂留音（如 `['C4', 'E4', 'G4', 'D5']` 或 `['D4', 'F4', 'A4', 'C5']`），避免四五个锯齿波挤在同一八度里糊成一团。
3. **给配音让出中频（1–3 kHz）**：有人声口播时，除了用 `duck(m.music, 说话区间, { depth: -9 })` 压低伴奏总电平，尽量减少与人声同频段的密集 `pluck` 连奏；`sidechain(m.music, beats)` 走独立内部节点 `bus.sc`，可与 `duck(m.music, ...)` 安全叠加而互不覆盖。

---

## 三、一张事件表驱动声画同步

场景页导出 `meta.events`（或讲题/轻演示的 `meta.sfx`），配乐页读取同一份时间线发声，改画面时机无需手改两处秒数：

```js
// scene.js
register({ duration: 24, fps: 30, width: 1920, height: 1080, seek, meta: {
  events: [{ t: 1.25, type: 'click' }, { t: 3.8, type: 'drawer', pan0: -0.2, pan1: 0.2 }],
} });

// score.js
import { install, uiClick, swipe } from '<kit>/sound.js';
function score(m, events, duration) {
  for (const e of events) {
    if (e.type === 'click') uiClick(m, m.sfx, e.t, { freq: 1900, gain: 0.07 });
    else if (e.type === 'drawer') swipe(m, m.sfx, e.t, { dur: 0.22, pan0: e.pan0, pan1: e.pan1 });
  }
}
install(score);
```

若无需编写整页配乐（如实操教程、讲题或旁白主导的产品短片），直接运行 `node <kit>/audio.mjs index.html - out/audio.webm --vo vo/ [--srt out/captions.srt]`，即可将 `meta.cues` 干声与 `meta.sfx`（支持 `uiClick`/`click`、`swipe`、`glass`、`epiano`、`tick`、`pop`、`pluck`、`chime`、`thud`、`whoosh`、`glide`）合成至 `-16 LUFS`。

---

## 四、音效与乐器速查

| 画面动作或音乐职责 | 推荐函数（`kit/sound.js`） | 听感特点 |
|---|---|---|
| 真实鼠标/按键/触控点击 | `uiClick(m, out, t, { freq, gain, crisp, pan })` | 确定性物理微瞬态，干脆不卡通 |
| 抽屉展开、卡片滑入、轻切镜 | `swipe(m, out, t, { dur, f0, f1, gain, pan0, pan1 })` | 柔和空气摩擦声，比 `whoosh` 更轻巧现代 |
| 状态完成、微光点亮、清透提示 | `glass(m, out, t, freq, { dur, gain, pan })` / `chime` | 非谐波玻璃/钟琴泛音，通透不刺耳 |
| 温暖键盘和弦与动机 | `epiano`（FM 电钢，支持 `tremolo`）/ `piano`（柔音钢琴） | 适合人文、现代产品与叙事铺底 |
| 小扬声器也能听清的低音 | `subBass`（单声道带温和泛音）/ `bass` | 下潜稳且笔记本外放不丢根音 |
| 气泡弹出、轻量节点浮现 | `pop` / `tick` / `pluck` | 适合多节点依次上行点亮 |
| 大跨度穿屏、升空蓄力、盖章落地 | `whoosh` / `riser` / `impact` / `thud` | 留给全片关键转折，克制使用 |
| 随节拍呼吸压低铺底 | `sidechain(bus, beatTimes, { depth, attack, release })` | 独立作用于 `bus.sc`，不与 `duck()` 冲突 |
| 人声期间压低音乐 | `duck(bus, [[t0, t1], ...], { depth: -9 })` | 平滑让出人声清晰度 |

### 片尾怎么收

结尾需要一个明确的收束、音乐却还在往前推时，再处理尾音。按片子情绪选择：可以渐弱、停在一个长音上、直接切断，或让主律动骤静但留一点余韵。用内置合成器且确实需要快速压低伴奏时，可试 `tailDrop(m.music, tDrop, { dur: 0.28, targetDb: -18 })`。听落点再调幅度和时间，不要求固定降幅，也不需要补一声玻璃音。

---

## 五、配音、混音检查与响度规范

1. **配音工作流**：选音色、口语流畅度门禁与显卡繁忙回退做法详见 **[人声生成与声音卡](voice.md)**。镜头时间按 `vo.mjs` / `words.js` 实测语音长度排，绝不拉伸人声凑画面。
2. **可视化与试听核查**：
   - 跑 `node <kit>/mixcheck.mjs index.html score.html out/mix.png [--vo vo/]` 看音乐、音效、人声与总混音瞬时响度曲线：关键音效是否在事件线上清楚探出音乐之上？台词段音乐是否已让位？有无长段死平或大面积削顶限幅？
   - 外部音轨或最终 MP4 可跑 `node <kit>/audiocheck.mjs final.mp4 index.html out/check.png` 核对频谱与包络。未亲耳试听时，在交付说明里如实写明核对了哪些响度与频谱指标。
3. **响度与总线纪律**：
   - `audio.mjs` 默认归一到 **−16 LUFS**，采样峰值限幅在 **−1.5 dBFS**（原声 MV 用 `mux_original.py` 保留母带原样，不二次归一）。
   - 分轨静音由工具内部 `bus.mute` 完成；自动化音量请操作 `m.music.gain`、`duck(m.music, ...)` 或自建子总线，不要手动改动 `bus.mute`。

---

## 六、怎样用已有音轨排镜头

运行 `python <kit>/songmap.py <曲目文件> out/song`。听过原曲，再用拍点、段落和能量曲线选入点与镜头切点。按片长选段，不从零秒硬截。需要由音乐驱动动作时，可用 `songAt(SONG, t)` 读取歌曲的数据；用了选段时，把项目时间加上歌曲入点再查。有人声时混音要为人声让位，拟音只留对画面有帮助的部分。
