"""Build 5 isolated Stage-5 carrier snapshots from frozen video-craft (v1.4.3 at HEAD).

Never modifies formal video-craft/ in the repository. All snapshots are written under:
    D:/Program Project/VideoCraftLab/evals/stage5-carrier/snapshots/<arm>/

Arms:
  - base:              Frozen video-craft at HEAD (v1.4.3)
  - arm1-rules:        Carrier 1 — concise rules (<=8 lines each) in SKILL.md & track guides
  - arm2-ref:          Carrier 2 — structured move cards + 4-style bright matrix in references/inspiration.md
  - arm3-dual-examples:Carrier 3 — 2 runnable dual-skin examples in examples/moves/ (zero single-skin bias)
  - arm4-kit:          Carrier 4 — verified helpers + defaults in kit/{kit.js,sound.js,narrate.py} + kit.md
"""
import hashlib
import io
import json
import shutil
import subprocess
import tarfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[4]
SNAP_ROOT = Path("D:/Program Project/VideoCraftLab/evals/stage5-carrier/snapshots")


def export_base(dest: Path, ref: str = "HEAD") -> str:
    rev = subprocess.check_output(["git", "rev-parse", "--short", ref], cwd=REPO_ROOT, text=True).strip()
    raw = subprocess.check_output(["git", "archive", "--format=tar", rev, "video-craft"], cwd=REPO_ROOT)
    if dest.exists():
        shutil.rmtree(dest)
    tmp = dest.parent / f"_tmp_{dest.name}"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=tmp, filter="data")
    (tmp / "video-craft").rename(dest)
    shutil.rmtree(tmp)
    return rev


def replace_once(path: Path, target: str, replacement: str):
    text = path.read_text(encoding="utf-8")
    if target not in text:
        raise RuntimeError(f"Target not found in {path}")
    if text.count(target) != 1:
        raise RuntimeError(f"Target matched {text.count(target)} times in {path}")
    path.write_text(text.replace(target, replacement, 1), encoding="utf-8", newline="\n")


def append_text(path: Path, addition: str):
    text = path.read_text(encoding="utf-8")
    if not text.endswith("\n"):
        text += "\n"
    path.write_text(text + addition, encoding="utf-8", newline="\n")


# ---------------------------------------------------------------------------
# ARM 1: Concise Text Rules (<=8 lines per touched file)
# ---------------------------------------------------------------------------
def build_arm1_rules(d: Path):
    # 1) SKILL.md: concise 6-line additions for bright multi-style promo + lesson invariants
    replace_once(
        d / "SKILL.md",
        "- 渲染帧速与分档：改稿与对同步阶段统一用 `render.mjs ... --draft`（`960×540 @ 15fps` 快渲预览）；**最终交付无论有无显卡，一律渲染 `1920×1080 @ 30fps` 高清母带**（无 `libx264` 时交付 WebM 并说明），绝不把 `--draft` 预览当作成片交付。",
        "- 渲染帧速与分档：改稿与对同步阶段统一用 `render.mjs ... --draft`（`960×540 @ 15fps` 快渲预览）；最终交付一律 `1920×1080` 高清母带（软件/界面微交互宣传片优先 `60fps`，讲题与常规片 `30fps`），绝不把 `--draft` 当成片交付。\n"
        "- **明暗与多风格硬约束**：暗色系较难做好，**默认优先明亮高调主底色**（仅在光学辉光或局部高对比反差时谨慎用暗底）；宣传片动手前须在四种明亮方向里择一定调（暖纸社论 / 瑞士纯白强网格 / 日光液态玻璃 / 工业拉丝铝蓝图），严禁多片都套暖纸 + 黑尾卡单一味道。",
    )
    replace_once(
        d / "references/explain-and-demo.md",
        "3. **100% 纯函数 `seek(t)`（严禁 CSS 过渡与关键帧动画）**：",
        "3. **高调多风格 + 局部放大证据 + 结尾骤静收尾**：\n"
        "   - 优先明亮高调底色，结尾落版可随风格选用纯白网格、磨砂珍珠白或拉丝金属铭牌，不必千篇一律切黑尾卡。\n"
        "   - 核心界面演示必须含至少一处 **≥1.8× 局部微距放大证据屏**（只放大关键控件与直接变化的结果，其余退后），界面微交互交付 **60 fps**，并按风格选定奏感（快切型 ≥18 镜/分，空间漫游型可连续运镜）。\n"
        "   - 结尾最后 2–3 秒切入品牌尾卡前，**抽空底鼓或主律动使响度骤降 ≥12 dB**，只留清脆余韵托住落版。\n"
        "4. **100% 纯函数 `seek(t)`（严禁 CSS 过渡与关键帧动画）**：",
    )
    replace_once(
        d / "references/course-and-stem.md",
        "3. **具象层次与尺度质感（拒绝裸线草图）**",
        "3. **固定参照层 + 连续参数演化 + 先反例/临界点再通解**\n"
        "   - 至少保留一层跨镜不动的物理/几何参照系（标尺、轴网、观察者或界面），核心物理量必须由 `seek(t)` 驱动**真实连续演化**（严禁只换静态文字标签充当动画）。\n"
        "   - 优先用肉眼可见的反例、极限态或临界穿越瞬间立住直觉，再引出定量规律；每条口播生成后须核查句首无拖沓重吸气声且无多音字误读。\n"
        "4. **具象层次与尺度质感（拒绝裸线草图）**",
    )


# ---------------------------------------------------------------------------
# ARM 2: Structured Reference Cards + 4-Style Matrix in inspiration.md ONLY
# ---------------------------------------------------------------------------
def build_arm2_ref(d: Path):
    card_promo = """
### 实测招式卡 · 四套零重合明亮高调宣传风格矩阵（打破单一模板味）
- **核心原则**：暗色系较难做好，宣传片默认优先明亮高调主底色，动手前先按产品气质选定一套零重合基因，避免多片同味：

| 风格档位 | 主底色与材质 | 字体与运动语法 | 节奏与音色 | 落版方式（非黑同样高级） |
|---|---|---|---|---|
| **A · 暖纸社论快切** | 暖米白纸底 `#FAF7F2` + 珊瑚/祖母绿 | 衬线/无衬线混排；`0.25 s` 定锚闪切 + 浮出放大控件 | `120 BPM` Synth-House 恒压，尾段抽鼓降 `≥15 dB` | 曜石黑或深炭反色尾卡 |
| **B · 瑞士包豪斯纯白网格** | 纯白 `#FFFFFF` + 2.5px 实黑 Bento 线 + 克莱因蓝/信号黄/红 | 极粗全大写几何无衬线；机械断拍硬切 + `0.22 s` 撞色闪切 | `132 BPM` 干脆打击乐/木琴，尾段骤降 `≥20 dB` | **纯白瑞士网格高调落版** |
| **C · 日光液态玻璃空间** | 天雾渐变 + 磨砂珍珠半透明玻璃（零黑框） | 极细宽字距无衬线；零硬切连续 Z 轴空间推拉与浮层视差 | `96 BPM` 日光电钢和弦 + 玻璃风铃，尾段轻落 `≥15 dB` | **日光珍珠白悬浮落版** |
| **D · 工业硬件与蓝图拉丝铝** | 工程蓝图 `#F2F7FD` → CNC 拉丝银铝 `#E2E5E9` + 安全橙 | 机械等宽规格字；扫描线剥离 + 微距旋钮咔嗒 + 跳线连接 | `110 BPM` 模拟电音 Funk + 旋钮滤波实扫，尾段降 `≥20 dB` | **四螺丝 CNC 铝铭牌落版** |

- **关键实测数字**：
  - 核心证据镜头必须放大至 **1.8×–2.5×**（例如 1080p 下只取关键控件与它直接改变的曲线/结果，留足呼吸边距不裁字），微交互优先 `60 fps`。
  - 结尾前 `2.0–3.0 s` 抽空鼓组/贝斯，制造 **−12 至 −30 dB** 的响度落差再出品牌名。
- **什么时候别用**：风格 C（连续运镜低对比）不适合需要高密数据对比的开发者压测表；风格 B（强黑线网格）不适合柔和消费类情绪短片。
"""
    card_lesson = """
### 实测招式卡 · 固定参照层 + 连续参数穿越临界点（防幻灯片换标签）
- **它怎么做**：
  - `0–4 s` 用现实场景或直观反例立住问题（例如先展示静止或退化情形，不急着抛定义）；
  - `4–18 s` **锁定一层跨镜不动的参照系**（如固定刻度标尺、观察者站位、分界面法线），让单一物理/数学控制参数随 `t` **真正连续变化**并**穿越临界点**（波前实时压缩→掠过观察者瞬间拉长、入射角滑过临界角发生全反射），实时同步更新旁侧读数与两条以内语义色；
  - `18–25 s` 把刚演透的机制无缝套回现实尺度或通式收口，全程不套 `drawChapterTitle`/`drawStageBackground` 幻灯片外壳。
- **声音细节**：克隆人声每条 cue 开头常带 0.4–0.9 s 吸气声，须裁净至真实发声前 20 ms 并做平滑淡入；多音字逐个改写为无歧义口语词。
- **什么时候别用**：纯历史脉络或无连续变量的概念罗列，不要硬造假滑块。
"""
    replace_once(
        d / "references/inspiration.md",
        "## 软件演示与产品宣传\n",
        "## 软件演示与产品宣传\n" + card_promo,
    )
    replace_once(
        d / "references/inspiration.md",
        "## 讲题与科普\n",
        "## 讲题与科普\n" + card_lesson,
    )


# ---------------------------------------------------------------------------
# ARM 3: Two Runnable Dual-Skin Examples in examples/moves/ (Anti-Copy!)
# ---------------------------------------------------------------------------
def build_arm3_dual_examples(d: Path):
    # 1) Promo dual-skin example: macro-evidence-dual (Swiss Bauhaus vs Industrial Aluminum)
    ex1 = d / "examples/moves/macro-evidence-dual"
    ex1.mkdir(parents=True, exist_ok=True)
    (ex1 / "brief.md").write_text(
        "# macro-evidence-dual · 双皮肤局部微距证据 + 抽鼓高调落版（6.0 s @ 60fps）\n\n"
        "- **解决什么问题**：防止所有宣传片长成同一套“暖纸 + 120 BPM + 黑尾卡”味道，同时示范 ≥1.8× 局部放大证据屏与结尾骤静落版。\n"
        "- **双皮肤切换**：打开 `index.html?skin=swiss` 看**风格 B（纯白瑞士包豪斯强网格 + 纯白落版）**，`index.html?skin=industrial` 看**风格 D（CNC 拉丝银铝 + 安全橙 + 铝铭牌落版）**——同一招式结构，视觉基因 100% 独立。\n"
        "- **只借结构，不抄产品与色值**：借“全局概览 → 1.85× 微距推入交互滑块/读数实时联动 → 4.2 s 抽鼓骤静切高调非黑尾卡”的时间结构，替换为你自己的产品、指标与专属风格。\n",
        encoding="utf-8",
        newline="\n",
    )
    (ex1 / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><title>macro-evidence-dual</title>\n'
        '<style>html,body{margin:0;width:1920px;height:1080px;overflow:hidden}canvas{display:block}</style>\n'
        '<canvas id="cv" width="1920" height="1080"></canvas>\n'
        '<script type="module" src="scene.js"></script>\n',
        encoding="utf-8",
        newline="\n",
    )
    (ex1 / "scene.js").write_text(
        """// Dual-skin Move A reference: identical 6s macro-evidence + bright end-card structure in 2 completely distinct bright skins.
// Switch via ?skin=swiss (default) or ?skin=industrial — borrow the camera/timing structure, never copy the product or palette.
import { register, clamp, lerp, ease, frameTime } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 6.0;
const SKIN = new URLSearchParams(location.search).get('skin') === 'industrial' ? 'industrial' : 'swiss';
const SKINS = {
  swiss:      { bg: '#FFFFFF', panel: '#FFFFFF', ink: '#0A0A0A', accent: '#0044FF', hi: '#FFD600', rule: '#0A0A0A', radius: 0 },
  industrial: { bg: '#E2E5E9', panel: '#EEF1F4', ink: '#1B1E23', accent: '#FF5500', hi: '#0077CC', rule: '#8E96A2', radius: 18 },
};
const S = SKINS[SKIN];
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const span = (t, a, b, e = ease.out) => e(clamp((t - a) / Math.max(1e-6, b - a)));

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (r <= 0) { ctx.rect(x, y, w, h); return; }
  ctx.roundRect(x, y, w, h, r);
}

function drawWorkspace(t) {
  const ft = frameTime(t, FPS);
  const val = lerp(24, 96, span(t, 1.4, 3.5, ease.inOut));
  const valInt = Math.round(lerp(24, 96, span(ft, 1.4, 3.5, ease.inOut)));

  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, W, H);

  // Macro 1.85x focus onto the interactive control & reactive bar cluster during 0.9..4.1s
  const zoomP = span(t, 0.9, 1.5, ease.inOut);
  const scale = lerp(1.0, 1.85, zoomP);
  const fx = lerp(W * 0.5, 1140, zoomP);
  const fy = lerp(H * 0.5, 560, zoomP);

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(scale, scale);
  ctx.translate(-fx, -fy);

  // Main workspace card
  rrect(220, 180, 1480, 720, S.radius);
  ctx.fillStyle = S.panel; ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = SKIN === 'swiss' ? 3 : 2; ctx.stroke();

  // Left context column (retreats visually as camera focuses right)
  ctx.fillStyle = S.ink;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(SKIN === 'swiss' ? 'GRID ENGINE 04' : 'CHASSIS // UNIT-B', 280, 290);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 1 ? S.hi : 'rgba(10,10,10,0.08)';
    ctx.fillRect(280, 350 + i * 95, 420, 62);
  }

  // Right focal interactive control + reactive live readout (center around x=1140, y=560)
  rrect(790, 280, 780, 540, S.radius);
  ctx.fillStyle = SKIN === 'swiss' ? '#F6F7FA' : '#181C22';
  ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = SKIN === 'swiss' ? S.ink : '#FFB000';
  ctx.font = '700 64px ui-monospace, monospace';
  ctx.fillText(`${valInt}%`, 840, 390);

  // Reactive bar chart driven continuously by slider
  for (let b = 0; b < 8; b++) {
    const bh = 40 + ((b + 1) / 8) * (val * 2.1);
    ctx.fillStyle = b >= 6 ? S.accent : (SKIN === 'swiss' ? S.ink : '#FFB000');
    ctx.fillRect(840 + b * 84, 650 - bh, 56, bh);
  }

  // Slider track & thumb
  const sx = 840, sw = 660, sy = 735;
  ctx.fillStyle = 'rgba(128,128,128,0.35)';
  ctx.fillRect(sx, sy - 6, sw, 12);
  const tx = sx + sw * ((val - 24) / 72);
  ctx.fillStyle = S.accent;
  ctx.fillRect(sx, sy - 6, tx - sx, 12);
  ctx.beginPath(); ctx.arc(tx, sy, 18, 0, Math.PI * 2);
  ctx.fillStyle = S.accent; ctx.fill();
  ctx.restore();
}

function drawBrightEndCard(t) {
  const p = span(t, 4.2, 4.7, ease.out);
  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = p;
  rrect(W / 2 - 440, H / 2 - 180, 880, 360, S.radius);
  ctx.fillStyle = S.panel; ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = S.accent;
  ctx.fillRect(W / 2 - 440, H / 2 - 180, 880 * p, 10);
  ctx.fillStyle = S.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 108px system-ui, sans-serif';
  ctx.fillText(SKIN === 'swiss' ? 'YOUR BRAND' : 'UNIT-04', W / 2, H / 2 - 12);
  ctx.font = '600 24px ui-monospace, monospace';
  ctx.fillText('HIGH-KEY END CARD · ZERO DARK TEMPLATE', W / 2, H / 2 + 84);
  ctx.restore();
}

function seek(t) {
  if (t < 4.2) drawWorkspace(t);
  else drawBrightEndCard(t);
}

register({ width: W, height: H, fps: FPS, duration: DUR, seek });
seek(0);
""",
        encoding="utf-8",
        newline="\n",
    )

    # 2) Lesson dual-skin example: anchor-critical-dual (Ivory Math vs Blueprint Optics)
    ex2 = d / "examples/moves/anchor-critical-dual"
    ex2.mkdir(parents=True, exist_ok=True)
    (ex2 / "brief.md").write_text(
        "# anchor-critical-dual · 固定参照层 + 连续参数穿越临界点（7.0 s @ 30fps）\n\n"
        "- **解决什么问题**：避免讲题做成静态卡片或照搬 `stem-lesson` 幻灯片外壳；示范“跨镜不动参照系 + 单参数连续演化穿越临界点 + 双语义色”。\n"
        "- **双皮肤切换**：`index.html?skin=ivory`（象牙讲义白）与 `index.html?skin=blueprint`（工程制图蓝图），零 `drawChapterTitle`/`drawStageBackground` 模板壳。\n"
        "- **只借结构，不抄题材**：把本例的连续参数 `param(t)` 替换成你题目的物理/数学变量（如波源速度、入射角、采样间隔）。\n",
        encoding="utf-8",
        newline="\n",
    )
    (ex2 / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><title>anchor-critical-dual</title>\n'
        '<style>html,body{margin:0;width:1920px;height:1080px;overflow:hidden}canvas{display:block}</style>\n'
        '<canvas id="cv" width="1920" height="1080"></canvas>\n'
        '<script type="module" src="scene.js"></script>\n',
        encoding="utf-8",
        newline="\n",
    )
    (ex2 / "scene.js").write_text(
        """// Dual-skin Move B reference: fixed spatial anchor + continuous parameter sweeping across a critical threshold.
// Switch via ?skin=ivory (default) or ?skin=blueprint — zero stem-lesson shell.
import { register, clamp, lerp, ease } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 30, DUR = 7.0;
const SKIN = new URLSearchParams(location.search).get('skin') === 'blueprint' ? 'blueprint' : 'ivory';
const PAL = SKIN === 'blueprint'
  ? { bg: '#EFF5FC', grid: 'rgba(0,95,180,0.12)', ink: '#0E2A47', semA: '#0066CC', semB: '#E54826' }
  : { bg: '#FBF9F4', grid: 'rgba(20,24,32,0.08)', ink: '#141820', semA: '#1D4ED8', semB: '#D9532F' };
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

function seek(t) {
  ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);

  // Fixed reference anchor layer (never moves across the entire shot)
  ctx.strokeStyle = PAL.grid; ctx.lineWidth = 1.5;
  for (let x = 120; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 80); ctx.lineTo(x, H - 180); ctx.stroke(); }
  for (let y = 120; y < H - 160; y += 80) { ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(W - 80, y); ctx.stroke(); }

  // Fixed boundary axis + critical threshold marker at x = 960
  const cx = 960, cy = 490;
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, 130); ctx.lineTo(cx, 850); ctx.stroke();
  ctx.setLineDash([]);

  // Continuous control parameter p in [0.2 .. 1.6], crossing critical value p = 1.0 at t = 3.8s!
  const u = clamp((t - 0.6) / 5.4);
  const param = lerp(0.2, 1.6, ease.inOut(u));
  const crossed = param >= 1.0;

  // Dynamic continuous geometry directly governed by `param`
  const r = 180;
  ctx.beginPath();
  ctx.arc(cx - 260 + param * 260, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = crossed ? 'rgba(229,72,38,0.16)' : 'rgba(29,78,216,0.14)';
  ctx.fill();
  ctx.strokeStyle = crossed ? PAL.semB : PAL.semA;
  ctx.lineWidth = 5; ctx.stroke();

  // Live quantitative capsule anchored beside object (leaving bottom 150px clear for captions)
  ctx.fillStyle = crossed ? PAL.semB : PAL.semA;
  ctx.font = '700 32px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`p = ${param.toFixed(2)}  ${crossed ? '→ 临界态已越过' : '→ 连续演化中'}`, 140, 140);
}

register({ width: W, height: H, fps: FPS, duration: DUR, seek });
seek(0);
""",
        encoding="utf-8",
        newline="\n",
    )

    append_text(
        d / "examples/moves/README.md",
        "\n### 双皮肤高调单招（防单外观抄皮）\n"
        "- [macro-evidence-dual](macro-evidence-dual/brief.md)：同一“全局→1.85×微距证据→高调非黑落版”结构提供 `?skin=swiss`（瑞士纯白网格）与 `?skin=industrial`（CNC 拉丝银铝）两套零重合皮肤。\n"
        "- [anchor-critical-dual](anchor-critical-dual/brief.md)：同一“固定参照层 + 连续参数穿越临界点”结构提供 `?skin=ivory` 与 `?skin=blueprint` 两套皮肤，不使用幻灯片外壳。\n",
    )


# ---------------------------------------------------------------------------
# ARM 4: Kit Helpers + Defaults (kit.js, sound.js, narrate.py, kit.md)
# ---------------------------------------------------------------------------
def build_arm4_kit(d: Path):
    # 1) kit/kit.js: add span(t, a, b, e), uiMotion presets (Material 3 / Carbon), macroFocus helper
    replace_once(
        d / "kit/kit.js",
        "// progress of a segment that starts at t0 and lasts dur seconds\nexport const seg = (t, t0, dur, e = ease.out) => e(clamp((t - t0) / dur));",
        "// progress of a segment that starts at t0 and lasts dur seconds\n"
        "export const seg = (t, t0, dur, e = ease.out) => e(clamp((t - t0) / dur));\n"
        "// progress across absolute time span [t0, t1] (prevents seg duration vs end-time confusion)\n"
        "export const span = (t, t0, t1, e = ease.out) => e(clamp((t - t0) / Math.max(1e-6, t1 - t0)));\n"
        "// Material 3 / Carbon UI motion curves for 60fps interface micro-interactions\n"
        "export const uiMotion = {\n"
        "  decel: bezier(0.05, 0.7, 0.1, 1.0),\n"
        "  std:   bezier(0.2, 0.0, 0.0, 1.0),\n"
        "  snap:  bezier(0.0, 0.0, 0.2, 1.0),\n"
        "  spring:(s) => spring(s, { stiffness: 320, damping: 24 }),\n"
        "};\n"
        "// Smoothly zoom a 2D canvas onto focal UI point (fx, fy) at magnification `scale` (e.g. 1.8..2.4)\n"
        "export function macroFocus(ctx, W, H, fx, fy, scale, p) {\n"
        "  const s = lerp(1, scale, p);\n"
        "  ctx.translate(W * 0.5, H * 0.5);\n"
        "  ctx.scale(s, s);\n"
        "  ctx.translate(-lerp(W * 0.5, fx, p), -lerp(H * 0.5, fy, p));\n"
        "}",
    )

    # 2) kit/sound.js: add tailDrop(bus, tDrop, { dur, targetDb }) for clean >=12 dB end-card breathing drop
    replace_once(
        d / "kit/sound.js",
        "// lower a bus during [a, b] regions (e.g. music under the voice): depth in dB, ramps in seconds",
        "// Drop a bus smoothly by targetDb (default -18 dB) at tDrop so the closing title card breathes cleanly\n"
        "export function tailDrop(bus, tDrop, { dur = 0.28, targetDb = -18, base = null } = {}) {\n"
        "  const param = bus?.gain;\n"
        "  if (!param) return;\n"
        "  const g0 = base ?? param.value;\n"
        "  const low = Math.max(0.0001, g0 * Math.pow(10, targetDb / 20));\n"
        "  param.setValueAtTime(g0, Math.max(0, tDrop));\n"
        "  param.exponentialRampToValueAtTime(low, Math.max(0.005, tDrop + dur));\n"
        "}\n"
        "// lower a bus during [a, b] regions (e.g. music under the voice): depth in dB, ramps in seconds",
    )

    # 3) kit/narrate.py: upgrade trim() with adaptive leading-breath trimming + 20 ms cosine fade-in (default ON!)
    replace_once(
        d / "kit/narrate.py",
        '''def trim(raw, rate, below_peak_db=40, floor_db=-60):
    """Trim the outer edges only, keeping every pause inside the line. Returns (pcm bytes, longest inner gap, start_sec)."""
    s = array("h")
    s.frombytes(raw)
    if sys.byteorder == "big":
        s.byteswap()
    width = rate // 100
    power = [sum(x * x for x in s[i:i + width]) / max(1, len(s[i:i + width])) for i in range(0, len(s), width)]
    if not power or max(power) <= 0:
        raise ValueError("silent take")
    thresh = max(max(power) * 10 ** (-below_peak_db / 10), (32768 * 10 ** (floor_db / 20)) ** 2)
    active = [k * width for k, p in enumerate(power) if p > thresh]
    if not active:
        raise ValueError("silent take")
    gaps = [(b - a) / rate for a, b in zip(active, active[1:])]
    start, end = max(0, active[0] - 6 * width), min(len(s), active[-1] + 17 * width)
    return raw[start * 2:end * 2], max(gaps, default=0), start / rate''',
        '''def trim(raw, rate, below_peak_db=40, floor_db=-60):
    """Trim outer silence and cue-start cloned-voice inhales with adaptive valley backtrack + 20 ms cosine fade."""
    import math as _math
    s = array("h")
    s.frombytes(raw)
    if sys.byteorder == "big":
        s.byteswap()
    width = max(1, rate // 100)  # 10 ms hop
    win = width * 2              # 20 ms RMS window
    power = [sum(x * x for x in s[i:i + width]) / max(1, len(s[i:i + width])) for i in range(0, len(s), width)]
    if not power or max(power) <= 0:
        raise ValueError("silent take")
    thresh = max(max(power) * 10 ** (-below_peak_db / 10), (32768 * 10 ** (floor_db / 20)) ** 2)
    active = [k * width for k, p in enumerate(power) if p > thresh]
    if not active:
        raise ValueError("silent take")
    gaps = [(b - a) / rate for a, b in zip(active, active[1:])]

    # Adaptive leading-breath trim: find first sustained real speech (> -22 dBFS over 60 ms),
    # then backtrack up to 90 ms to the quiet valley between inhale and first consonant.
    rms_db = [
        10.0 * _math.log10(max(1e-12, sum(x * x for x in s[i:i + win]) / (max(1, len(s[i:i + win])) * 32768.0 * 32768.0)))
        for i in range(0, max(1, len(s) - win), width)
    ]
    onset_hop = active[0] // width
    for h in range(max(0, len(rms_db) - 6)):
        if sum(rms_db[h:h + 6]) / 6.0 > -22.0 and rms_db[h] > -24.0:
            onset_hop = h
            break
    start_hop = onset_hop
    while start_hop > 0 and (onset_hop - start_hop) < 9 and rms_db[start_hop - 1] > -42.0:
        if rms_db[start_hop - 1] < -38.0 and rms_db[start_hop] > rms_db[start_hop - 1]:
            break
        start_hop -= 1

    start = max(0, start_hop * width - 2 * width)  # 20 ms pre-consonant cushion
    end = min(len(s), active[-1] + 10 * width)     # 100 ms natural tail
    seg_s = array("h", s[start:end])
    fi = min(2 * width, len(seg_s) // 4)
    fo = min(int(2.5 * width), len(seg_s) // 4)
    for i in range(fi):
        seg_s[i] = int(round(seg_s[i] * 0.5 * (1.0 - _math.cos(_math.pi * i / max(1, fi)))))
    for i in range(fo):
        idx = len(seg_s) - fo + i
        seg_s[idx] = int(round(seg_s[idx] * 0.5 * (1.0 + _math.cos(_math.pi * i / max(1, fo)))))
    if sys.byteorder == "big":
        seg_s.byteswap()
    return seg_s.tobytes(), max(gaps, default=0), start / rate''',
    )

    # 4) references/kit.md: document the new helpers concisely
    replace_once(
        d / "references/kit.md",
        "| `seg(t, t0, dur, ease)` | 从 t0 开始、持续 dur 的进度（0–1） |",
        "| `seg(t, t0, dur, ease)` / `span(t, t0, t1, ease)` | 持续 `dur` 或绝对区间 `[t0, t1]` 的 0–1 进度 |\n"
        "| `uiMotion.{decel,std,snap,spring}` / `macroFocus(ctx, W, H, fx, fy, scale, p)` | 60fps 界面微交互曲线与平滑局部微距放大相机（推荐 `scale = 1.8–2.4`） |",
    )
    replace_once(
        d / "references/kit.md",
        "| `voice(m, t, id)`、`duck(bus, regions, {depth})`、`sidechain(bus, beatTimes, {depth, attack, release})` | 配音、台词闪避与独立于 `duck` 的节拍侧链呼吸（作用于 `bus.sc`） |",
        "| `voice(m, t, id)`、`duck(bus, regions, {depth})`、`sidechain(...)`、`tailDrop(bus, tDrop, {targetDb})` | 配音、闪避、节拍侧链与尾卡前自动骤降（默认 `-18 dB`） |",
    )


# ---------------------------------------------------------------------------
# ARM COMBO (Stage 5 Step 2 Winning Fusion):
#   arm1-rules (100% activation creative/aesthetic/structural rules)
# + arm4-kit   (default breath-trim in narrate.py + span/uiMotion/macroFocus/tailDrop)
# + arm2-ref   (4-style zero-overlap high-key matrix explicitly routed BY arm1-rules)
# + opener 4-line hook/scale/tail-drop rule in cinematography.md
# ---------------------------------------------------------------------------
def build_arm_combo(d: Path):
    # Start with arm4-kit (kit.js, sound.js, narrate.py, kit.md) + arm2-ref (inspiration.md 4-style matrix)
    build_arm4_kit(d)
    build_arm2_ref(d)

    # Layer refined arm1-rules that EXPLICITLY route to the 4-style matrix & kit helpers!
    replace_once(
        d / "SKILL.md",
        "- 渲染帧速与分档：改稿与对同步阶段统一用 `render.mjs ... --draft`（`960×540 @ 15fps` 快渲预览）；**最终交付无论有无显卡，一律渲染 `1920×1080 @ 30fps` 高清母带**（无 `libx264` 时交付 WebM 并说明），绝不把 `--draft` 预览当作成片交付。",
        "- 渲染帧速与分档：改稿与对同步阶段统一用 `render.mjs ... --draft`（`960×540 @ 15fps` 快渲预览）；最终交付一律 `1920×1080` 高清母带（软件/产品宣传与高节奏片头优先 `60fps`，讲题与常规片 `30fps`），绝不把 `--draft` 当成片交付。\n"
        "- **明暗与四风格路由硬约束**：暗色系较难做好，**默认优先明亮高调主底色**（仅在光学辉光或局部高对比反差时谨慎用暗底）；做宣传片或片头前，先查 [inspiration.md](references/inspiration.md) 的**四套零重合明亮高调风格矩阵**（A 暖纸社论 / B 瑞士纯白强网格 / C 日光液态玻璃 / D 工业拉丝铝蓝图）择一定调并写进 `brief.md`，严禁不同题材都套同一套暖纸 + 黑尾卡或暗黑仪表盘。",
    )
    replace_once(
        d / "references/explain-and-demo.md",
        "3. **100% 纯函数 `seek(t)`（严禁 CSS 过渡与关键帧动画）**：",
        "3. **明亮四风格择一 + ≥1.8× 局部微距证据 + 结尾骤静收尾**：\n"
        "   - 动手前按 [inspiration.md](inspiration.md) 四套明亮高调风格矩阵择一（暖纸社论 / 瑞士纯白网格 / 日光液态玻璃 / 工业拉丝铝），结尾落版优先匹配风格的高调非黑尾卡（纯白网格 / 珍珠白磨砂 / 铝铭牌），不千篇一律切暗黑尾卡。\n"
        "   - 核心演示必须含至少一处 **≥1.8× 局部微距放大证据屏**（可直接调 `kit.js` 的 `macroFocus` + `uiMotion` + `span`，手机 App 放真机里并推近屏内大字交互，其余界面退后），界面微交互交付 **`60 fps`**。\n"
        "   - 结尾最后 2–3 秒切入品牌尾卡前，抽空底鼓/主律动或调 `sound.js` 的 `tailDrop(m.music, tDrop, { targetDb: -18 })` 使响度骤降 **≥12 dB**，留清脆余韵托住落版。\n"
        "4. **100% 纯函数 `seek(t)`（严禁 CSS 过渡与关键帧动画）**：",
    )
    replace_once(
        d / "references/course-and-stem.md",
        "3. **具象层次与尺度质感（拒绝裸线草图）**",
        "3. **明亮清晰底色 + 固定参照层 + 连续参数穿越临界点**\n"
        "   - 无强烈光学辉光或夜空物理需要时，**优先明亮清透底色**（象牙白、讲义纸白或工程浅蓝图），避免默认全暗夜空；不使用 `drawChapterTitle`/`drawStageBackground` 幻灯片外壳。\n"
        "   - 至少保留一层跨镜不动的物理/几何参照系（标尺、轴网、观察者或分界面），核心物理量由 `seek(t)` 驱动**真实连续演化并穿越临界点/反例**（严禁静态卡片换标签）；`narrate.py` 已默认开启句首吸气修剪，口播前仍须逐处消清多音字。\n"
        "4. **具象层次与尺度质感（拒绝裸线草图）**",
    )
    replace_once(
        d / "references/cinematography.md",
        "## 二、用镜头交代空间与因果",
        "### 4. 高节奏片头三条硬规格（仅用于 8–15 秒栏目/发布会片头）\n"
        "- **前 2 秒瞬时起势 + 极巨→极微尺度反差**：绝不做 1 镜到底慢爬；首镜 ≤1.5 秒直接抛核心符号或巨字，用快慢切镜反差（如 0.25 s 节拍硬切配慢推聚焦）在 `60 fps` 下推进，优先明亮高调主色或克制高反差版面。\n"
        "- **文字即物件 + 尾拍锁扣骤静**：最后 2–3 秒用 `sound.js` 的 `tailDrop` 抽空底鼓骤降 ≥12 dB，把主视觉母题或几何线条收拢锁扣成干净片名落版。\n\n"
        "## 二、用镜头交代空间与因果",
    )


def digest_tree(root: Path) -> dict:
    out = {}
    for p in sorted(root.rglob("*")):
        if p.is_file():
            with p.open("rb") as f:
                out[p.relative_to(root).as_posix()] = hashlib.file_digest(f, "sha256").hexdigest()
    return out


def main():
    SNAP_ROOT.mkdir(parents=True, exist_ok=True)
    builders = [
        ("base", None),
        ("arm1-rules", build_arm1_rules),
        ("arm2-ref", build_arm2_ref),
        ("arm3-dual-examples", build_arm3_dual_examples),
        ("arm4-kit", build_arm4_kit),
        ("arm-combo", build_arm_combo),
    ]
    manifest = {}
    for name, fn in builders:
        dest = SNAP_ROOT / name
        rev = export_base(dest, "HEAD")
        if fn:
            fn(dest)
        # Quick syntax verify on modified JS/Python
        if name in ("arm4-kit", "arm-combo"):
            subprocess.run(["node", "--check", str(dest / "kit/kit.js")], check=True)
            subprocess.run(["node", "--check", str(dest / "kit/sound.js")], check=True)
            subprocess.run(["python", "-m", "py_compile", str(dest / "kit/narrate.py")], check=True)
        if name == "arm3-dual-examples":
            subprocess.run(["node", "--check", str(dest / "examples/moves/macro-evidence-dual/scene.js")], check=True)
            subprocess.run(["node", "--check", str(dest / "examples/moves/anchor-critical-dual/scene.js")], check=True)
        manifest[name] = {"base_rev": rev, "files": len(digest_tree(dest))}
        print(f"Built snapshot: {name:20s} (from {rev}) -> {dest}")
    (SNAP_ROOT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
