// 07-mv-blue-blinds — 31.6 s MV etude on "She Dreams in Blue" (Josh Woodward, CC BY 4.0), verse 2 into "Wait for it".
// 因为这段唱的是夜里睡不着时，城市的声音和远处的灯从百叶窗缝里漏进来，她的心愿藏在看不见的地方，
// 所以画面只拍她房间里被光扫过的东西（天花板、水杯、百叶窗、窗外航标灯），人不出场；结尾那道光变成她梦里的蓝，滑出画面。
// Single variable (window.SYNC): what the picture locks to.
//   A = the beat: cuts on the downbeat nearest each sung line, the light jumps on every low accent, the beacon blinks on downbeats.
//   B = the voice: cuts on the sung-line onset, the light breathes with the vocal loudness, the beacon blinks slowly on its own.
// Shots, drawing, colours, subtitles and camera moves are identical.
import { register, ease, seg, lerp, clamp, rng, loadFonts, envAt, pulse } from '../../../../../video-craft/kit/kit.js';
import SONG from './song-clip.js';

const W = 1920, H = 1080, FPS = 60, DUR = SONG.duration;
const BEAT = window.SYNC !== 'b';
const L = SONG.lyrics.lines;
const DB = SONG.downbeats;
const nearestDb = (t) => DB.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
const ON = [0, L[1].t0, L[2].t0, L[3].t0, L[4].t0]; // shot starts by voice: 0, whispers, distant glow, breaking through, wait for it
const CUTS = BEAT ? ON.map((t, i) => (i ? nearestDb(t) : 0)) : ON;
const F = '../../fonts/';
await loadFonts([
  ['Newsreader', F + 'newsreader-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-400-normal.woff2', { weight: '400' }],
]);

const stage = document.getElementById('stage');
const cv = document.createElement('canvas'); cv.width = W; cv.height = H; stage.prepend(cv);
const ctx = cv.getContext('2d');
const LW = 480, LH = 270; // low-res light layer, upscaled = soft light for free
const lc = document.createElement('canvas'); lc.width = LW; lc.height = LH;
const lx = lc.getContext('2d');

const C = { night: '#070a12', ceil: '#121725', wall: '#0e1320', wood: '#1a1513', sodium: [244, 170, 96], blue: [92, 140, 255], beacon: [255, 70, 52] };
const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mixc = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));

// ---- what the light locks to (the variable)
function smoothRms(t) { let s = 0; for (let k = -6; k <= 6; k++) s += envAt(SONG.env.rms, SONG.env.fps, t + k * 0.05); return s / 13; }
function lightGain(t) {
  if (BEAT) return 0.78 + 0.62 * pulse(SONG.accents.low, t, 0.22);
  return 0.62 + 0.75 * clamp((smoothRms(t) - 0.25) / 0.6);
}
function beaconOn(t) {
  if (BEAT) { const k = DB.filter((d) => d <= t).pop() ?? 0; return Math.exp(-(t - k) * 5.5); }
  const p = (t % 2.9) / 2.9; return Math.exp(-p * 6) * 0.9 + 0.1 * Math.sin(p * Math.PI);
}

// ---- light helpers (drawn into the low-res layer in layer coords: 1 unit = 4 px)
function stripes(cx, cy, ang, n, pitch, w, len, col, a, skew = 0) {
  lx.save(); lx.translate(cx / 4, cy / 4); lx.rotate(ang); lx.transform(1, 0, skew, 1, 0, 0);
  lx.globalCompositeOperation = 'lighter';
  const g = lx.createLinearGradient(-len / 8, 0, len / 8, 0); // the projected pattern fades out at both ends
  g.addColorStop(0, rgb(col, 0)); g.addColorStop(0.25, rgb(col, a)); g.addColorStop(0.7, rgb(col, a * 0.85)); g.addColorStop(1, rgb(col, 0));
  lx.fillStyle = g;
  for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * pitch / 4, edge = 1 - 0.35 * Math.abs(i - (n - 1) / 2) / n; lx.globalAlpha = edge; lx.fillRect(-len / 8, y - w / 8, len / 4, w / 4); }
  lx.globalAlpha = 1;
  lx.restore();
}
function glowDot(x, y, r, col, a) {
  const g = lx.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r / 4);
  g.addColorStop(0, rgb(col, a)); g.addColorStop(1, rgb(col, 0));
  lx.globalCompositeOperation = 'lighter'; lx.fillStyle = g; lx.fillRect(x / 4 - r / 4, y / 4 - r / 4, r / 2, r / 2);
}
function flushLight(alpha = 1) {
  ctx.save(); if (camM) ctx.setTransform(camM); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha; ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'blur(7px)'; ctx.drawImage(lc, 0, 0, W, H); ctx.filter = 'blur(28px)'; ctx.globalAlpha = alpha * 0.5; ctx.drawImage(lc, 0, 0, W, H); ctx.restore();
}
let camM = null;
function cam(t, t0, { s0 = 1, s1 = 1.05, ox = 0, oy = 0 } = {}) {
  const k = clamp((t - t0) / 6), s = lerp(s0, s1, k);
  const hx = Math.sin(t * 0.7) * 5 + Math.sin(t * 1.9 + 1) * 2, hy = Math.cos(t * 0.6) * 4;
  ctx.setTransform(s, 0, 0, s, W / 2 - s * (W / 2 + ox) + hx, H / 2 - s * (H / 2 + oy) + hy);
  camM = ctx.getTransform();
}

// ---- shots
function ceiling(t, t0, blue, slideOff) {
  cam(t, t0, { s0: 1.02, s1: 1.07 });
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#151b2a'); g.addColorStop(1, '#0a0d16');
  ctx.fillStyle = g; ctx.fillRect(-100, -100, W + 200, H + 200);
  // a plain ceiling fixture, unlit, and the faint line where ceiling meets wall
  ctx.fillStyle = '#0b0e17'; ctx.beginPath(); ctx.ellipse(420, 250, 120, 120, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(160,175,210,0.08)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(160,175,210,0.06)'; ctx.beginPath(); ctx.moveTo(-100, 1010); ctx.lineTo(W + 100, 930); ctx.stroke();
  lx.clearRect(0, 0, LW, LH);
  const g0 = lightGain(t);
  // the blinds' light pattern: a car passes (sodium) / later it turns her blue and slides out of view
  const pass = blue ? 0.5 : seg(t, t0 - 0.5, 6.5, ease.inOutSoft);
  const off = slideOff ? seg(t, L[5].t0 - 0.2, 3.2, ease.inOut) : 0;
  const cx = lerp(-500, 2300, pass) + off * 1900, cy = lerp(780, 380, pass);
  const col = blue ? mixc(C.sodium, C.blue, seg(t, t0 + 0.3, 2.2, ease.inOut)) : C.sodium;
  stripes(cx, cy, -0.32, 8, 64, 30, 1250, col, 0.34 * g0 * (1 - 0.85 * off), -0.35);
  glowDot(cx, cy, 900, col, 0.07 * g0 * (1 - off));
  if (blue) glowDot(1500, 600, 1400, C.blue, 0.05 * (1 - off) + 0.02);
  ctx.setTransform(1, 0, 0, 1, 0, 0); flushLight();
}
function nightstand(t, t0) {
  cam(t, t0, { s0: 1.0, s1: 1.06, ox: 40, oy: 30 });
  ctx.fillStyle = C.wall; ctx.fillRect(-100, -100, W + 200, H + 200);
  // table top
  const tg = ctx.createLinearGradient(0, 700, 0, H); tg.addColorStop(0, '#231c19'); tg.addColorStop(1, '#0d0a09');
  ctx.fillStyle = tg; ctx.fillRect(-100, 712, W + 200, 600);
  ctx.fillStyle = 'rgba(255,220,180,0.06)'; ctx.fillRect(-100, 712, W + 200, 3);
  lx.clearRect(0, 0, LW, LH);
  const g0 = lightGain(t);
  // the same blinds pattern, slower, across the wall and the glass
  const pass = seg(t, t0 - 1.2, 8.5, ease.inOutSoft), cx = lerp(1900, 100, pass);
  stripes(cx, 420, 0.18, 7, 60, 26, 1100, C.sodium, 0.28 * g0, 0.25);
  // a door gap on the far left: the neighbours' corridor light, faint
  stripes(70, 450, Math.PI / 2, 1, 1, 14, 700, [200, 190, 170], 0.16 * (0.8 + 0.2 * Math.sin(t * 2.3)));
  ctx.setTransform(1, 0, 0, 1, 0, 0); flushLight();
  // glass of water (drawn over the light so its edges catch it)
  cam(t, t0, { s0: 1.0, s1: 1.06, ox: 40, oy: 30 });
  // a half-full glass of water she didn't finish; it catches the light as the pattern crosses it
  const gx = 900, top = 330, bot = 760, w0 = 150, w1 = 124, wl = 560, hit = clamp(1 - Math.abs(cx - gx) / 560);
  const body = () => { ctx.beginPath(); ctx.moveTo(gx - w0, top); ctx.lineTo(gx - w1, bot); ctx.quadraticCurveTo(gx, bot + 26, gx + w1, bot); ctx.lineTo(gx + w0, top); };
  ctx.save();
  body(); const gf = ctx.createLinearGradient(gx - w0, 0, gx + w0, 0);
  gf.addColorStop(0, 'rgba(170,190,230,0.10)'); gf.addColorStop(0.18, 'rgba(170,190,230,0.03)'); gf.addColorStop(0.8, 'rgba(170,190,230,0.04)'); gf.addColorStop(1, 'rgba(170,190,230,0.12)');
  ctx.fillStyle = gf; ctx.fill();
  ctx.save(); body(); ctx.clip(); // the water
  const wg = ctx.createLinearGradient(0, wl, 0, bot); wg.addColorStop(0, `rgba(90,120,170,${0.16 + 0.1 * hit})`); wg.addColorStop(1, 'rgba(40,55,90,0.22)');
  ctx.fillStyle = wg; ctx.fillRect(gx - w0, wl, w0 * 2, bot - wl + 40); ctx.restore();
  ctx.lineWidth = 3; body(); ctx.strokeStyle = `rgba(205,218,245,${0.2 + 0.35 * hit * g0})`; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(gx, top, w0, 20, 0, 0, Math.PI * 2); ctx.strokeStyle = `rgba(205,218,245,${0.2 + 0.3 * hit})`; ctx.stroke();
  const ww = lerp(w0, w1, (wl - top) / (bot - top));
  ctx.beginPath(); ctx.ellipse(gx, wl, ww, 17, 0, 0, Math.PI * 2); ctx.strokeStyle = `rgba(210,225,255,${0.16 + 0.4 * hit * g0})`; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const sh = ctx.createLinearGradient(0, top, 0, bot); sh.addColorStop(0, rgb(C.sodium, 0)); sh.addColorStop(0.5, rgb(C.sodium, 0.6 * hit * g0)); sh.addColorStop(1, rgb(C.sodium, 0.15 * hit * g0));
  ctx.fillStyle = sh; ctx.fillRect(gx + w0 * 0.58, top + 30, 9, bot - top - 60); ctx.fillRect(gx - w0 * 0.78, top + 60, 5, bot - top - 120); // refracted glints
  ctx.fillStyle = rgb(C.sodium, 0.2 * hit * g0); ctx.beginPath(); ctx.ellipse(gx + 60, bot + 30, 230, 16, 0, 0, Math.PI * 2); ctx.fill(); // caustic on the table
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
const R = rng(7), CITY = Array.from({ length: 70 }, () => ({ x: R() * W, y: 560 + R() * 260, r: 6 + R() * 16, a: 0.25 + R() * 0.6, warm: R() < 0.7 }));
const SKY = Array.from({ length: 26 }, (_, i) => 180 + R() * 1560).sort((a, b) => a - b);
function windowBlinds(t, t0) {
  cam(t, t0, { s0: 1.0, s1: 1.08, ox: 120, oy: -40 });
  const sg = ctx.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, '#0b1022'); sg.addColorStop(0.75, '#1a1a26'); sg.addColorStop(1, '#2a2020');
  ctx.fillStyle = sg; ctx.fillRect(-100, -100, W + 200, H + 200);
  // skyline and one tall tower with the beacon
  ctx.fillStyle = '#05070d';
  SKY.forEach((x, i) => { const h = 600 + ((i * 37) % 11) * 22, w = 50 + ((i * 53) % 7) * 14; ctx.fillRect(x - w / 2, h, w, H - h + 100); });
  ctx.fillRect(1290, 300, 34, 800); ctx.fillRect(1302, 230, 10, 80);
  lx.clearRect(0, 0, LW, LH);
  CITY.forEach((c) => glowDot(c.x, c.y, c.r * 2.2, c.warm ? C.sodium : [210, 220, 255], c.a * 0.5));
  const b = beaconOn(t);
  glowDot(1307, 228, 120, C.beacon, 0.15 + 0.85 * b); glowDot(1307, 228, 30, [255, 200, 190], 0.2 + 0.8 * b);
  ctx.setTransform(1, 0, 0, 1, 0, 0); flushLight(0.9 * lightGain(t) + 0.2);
  // the slats (foreground, dark), with a lit lip on each edge
  cam(t, t0, { s0: 1.0, s1: 1.08, ox: 120, oy: -40 });
  for (let y = -60; y < H + 80; y += 62) {
    ctx.fillStyle = '#080a10'; ctx.fillRect(-100, y, W + 200, 32);
    ctx.fillStyle = 'rgba(244,170,96,0.10)'; ctx.fillRect(-100, y + 32, W + 200, 2);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function blindsMacro(t, t0) {
  cam(t, t0, { s0: 1.0, s1: 1.1, ox: -60, oy: 20 });
  ctx.fillStyle = '#06080d'; ctx.fillRect(-100, -100, W + 200, H + 200);
  lx.clearRect(0, 0, LW, LH);
  const g0 = lightGain(t), open = seg(t, t0 + 0.4, 3.5, ease.inOutSoft);
  // four big slats; the cracks between them carry the light, widening a little as the slats tilt
  for (let i = 0; i < 4; i++) {
    const y = 210 + i * 230, gap = lerp(6, 22, open);
    stripes(960, y + 115, -0.04, 1, 1, gap, 2600, C.sodium, 0.9 * g0);
    glowDot(1250 - i * 90, y + 115, 520, C.sodium, 0.10 * g0);
  }
  // dust in the light
  const rd = rng(11);
  for (let k = 0; k < 60; k++) {
    const x0 = rd() * W, y0 = rd() * H, sp = 8 + rd() * 20, x = (x0 + t * sp) % W, y = y0 + Math.sin(t * 0.8 + k) * 12;
    glowDot(x, y, 10 + rd() * 10, [255, 220, 180], 0.3 * rd() * g0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); flushLight();
  cam(t, t0, { s0: 1.0, s1: 1.1, ox: -60, oy: 20 });
  for (let i = 0; i < 5; i++) {
    const y = 210 + (i - 1) * 230 + 115 + lerp(6, 22, open) / 2;
    const g = ctx.createLinearGradient(0, y, 0, y + 214); g.addColorStop(0, '#2a2119'); g.addColorStop(0.12, '#100d0b'); g.addColorStop(1, '#07080b');
    ctx.fillStyle = g; ctx.fillRect(-100, y, W + 200, 230 - lerp(6, 22, open));
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---- subtitles + credit
const ui = document.createElement('div'); ui.id = 'ui'; stage.appendChild(ui);
ui.innerHTML = `<div id="en" class="en"></div><div id="zh" class="zh"></div><div id="credit" class="credit">Music: “She Dreams in Blue” by Josh Woodward · CC BY 4.0</div>`;
const $ = (id) => document.getElementById(id);
function subs(t) {
  let cur = null;
  for (let i = 0; i < L.length; i++) { const end = Math.min(L[i].t1 + 0.35, L[i + 1]?.t0 ?? 1e9); if (t >= L[i].t0 - 0.12 && t < end) cur = { ...L[i], end }; }
  const a = cur ? Math.min(seg(t, cur.t0 - 0.12, 0.25, ease.out), 1 - seg(t, cur.end - 0.25, 0.25, ease.in)) : 0;
  $('en').textContent = cur ? cur.en : ''; $('zh').textContent = cur ? cur.zh : '';
  $('en').style.opacity = $('zh').style.opacity = a.toFixed(3);
  $('credit').style.opacity = seg(t, DUR - 3.2, 0.6, ease.out).toFixed(3);
}

function seek(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over';
  const s = CUTS.filter((c) => c <= t).length - 1, t0 = CUTS[s];
  if (s === 0) ceiling(t, t0, false, false);
  else if (s === 1) nightstand(t, t0);
  else if (s === 2) windowBlinds(t, t0);
  else if (s === 3) blindsMacro(t, t0);
  else ceiling(t, t0, true, true);
  // vignette + grain
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  const fade = Math.min(seg(t, 0, 0.5, ease.out), 1 - seg(t, DUR - 1.4, 1.3, ease.inOut));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
  subs(t);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { sync: BEAT ? 'beat' : 'voice', cuts: CUTS } });
seek(0);
