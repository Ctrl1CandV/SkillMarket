// exploded-layers (studio etude 02) — a flat poster editor bursts into an isometric stack of its own layers, then folds back into the
// finished poster. 1920x1080 @ 60fps, 9 s. DOM + inline SVG + CSS 3D: every edge and glyph stays vector-sharp.
// Default is b, the version the user chose; window.CUT = 'a' shows the hard-cut alternative.
// A/B variable = continuity ONLY (window.CUT):
//   a: hard cut from the flat UI to the exploded stack, and a hard cut from the stack to the finished poster;
//   b: one continuous shot — chrome slides away, the artboard tilts, layers separate, later fold back and fill frame.
// Copy, cursors, layer art, labels, depth blur and timing are identical in both.
import { register, ease, seg, lerp, clamp, kf, rng, loadFonts, mixHex } from '../../../kit/kit.js';
import { cursorAt } from '../../../kit/stage.js';

const W = 1920, H = 1080, FPS = 60, DUR = 9.0;
const CUT = window.CUT === 'a';
const F = '../fonts/';
await loadFonts([
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await document.fonts.load('400 22px "Noto Serif SC"', '边框标题近沙丘中远太阳天空');

// ---------- times ----------
const T_EXP = 2.6;   // explode starts (b) / cut (a)
const T_FOLD = 6.8;  // fold starts (b) / cut (a)
const AB = { x: 222, y: 171 };                    // artboard top-left inside the editor
const BLUE = '#4C8DFF', MEI = '#E5684B', ARNO = '#2F9E8F';

// ---------- layers (bottom -> top) ----------
const LAYERS = [
  { id: 'sky', en: 'Sky', zh: '天空', col: '#7FB7C9', svg: `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9DED8"/><stop offset="0.62" stop-color="#F1E4CE"/><stop offset="1" stop-color="#F3D6B4"/></linearGradient></defs><rect width="1200" height="750" fill="url(#g)"/>` },
  { id: 'sun', en: 'Sun', zh: '太阳', col: '#E5684B', svg: `<circle id="sunC" cx="820" cy="360" r="118" fill="#D8613C"/>` },
  { id: 'far', en: 'Far dunes', zh: '远沙丘', col: '#E3BE92', svg: `<path d="M0 470 C200 405 380 420 560 455 S900 400 1200 440 L1200 750 L0 750Z" fill="#E4C094"/>` },
  { id: 'mid', en: 'Mid dunes', zh: '中沙丘', col: '#CF9461', svg: `<path d="M0 548 C180 495 420 515 620 566 S1000 512 1200 552 L1200 750 L0 750Z" fill="#CD925F"/>` },
  { id: 'near', en: 'Near dunes', zh: '近沙丘', col: '#9C5636', svg: `<path d="M0 604 C260 560 520 588 760 640 S1080 598 1200 622 L1200 750 L0 750Z" fill="#9A5536"/>` },
  { id: 'title', en: 'Title', zh: '标题', col: '#F6EBDD', svg: `<g id="titleG"><text x="70" y="690" font-family="Inter Tight" font-weight="800" font-size="104" letter-spacing="-3" fill="#F6EBDD">ERG Nº 7</text><text x="74" y="728" font-family="Instrument Serif" font-style="italic" font-size="34" fill="#F3DCC4">a study in warm sand</text></g>` },
  { id: 'frame', en: 'Frame', zh: '边框', col: '#B9C2CC', svg: `<rect x="24" y="24" width="1152" height="702" fill="none" stroke="#F6EBDD" stroke-opacity="0.75" stroke-width="2"/><text x="1150" y="58" text-anchor="end" font-family="JetBrains Mono" font-size="16" letter-spacing="2" fill="#5E6E70">23°26′ N · DUSK</text>` },
];
const SUN = 1;

// ---------- DOM ----------
const stage = document.getElementById('stage');
stage.innerHTML = `
  <div id="void"></div>
  <div id="topbar" class="chrome"><div class="lights"><i style="background:#F2615A"></i><i style="background:#F5BE4F"></i><i style="background:#5BC85A"></i></div>
    <div class="ttl">Ridgeline — erg-no7.rdl</div><div class="share">Share</div></div>
  <div id="tools" class="chrome">${['M5 3 L5 19 L9 15 L12 21 L14 20 L11 14 L17 14Z', 'M4 6h16M4 12h16M4 18h10', 'M6 4h12M12 4v16', 'M12 4a8 8 0 1 0 0.01 0', 'M4 20 L20 4M4 4h6M4 4v6', 'M12 5v14M5 12h14'].map((d) => `<svg width="24" height="24" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="#8E949D" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`).join('')}</div>
  <div id="panel" class="chrome"><div class="hd">Layers<b>7</b></div>
    ${[...LAYERS].reverse().map((l, i) => `<div class="row" data-id="${l.id}" style="top:${64 + i * 46}px"><i style="background:${l.col}"></i>${l.en}<span class="eye"></span></div>`).join('')}
    <div class="slider" style="top:430px">Opacity<div class="track"><div class="fill" style="width:100%"></div><div class="knob" style="left:100%"></div></div></div>
    <div class="slider" style="top:500px">Grain<div class="track"><div class="fill" id="grainFill" style="width:22%"></div><div class="knob" id="grainKnob" style="left:22%"></div></div></div></div>
  <div id="statusbar" class="chrome">1200 × 750 · RGB · 100% · 2 collaborators</div>
  <div id="abLabel" class="chrome">ARTBOARD · ERG Nº 7</div>
  <div id="board">${LAYERS.map((l, i) => `<div class="layer" data-i="${i}"><div class="art"><svg viewBox="0 0 1200 750" width="1200" height="750">${l.svg}</svg>${i === SUN ? '<div class="sel" id="sel"><i style="left:-6px;top:-6px"></i><i style="right:-6px;top:-6px"></i><i style="left:-6px;bottom:-6px"></i><i style="right:-6px;bottom:-6px"></i></div>' : ''}</div><div class="edge"></div><div class="glass"></div><div class="mk" style="left:1199px;top:749px"></div></div>`).join('')}</div>
  <svg id="leaders" width="1920" height="1080"></svg>
  <div id="labels">${[...LAYERS].map((l, i) => `<div class="lab" data-i="${i}"><span class="n">0${i + 1}</span><span class="zh">${l.zh}</span><span class="en">${l.en}</span></div>`).join('')}</div>
  ${[['mei', MEI, 'Mei'], ['arno', ARNO, 'Arno']].map(([id, c, n]) => `<div class="cur" id="${id}"><svg width="30" height="34" viewBox="0 0 30 34"><path d="M2 2 L2 27 L8.8 21.2 L14.2 31.5 L18.8 29.2 L13.4 19 L22 19Z" fill="${c}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><div class="tag" style="background:${c}">${n}</div></div>`).join('')}
  <canvas id="grain" width="${W}" height="${H}"></canvas>`;

const $ = (s) => stage.querySelector(s), $$ = (s) => [...stage.querySelectorAll(s)];
const board = $('#board'), layers = $$('.layer'), labs = $$('.lab'), leaders = $('#leaders');
const sunC = $('#sunC'), titleG = $('#titleG'), sel = $('#sel');
const rows = Object.fromEntries($$('.row').map((r) => [r.dataset.id, r]));
leaders.innerHTML = LAYERS.map(() => '<line stroke="#5D646E" stroke-width="1.2"/><circle r="3.5" fill="#E7E9EC"/>').join('');
const lines = [...leaders.querySelectorAll('line')], dots = [...leaders.querySelectorAll('circle')];

const GT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), r = rng(9);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 90; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; })();
const gctx = $('#grain').getContext('2d'), gpat = gctx.createPattern(GT, 'repeat');

// ---------- cursors (screen space, flat editor only) ----------
const ROW_Y = (id) => 56 + 64 + [...LAYERS].reverse().findIndex((l) => l.id === id) * 46 + 21;
const SUN_SCR = [AB.x + 820, AB.y + 360];
const meiWP = [{ t: 0, x: 1240, y: 930 }, { t: 0.95, x: 1700, y: ROW_Y('sun'), click: true }, { t: 1.5, x: SUN_SCR[0] + 10, y: SUN_SCR[1] + 20, click: true },
  { t: 2.05, x: SUN_SCR[0] + 10, y: SUN_SCR[1] - 16, travel: 0.5, settle: 0 }, { t: 2.55, x: SUN_SCR[0] + 120, y: SUN_SCR[1] + 70 }];
const arnoWP = [{ t: 0, x: 420, y: 1000 }, { t: 1.75, x: AB.x + 300, y: AB.y + 668, click: true }, { t: 2.3, x: AB.x + 336, y: AB.y + 664, travel: 0.45, settle: 0 }, { t: 2.6, x: AB.x + 360, y: AB.y + 700 }];

// ---------- poses ----------
const FLAT = { cx: AB.x + 600, cy: AB.y + 375, ax: 0, az: 0, s: 1, gap: 0 };
const EXP = { cx: 880, cy: 700, ax: 60, az: -33, s: 0.7, gap: 66 };
const FINAL = { cx: 960, cy: 540, ax: 0, az: 0, s: 1.44, gap: 0 };
const mixPose = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, lerp(a[key], b[key], k)]));

function pose(t) {
  if (CUT) {
    if (t < T_EXP) return { p: FLAT, ui: 1, ex: 0 };
    if (t < T_FOLD) { // cut in at 88% spread and let it finish, so the new shot is not a frozen frame
      const k = seg(t, T_EXP, 0.9, ease.outSoft);
      return { p: { ...EXP, gap: EXP.gap * lerp(0.88, 1, k), az: EXP.az + (t - T_EXP) * 1.4 }, ui: 0, ex: 1 };
    }
    return { p: { ...FINAL, s: FINAL.s * (1 + 0.012 * (t - T_FOLD)) }, ui: 0, ex: 0 };
  }
  const ui = 1 - seg(t, T_EXP, 0.55, ease.in);
  const tilt = seg(t, T_EXP + 0.1, 1.15, ease.inOut);
  const spread = seg(t, T_EXP + 0.45, 1.0, ease.outSoft);
  const fold = seg(t, T_FOLD, 1.3, ease.inOut);
  const fill = seg(t, T_FOLD + 0.35, 1.25, ease.inOut);
  let p = mixPose(FLAT, EXP, tilt); p.gap = EXP.gap * spread; p.az += Math.max(0, t - T_EXP) * 1.4 * (1 - fold);
  if (t >= T_FOLD) { p = mixPose(p, { ...FINAL, s: p.s, cx: p.cx, cy: p.cy }, fold); p.gap = EXP.gap * (1 - fold); p.s = lerp(p.s, FINAL.s, fill); p.cx = lerp(p.cx, FINAL.cx, fill); p.cy = lerp(p.cy, FINAL.cy, fill); p.s *= 1 + 0.012 * Math.max(0, t - T_FOLD - 1.6); }
  return { p, ui, ex: t < T_FOLD ? spread : 1 - fold };
}

// ---------- per-frame ----------
function seek(t) {
  const { p, ui, ex } = pose(t);
  // chrome slides away in b, simply absent after the cut in a
  $('#topbar').style.transform = `translateY(${(-70 * (1 - ui)).toFixed(1)}px)`;
  $('#statusbar').style.transform = `translateY(${(60 * (1 - ui)).toFixed(1)}px)`;
  $('#tools').style.transform = `translateX(${(-80 * (1 - ui)).toFixed(1)}px)`;
  $('#panel').style.transform = `translateX(${(360 * (1 - ui)).toFixed(1)}px)`;
  $('#abLabel').style.opacity = ui.toFixed(3);
  for (const el of $$('.chrome')) el.style.visibility = ui > 0.001 ? 'visible' : 'hidden';
  $('#void').style.opacity = (1 - ui).toFixed(3);

  // editor interactions
  const selOn = seg(t, 1.0, 0.12, ease.out) * ui;
  rows.sun.style.background = `rgba(76,141,255,${(0.2 * seg(t, 1.0, 0.15)).toFixed(3)})`;
  rows.title.style.background = `rgba(47,158,143,${(0.16 * seg(t, 1.8, 0.15)).toFixed(3)})`;
  const sunDy = -36 * seg(t, 1.55, 0.5, ease.inOutSoft);
  sunC.setAttribute('cy', (360 + sunDy).toFixed(2));
  Object.assign(sel.style, { left: `${820 - 130}px`, top: `${360 + sunDy - 130}px`, width: '260px', height: '260px', opacity: selOn.toFixed(3) });
  titleG.setAttribute('transform', `translate(${(36 * seg(t, 1.85, 0.45, ease.inOutSoft)).toFixed(2)},0)`);
  const gk = 0.22 + 0.3 * seg(t, 0.2, 0.7, ease.inOutSoft) * 0; $('#grainFill').style.width = `${gk * 100}%`; $('#grainKnob').style.left = `${gk * 100}%`;

  // artboard pose
  board.style.transform = `translate(${(p.cx - 600).toFixed(2)}px, ${(p.cy - 375).toFixed(2)}px) rotateX(${p.ax.toFixed(3)}deg) rotateZ(${p.az.toFixed(3)}deg) scale(${p.s.toFixed(5)})`;
  // the selected layer rises through the stack to sit on top: opaque dunes above it would otherwise hide the very
  // layer the shot is about (01 verdict: never hide what the viewer is meant to read right now)
  const sunLift = (EXP.gap * 6 + 40) * seg(t, CUT ? T_EXP + 0.5 : T_EXP + 1.25, 0.95, ease.inOut) * clamp(ex * 1.2);
  const zs = layers.map((_, i) => i * p.gap + (i === SUN ? sunLift : 0));
  layers.forEach((el, i) => {
    el.style.transform = `translateZ(${zs[i].toFixed(2)}px)`;
    el.querySelector('.glass').style.opacity = (ex * (i === SUN ? 1 : 0.8)).toFixed(3);
    el.querySelector('.edge').style.opacity = ex.toFixed(3);
    // depth of field around the selected layer (the 04 verdict): only layers we are not reading go soft
    const blur = clamp(Math.abs(zs[i] - zs[SUN]) * 0.02, 0, 3.6) * ex * seg(t, 4.2, 0.8);
    const glow = i === SUN ? ` drop-shadow(0 0 ${(46 * seg(t, 4.5, 0.7) * ex).toFixed(1)}px rgba(232,104,60,0.55))` : '';
    el.querySelector('.art').style.filter = (blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '') + glow || 'none';
  });

  // labels: right column, leader lines to each layer's right corner (projected each frame)
  const labK = (i) => seg(t, (CUT ? T_EXP + 0.15 : T_EXP + 1.0) + i * 0.07, 0.45, ease.out) * clamp(ex * 1.5);
  layers.forEach((el, i) => {
    const r = el.querySelector('.mk').getBoundingClientRect(), k = labK(i), lab = labs[i];
    const ly = r.top, lx = 1500;
    lab.style.left = `${lx + 16}px`; lab.style.top = `${(ly - 11).toFixed(1)}px`;
    lab.style.opacity = k.toFixed(3); lab.style.transform = `translateX(${((1 - k) * 18).toFixed(1)}px)`;
    lab.querySelector('.zh').style.color = i === SUN ? '#F0A07F' : '#E7E9EC';
    const ln = lines[i], dt = dots[i];
    ln.setAttribute('x1', r.left + 6); ln.setAttribute('y1', ly); ln.setAttribute('x2', lerp(r.left + 6, lx, k)); ln.setAttribute('y2', ly); ln.setAttribute('opacity', k);
    dt.setAttribute('cx', r.left); dt.setAttribute('cy', ly); dt.setAttribute('opacity', k);
  });

  // cursors belong to the flat editor
  for (const [id, wp] of [['mei', meiWP], ['arno', arnoWP]]) {
    const c = cursorAt(t, wp), el = $('#' + id);
    el.style.transform = `translate(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px) scale(${(1 - 0.12 * c.press).toFixed(3)})`;
    el.style.opacity = (ui * seg(t, 0.05, 0.3)).toFixed(3);
  }

  const r = rng(Math.floor(t * FPS) + 5); gctx.clearRect(0, 0, W, H); gctx.save(); gctx.translate(-r() * 256, -r() * 256); gctx.fillStyle = gpat; gctx.fillRect(0, 0, W + 256, H + 256); gctx.restore();
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { cut: CUT } });
seek(0);
