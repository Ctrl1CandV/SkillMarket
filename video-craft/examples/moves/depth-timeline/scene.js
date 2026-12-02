// depth-timeline (studio etude 04) — cards with a solid edge stand on a tilted axis; the camera travels the timeline and the
// card in focus turns dark and lifts. 1920x1080 @ 60fps, 8.6 s. DOM + CSS 3D so every glyph stays vector-crisp.
// Default is b, the version the user chose; window.DOF = 'a' shows the all-sharp alternative.
// A/B variable = depth of field ONLY (window.DOF): a = everything sharp; b = blur grows with distance from the
// focus plane, and the focus plane racks along with the camera. Layout, motion, light fall-off are identical.
import { register, ease, seg, lerp, clamp, kf, rng, loadFonts, mixHex } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 8.6;
const DOF = window.DOF !== 'a';
const F = '../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await document.fonts.load('400 22px "Noto Serif SC"', '银版摄影');

// real milestones (dates: daguerreotype announced 19 Aug 1839; roll-film camera patent 4 Sep 1888;
// Kodachrome released 15 Apr 1935; first digital camera prototype Dec 1975, 0.01 MP, 23 s to record)
const ITEMS = [
  { y: '1839', d: 'Aug 19', t: 'Daguerreotype', s: 'The first practical photograph', m: 'Exposure · minutes', z: '银版摄影' },
  { y: '1888', d: 'Sep 04', t: 'Roll film', s: 'A camera anyone can carry', m: '100 exposures / roll', z: '胶卷' },
  { y: '1935', d: 'Apr 15', t: 'Colour film', s: 'Three layers of dye', m: 'R · G · B', z: '彩色胶片' },
  { y: '1975', d: 'Dec', t: 'Digital sensor', s: '0.01 megapixels, 23 s to record', m: '100 × 100 px', z: '数字传感器' },
  { y: '2026', d: 'Nov 27', t: 'Studio Notes', s: 'Light, measured slowly', m: 'Issue 07', z: '本期' },
];
const GAP = 720, X = ITEMS.map((_, i) => i * GAP);
const PAPER = '#F6F4EF', PAPER_EDGE = '#CFCAC0', DARK = '#2A2F2C', DARK_EDGE = '#151816', INK = '#2E2F2C', MUTE = '#8A867C';

const stage = document.getElementById('stage');
const world = document.createElement('div'); world.id = 'world'; stage.appendChild(world);
world.innerHTML = `<div class="axis" style="left:-1600px;width:${X.at(-1) + 3600}px"></div>` +
  Array.from({ length: 90 }, (_, i) => `<div class="tick" style="left:${-1600 + i * 64}px;${i % 5 ? 'height:6px;top:-3px' : ''}"></div>`).join('');
const nodes = ITEMS.map((it, i) => {
  const n = document.createElement('div'); n.className = 'node'; n.style.left = X[i] + 'px';
  n.innerHTML = `<div class="stem" style="top:-120px;height:120px"></div><div class="dot"></div>
    <div class="card" style="top:-406px"><div class="t">${it.t}</div><div class="s">${it.s}</div><div class="m">${it.m}</div><div class="z">${it.z}</div></div>
    <div class="date">${it.d}</div><div class="year">${it.y}</div>`;
  world.appendChild(n);
  return { n, card: n.querySelector('.card'), dot: n.querySelector('.dot'), year: n.querySelector('.year'), date: n.querySelector('.date'), parts: [...n.querySelectorAll('.t,.s,.m,.z')] };
});
const grain = document.createElement('canvas'); grain.id = 'grain'; grain.width = W; grain.height = H; stage.appendChild(grain);
const GT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), r = rng(4);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 110; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; })();
const gctx = grain.getContext('2d'), gpat = gctx.createPattern(GT, 'repeat');

// camera: dwell on each card, 0.75 s travel between them, a slow creep while holding
const KEYS = [[0, -90]]; let tt = 0.0;
X.forEach((x, i) => { if (i) { tt += 0.78; KEYS.push([tt, x - 40, ease.inOut]); } tt += i ? 0.92 : 1.0; KEYS.push([tt, x + 30, ease.linear]); });
KEYS.push([DUR, X.at(-1) + 90, ease.outSoft]);
const YAW = 17, PITCH = 7;
const sinY = Math.sin(YAW * Math.PI / 180);

function seek(t) {
  const camX = kf(t, KEYS);
  const lift = Math.sin(t * 0.7) * 6;   // a breath of vertical drift so holds are never frozen
  // diagonal axis: rotateZ lifts the far end; translateZ brings the whole line closer to the lens
  world.style.transform = `translate3d(${W * 0.40}px, ${H * 0.64 + lift}px, 190px) rotateZ(-3.2deg) rotateX(${PITCH}deg) rotateY(${YAW}deg) translate3d(${-camX}px, 0, 0)`;
  nodes.forEach((o, i) => {
    const dx = X[i] - camX;
    // focus weight 0..1, steep in the middle so a card never sits long in a muddy half-flipped state
    const f = ease.inOut(clamp((1 - Math.abs(dx) / 360 - 0.35) / 0.45));
    o.card.style.background = mixHex(PAPER, DARK, f);
    o.card.style.setProperty('--edge', mixHex(PAPER_EDGE, DARK_EDGE, f));
    o.card.style.boxShadow = `0 ${18 + 22 * f}px ${40 + 30 * f}px rgba(40,34,24,${0.10 + 0.14 * f})`;
    o.card.style.transform = `translate3d(0, ${(-22 * f).toFixed(2)}px, ${(26 * f).toFixed(2)}px)`;
    o.parts.forEach((p, j) => { p.style.color = j === 0 ? mixHex(INK, '#F3F1EA', f) : mixHex(MUTE, '#A9B7AE', f); });
    o.year.style.color = mixHex('#A6A194', '#262825', f);
    o.date.style.color = mixHex('#9C978B', '#3B6B57', f);
    o.dot.style.background = mixHex('#EEECE6', '#3B6B57', f); o.dot.style.borderColor = mixHex('#A9A496', '#3B6B57', f);
    // atmospheric fall-off (both variants): far cards lose a little contrast
    const depth = -dx * sinY;                       // >0 toward camera, <0 away
    o.n.style.opacity = clamp(1 - Math.max(0, -depth - 150) / 900, 0.55, 1).toFixed(3);
    // depth of field (variant b only): blur grows with distance from the focus plane (which follows the camera)
    const blur = DOF ? clamp((Math.abs(depth) - 40) * 0.024, 0, 9) : 0;
    o.n.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
  });
  const r = rng(Math.floor(t * FPS) + 3); gctx.clearRect(0, 0, W, H); gctx.save(); gctx.translate(-r() * 256, -r() * 256); gctx.fillStyle = gpat; gctx.fillRect(0, 0, W + 256, H + 256); gctx.restore();
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { dof: DOF } });
seek(0);
