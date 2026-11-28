// editorial-cuts (studio etude 01) — warm-paper editorial typography, beat-cut montage, highlighter sweeps. 1920x1080 @ 60fps, 9 s.
// Default is c, the version the user chose; window.CAM = 'a' | 'b' shows the compared alternatives.
// A/B variable = camera model ONLY (window.CAM):
//   a: every shot is a composed frame; the camera never moves (layout fits the frame).
//   b: the same plates are a physical page the camera travels over — pushes, crops at the frame edge, tracking,
//      and a final pull-back that reveals the sheet lying on a table.
// Copy, cut times, element animations, fonts and colours are identical in both.
import { register, ease, seg, lerp, clamp, kf, rng, loadFonts } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 9.0;
const CAM = ['a', 'b'].includes(window.CAM) ? window.CAM : 'c';
const C = { ink: '#16171A', mute: '#8C887E', faint: '#C2BDB1', citron: '#D3E59B', coral: '#F3B39A', teal: '#1D5952', black: '#121316', red: '#C2432F', paperInk: '#EFECE5' };
const F = '../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await Promise.all(['400 40px "Noto Serif SC"', '600 40px "Noto Serif SC"'].map((f) => document.fonts.load(f, '光的形状')));

const stage = document.getElementById('stage');
const $ = (root, sel) => root.querySelector(sel);
const $$ = (root, sel) => [...root.querySelectorAll(sel)];

// ---------- plates (each is a 1920x1080 page region) ----------
function plate(t0, t1, cls, html) {
  const el = document.createElement('div'); el.className = 'plate ' + cls; el.innerHTML = html; stage.appendChild(el);
  return { el, t0, t1 };
}
const S1 = plate(0, 1.7, 'paper', `
  <div class="abs mono" style="left:150px;top:58px">Studio Notes</div>
  <div class="abs mono" style="right:150px;top:58px">Issue 07 — Nov 2026</div>
  <div class="rule" data-r="0" style="left:150px;top:108px;width:1620px"></div>
  <div class="abs line serif" style="left:152px;top:318px;font-size:64px;font-style:italic;color:${C.mute}"><span class="in" data-rise="0.00">a field study in</span></div>
  <div class="abs line sans" style="left:140px;top:404px;font-size:178px;font-weight:800">
    <span class="in" data-rise="0.06"><span class="w">The</span> <span class="w">Shape</span> <span class="w">of</span> <span class="w" id="s1hl">Light</span><span class="hl" data-for="s1hl" data-at="0.58" data-col="${C.citron}"></span></span></div>
  <div class="abs line zh" style="left:154px;top:640px;font-size:46px;color:#3A3A3C"><span class="in" data-rise="0.92">光的形状 · 一份关于光的慢速观察</span></div>
  <div class="abs mono" style="left:1560px;top:330px;line-height:1.7;font-size:18px;color:${C.mute}">Fig. 1<br>North window<br>06:00 – 18:00</div>
  <div class="rule" data-r="0.2" style="left:150px;top:958px;width:1620px"></div>
  <div class="abs mono" style="left:150px;top:984px">35.68°N  139.69°E</div>
  <div class="abs mono" style="right:150px;top:984px">P. 01</div>`);

// beat-cut montage: six cards of 0.25 s (15 frames) each
const MT = 1.7, MB = 0.25;
const cardsSpec = [
  ['paper', `<div class="abs line serif ctr" style="left:960px;top:560px;font-size:460px"><span class="in"><span class="w" id="m0">Dawn</span><span class="hl" data-for="m0" data-at="-1" data-col="${C.citron}"></span></span></div>
             <div class="abs mono" style="right:150px;top:110px">05:42</div>`],
  ['', `<div class="abs mono ctr" style="left:960px;top:540px;font-size:66px;letter-spacing:0.08em;color:${C.paperInk}">05:42 — 06:10</div>`, C.teal],
  ['paper', `<div class="abs line sans ctr" style="left:960px;top:560px;font-size:420px;font-weight:800"><span class="in"><span class="w" id="m2">Noon</span><span class="hl" data-for="m2" data-at="-1" data-col="${C.coral}"></span></span></div>`],
  ['', `<div class="abs zh ctr" style="left:960px;top:540px;font-size:300px;font-weight:600;color:${C.paperInk}">正午</div>`, C.black],
  ['paper', `<div class="rule" style="left:150px;top:300px;width:1620px"></div><div class="rule" style="left:150px;top:820px;width:1620px"></div>
             <div class="abs line serif ctr" style="left:960px;top:560px;font-size:460px;font-style:italic"><span class="in">Dusk</span></div>`],
  ['', `<div class="abs serif ctr" style="left:960px;top:550px;font-size:360px;color:${C.paperInk}">Night</div>`, C.red],
];
const CARDS = cardsSpec.map(([cls, html, bg], i) => { const p = plate(MT + i * MB, MT + (i + 1) * MB, cls, html); if (bg) p.el.style.background = bg; return p; });

// the index: four rows that light up one after another
const S3T = MT + 6 * MB; // 3.2
const ROWS = [['Dawn', '05:42', '黎明 · 色温 2800K'], ['Noon', '12:01', '正午 · 色温 5600K'], ['Dusk', '17:16', '黄昏 · 色温 3200K'], ['Night', '23:40', '夜晚 · 只剩星光']];
const ROW_TOP = [170, 370, 570, 770], ROW_AT = ROWS.map((_, i) => S3T + 0.38 + i * 0.72);
const S3 = plate(S3T, 6.6, 'paper', `
  <div class="abs mono" style="left:150px;top:58px">Index of light</div>
  <div class="abs mono" style="right:150px;top:58px;font-family:'Noto Serif SC';letter-spacing:0.3em">光的索引</div>
  <div class="rule" style="left:150px;top:108px;width:1620px"></div>
  ${ROWS.map(([w, tm, zh], i) => `
    <div class="abs line serif" style="left:150px;top:${ROW_TOP[i]}px;font-size:190px"><span class="in"><span class="w row-w" id="r${i}">${w}</span><span class="hl" data-for="r${i}" data-at="${ROW_AT[i] - S3T + 0.12}" data-col="${C.citron}"></span></span></div>
    <div class="rule row-r" data-i="${i}" style="top:${ROW_TOP[i] + 112}px;width:0"></div>
    <div class="abs row-t" data-i="${i}" style="left:1120px;top:${ROW_TOP[i] + 58}px">
      <div class="mono" style="font-size:34px;letter-spacing:0.06em;color:${C.ink}">${tm}</div>
      <div class="zh" style="font-size:32px;margin-top:10px;color:#4A4945">${zh}</div></div>`).join('')}
  <div class="rule" style="left:150px;top:1010px;width:1620px"></div>`);

const S4T = 6.6;
const S4 = plate(S4T, DUR + 1, 'paper', `
  <div class="abs mono" style="left:150px;top:58px">Studio Notes</div>
  <div class="abs mono" style="right:150px;top:58px">Issue 07</div>
  <div class="rule" style="left:150px;top:108px;width:1620px"></div>
  <div class="abs line sans" style="left:142px;top:352px;font-size:136px;font-weight:700"><span class="in" data-rise="0.05">Light, measured</span></div>
  <div class="abs line serif" style="left:150px;top:500px;font-size:170px;font-style:italic"><span class="in" data-rise="0.20"><span class="w" id="s4hl">slowly.</span><span class="hl" data-for="s4hl" data-at="0.55" data-col="${C.coral}"></span></span></div>
  <div class="abs line zh" style="left:154px;top:742px;font-size:44px;color:#3A3A3C"><span class="in" data-rise="1.00">把光放慢，才看得见它的形状。</span></div>
  <div class="rule" style="left:150px;top:958px;width:1620px"></div>
  <div class="abs mono" style="left:150px;top:984px">Studio Notes / Issue 07</div>
  <div class="abs mono" style="right:150px;top:984px">P. 07</div>`);

const PLATES = [S1, ...CARDS, S3, S4];

// overlays: grain (deterministic per frame) + vignette
const grain = document.createElement('canvas'); grain.id = 'grain'; grain.width = W; grain.height = H; stage.appendChild(grain);
const vig = document.createElement('div'); vig.id = 'vig'; stage.appendChild(vig);
const GT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), r = rng(7);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; })();
const gctx = grain.getContext('2d'), gpat = gctx.createPattern(GT, 'repeat');

// measure highlighter boxes once (layout offsets ignore transforms)
for (const p of PLATES) {
  p.el.style.display = 'block';
  for (const hl of $$(p.el, '.hl')) {
    const w = document.getElementById(hl.dataset.for), h = w.offsetHeight, pad = h * 0.045;
    Object.assign(hl.style, { left: `${w.offsetLeft - pad}px`, width: `${w.offsetWidth + pad * 2}px`, top: `${w.offsetTop + h * 0.2}px`, height: `${h * 0.66}px`, background: hl.dataset.col });
  }
  for (const r of $$(p.el, '.row-r')) { const w = document.getElementById('r' + r.dataset.i); r.dataset.x0 = 150 + w.offsetWidth + 48; r.style.left = r.dataset.x0 + 'px'; }
  p.el.style.display = 'none';
}

// ---------- camera ----------
function setCam(el, s, cx, cy) { el.style.transform = `translate(${(W / 2 - cx * s).toFixed(2)}px, ${(H / 2 - cy * s).toFixed(2)}px) scale(${s.toFixed(5)})`; }
const IO = ease.inOut, OUT = ease.outSoft;
function camB(p, t) {
  if (p === S1) return [kf(t, [[0, 1.42], [1.7, 1.16, OUT]]), kf(t, [[0, 760], [1.7, 985, OUT]]), kf(t, [[0, 470], [1.7, 522, OUT]])];
  const ci = CARDS.indexOf(p);
  if (ci >= 0) { // tight crops with a fast lateral slide, alternating direction: the word bleeds off one edge
    const k = (t - p.t0) / MB, dir = ci % 2 ? -1 : 1;
    const ox = [-250, 0, 140, 0, -190, 170][ci], oy = [40, 0, -30, 0, 20, -10][ci];
    return [1.62, 960 + ox + dir * lerp(-75, 75, k), 540 + oy];
  }
  if (p === S3) { // starts on the first word and steps back as each row lights, tracking down the page
    // hold on row i, then a 0.4 s move that lands just as row i+1 lights; drift after the last row
    const keys = (arr) => [[S3T, arr[0]], ...[1, 2, 3].flatMap((i) => [[ROW_AT[i] - 0.45, arr[i - 1]], [ROW_AT[i] - 0.05, arr[i], IO]]), [6.6, arr[4], OUT]];
    return [kf(t, keys([2.15, 1.8, 1.45, 1.16, 1.1])), kf(t, keys([560, 700, 820, 930, 960])), kf(t, keys([290, 470, 640, 600, 560]))];
  }
  // starts tight on the statement (left page edge just outside frame), pulls back to the sheet lying on the table
  if (p === S4) return [kf(t, [[S4T, 1.9], [6.75, 1.9], [8.6, 0.84, IO]], true), kf(t, [[S4T, 540], [6.75, 552], [8.6, 960, IO]]), kf(t, [[S4T, 560], [6.75, 566], [8.6, 548, IO]])];
  return [1, 960, 540];
}

// c = b rebuilt under the round-one crop rule: the camera still travels the page, but whatever is being read at that
// moment (the rising headline, the row that just lit together with its time and colour temperature, both closing
// lines) is always whole in frame; only decoration (running head, folio, rules) and giant montage words may bleed.
function camC(p, t) {
  if (p === S1) return [kf(t, [[0, 1.2], [1.7, 1.1, OUT]]), kf(t, [[0, 905], [1.7, 960, OUT]]), kf(t, [[0, 470], [1.7, 515, OUT]])];
  if (p === S3) {
    const keys = (arr) => [[S3T, arr[0]], ...[1, 2, 3].flatMap((i) => [[ROW_AT[i] - 0.45, arr[i - 1]], [ROW_AT[i] - 0.05, arr[i], IO]]), [6.6, arr[4], OUT]];
    return [kf(t, keys([1.27, 1.27, 1.27, 1.27, 1.12])), kf(t, keys([815, 815, 815, 815, 900])), kf(t, keys([428, 470, 570, 650, 560]))];
  }
  if (p === S4) return [kf(t, [[S4T, 1.55], [6.75, 1.55], [8.6, 0.84, IO]], true), kf(t, [[S4T, 660], [6.75, 668], [8.6, 960, IO]]), kf(t, [[S4T, 545], [6.75, 550], [8.6, 548, IO]])];
  return camB(p, t);
}

// ---------- per-frame ----------
function seek(t) {
  for (const p of PLATES) {
    const on = t >= p.t0 && t < p.t1; p.el.style.display = on ? 'block' : 'none'; if (!on) continue;
    const lt = t - p.t0;
    const [s, cx, cy] = CAM === 'b' ? camB(p, t) : CAM === 'c' ? camC(p, t) : [1, 960, 540];
    setCam(p.el, s, cx, cy);
    // line reveals: rise out of a mask
    for (const el of $$(p.el, '[data-rise]')) { const a = seg(lt, +el.dataset.rise, 0.55, ease.out); el.style.transform = `translateY(${((1 - a) * 150).toFixed(2)}%)`; }
    // highlighter sweeps (data-at < 0: already on when the card cuts in)
    for (const hl of $$(p.el, '.hl')) { const at = +hl.dataset.at; const k = at < 0 ? 1 : seg(lt, at, 0.38, ease.out); hl.style.transform = `scaleX(${k.toFixed(4)})`; }
    // rules draw in
    for (const r of $$(p.el, '[data-r]')) r.style.transform = `scaleX(${seg(lt, +r.dataset.r, 0.7, ease.out).toFixed(4)})`;
    // montage cards breathe a little inside their 15 frames
    if (CARDS.includes(p)) for (const el of $$(p.el, '.ctr')) el.style.scale = (1 + 0.035 * (lt / MB)).toFixed(4);
    if (p === S3) {
      $$(p.el, '.row-w').forEach((w, i) => { const k = seg(t, ROW_AT[i], 0.22, ease.out); w.style.color = k >= 1 ? C.ink : `color-mix(in srgb, ${C.ink} ${(k * 100).toFixed(1)}%, ${C.faint})`; });
      $$(p.el, '.row-r').forEach((r, i) => { const k = seg(t, ROW_AT[i] + 0.1, 0.4, ease.out); r.style.width = `${(1080 - +r.dataset.x0) * k}px`; });
      $$(p.el, '.row-t').forEach((el, i) => { const k = seg(t, ROW_AT[i] + 0.22, 0.4, ease.out); el.style.opacity = k.toFixed(3); el.style.transform = `translateX(${((1 - k) * 24).toFixed(1)}px)`; });
    }
  }
  const r = rng(Math.floor(t * FPS) + 11); gctx.clearRect(0, 0, W, H); gctx.save(); gctx.translate(-r() * 256, -r() * 256); gctx.fillStyle = gpat; gctx.fillRect(0, 0, W + 256, H + 256); gctx.restore();
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { cam: CAM, cuts: PLATES.map((p) => p.t0) } });
seek(0);
