// popout-card (studio etude 03) — a tiny settings chip pops out into a 2.5x card in mid-frame; an enlarged cursor drags its slider,
// and the print preview (a live thin-film shader) changes colour temperature as it moves. 1920x1080 @ 60fps, 6.6 s.
// Default is b, the version the user chose; window.BG = 'a' shows the untouched-background alternative.
// A/B variable = background treatment while the card is out ONLY (window.BG):
//   a: the interface behind stays exactly as it is (true scale, sharp);
//   b: the interface behind goes soft and slightly dim — EXCEPT the preview image, which stays sharp because it is
//      where the effect of the drag is shown (the "never hide what is being read" rule from round one).
import { register, frameTime, ease, seg, lerp, clamp, rng, loadFonts, mixHex } from '../../../kit/kit.js';
import { cursorAt } from '../../../kit/stage.js';
import { shader } from '../../../kit/shader.js';

const W = 1920, H = 1080, FPS = 60, DUR = 6.6;
const SOFT = window.BG !== 'a';
const F = '../fonts/';
await loadFonts([
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await document.fonts.load('500 21px "Noto Sans SC"', '改变整张照片的色温');

const stage = document.getElementById('stage');
const icon = (d) => `<svg viewBox="0 0 24 24" width="30" height="30"><path d="${d}" fill="none" stroke="#6E6E6A" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
stage.innerHTML = `
  <div id="app">
    <div id="side" class="ui soft"><div class="brand">Darkroom</div><div class="nav"><b>Prints</b><br>Film stocks<br>Archive<br>Shared</div><div class="me"><i></i>Lin Q.</div></div>
    <div id="imgWrap" class="ui"></div>
    <div id="cap" class="ui soft">Print preview · soap film, macro · 4 × 5</div>
    <div id="composer" class="ui soft"><div class="ph">Describe the light you want…</div>
      <div class="ic" style="left:36px">${icon('M12 5v14M5 12h14')}</div><div class="ic" style="left:86px">${icon('M12 7v5l3 2M12 3a9 9 0 1 0 0.01 0')}</div>
      <div id="chip"><span>Warmth</span><span class="v" id="chipV">3200 K</span></div>
      <div class="ic" style="right:96px">${icon('M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3')}</div>
      <div id="send"><svg viewBox="0 0 24 24" width="50" height="50"><path d="M12 17V8M8 11l4-4 4 4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,0.5)"/></svg></div></div>
  </div>
  <div id="card"><div id="cardIn">
    <div class="icon"><svg viewBox="0 0 58 58" width="58" height="58"><circle cx="29" cy="29" r="8" fill="none" stroke="#B36A2C" stroke-width="2.2"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 4; return `<path d="M${29 + 13 * Math.cos(a)} ${29 + 13 * Math.sin(a)} L${29 + 17 * Math.cos(a)} ${29 + 17 * Math.sin(a)}" stroke="#B36A2C" stroke-width="2.2" stroke-linecap="round"/>`; }).join('')}</svg></div>
    <div class="ttl">Warmth</div><div class="sub">Shifts the whole print<span>改变整张照片的色温</span></div><div class="val" id="val">3200 K</div>
    <div id="track"><canvas id="trk" width="640" height="58"></canvas></div><div id="knob"></div></div></div>
  <div id="ripple"></div>
  <div id="cursor"><svg width="30" height="34" viewBox="0 0 30 34"><path d="M2 2 L2 27 L8.8 21.2 L14.2 31.5 L18.8 29.2 L13.4 19 L22 19Z" fill="#141414" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div>
  <canvas id="grain" width="${W}" height="${H}"></canvas>`;
const $ = (s) => stage.querySelector(s);

// ---- the print: soap-film macro, white balance driven by the slider ----
const film = shader(880, 500, `
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / res.y;
  vec2 c = vec2(0.08, -1.62); float r = 1.78;
  float d = length(p - c) - r;                               // < 0 inside the bubble
  float inside = smoothstep(0.006, -0.006, d);
  // film thickness (nm): swirls that run along the rim, thinner toward the top of the bubble (gravity drainage)
  vec2 q = vec2(p.x * 1.6, d * 4.0);
  q += vec2(fbm(q * 0.9 + vec2(t * 0.05, 0.0)), fbm(q * 0.9 + vec2(2.7, -t * 0.04))) * 1.2;
  float nm = 180.0 + 720.0 * fbm(q * 0.8 + vec2(0.0, t * 0.03)) * smoothstep(0.02, -0.9, d);
  // thin-film reflectance per channel (n = 1.33): R ~ sin^2(2 pi n d / lambda)
  vec3 R = thinFilmRGB(nm, 1.0, 1.33);
  // what the film reflects: a soft studio light band across the upper part of the dome, dark elsewhere
  float light = 0.12 + 1.1 * smoothstep(-0.55, -0.08, d) * (0.55 + 0.45 * smoothstep(-0.9, 0.6, p.x + 0.3 * p.y));
  vec3 f = R * light;
  vec3 col = vec3(0.010, 0.010, 0.016) + vec3(0.018, 0.02, 0.03) * (1.0 - gl_FragCoord.y / res.y);
  col = mix(col, f, inside);
  col += vec3(1.0, 0.97, 0.92) * exp(-abs(d) * 170.0) * 0.9;            // the rim catching light
  float drops = step(0.9975, hash(floor(gl_FragCoord.xy / 3.0))) * inside * smoothstep(-0.25, -0.02, d);
  col += drops * 0.7;
  col *= mix(vec3(0.86, 0.98, 1.14), vec3(1.16, 0.93, 0.70), warm);      // white balance: cool <-> warm
  o = vec4(toSrgb(aces(col * 1.35)), 1.0);
}`, { sdf: true, uniforms: ['warm'] });
film.canvas.id = 'film'; $('#imgWrap').appendChild(film.canvas);

// ---- slider track: warm->cool fill with drifting sparkles ----
const trk = $('#trk').getContext('2d');
const SPARKS = (() => { const r = rng(21); return Array.from({ length: 70 }, () => ({ x: r(), y: 0.2 + 0.6 * r(), s: 0.6 + r() * 1.6, ph: r() * 6.28, v: 0.4 + r() })); })();
function drawTrack(k, t, speed) {
  trk.clearRect(0, 0, 640, 58);
  const w = 640 * k, g = trk.createLinearGradient(0, 0, 640, 0);
  g.addColorStop(0, '#D9822F'); g.addColorStop(0.35, '#EDBB79'); g.addColorStop(0.62, '#C9DCEB'); g.addColorStop(1, '#5D8FD6');
  trk.fillStyle = g; trk.fillRect(0, 0, w, 58);
  for (const s of SPARKS) {
    const x = ((s.x + t * 0.03 * s.v + speed * s.v * 0.0) % 1) * 640; if (x > w - 10) continue;
    const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 * s.v + s.ph)); trk.fillStyle = `rgba(255,255,255,${(a * 0.85).toFixed(3)})`;
    trk.beginPath(); trk.arc(x, s.y * 58, s.s, 0, 6.283); trk.fill();
  }
}

const GT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), r = rng(3);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 80; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; })();
const gctx = $('#grain').getContext('2d'), gpat = gctx.createPattern(GT, 'repeat');

// ---- geometry & timing ----
const CHIP = { x: 300 + 936, y: 812 + 72, w: 250, h: 44, r: 22 };
const CARD = { x: 740, y: 606, w: 720, h: 260, r: 28 };
const K0 = 0.18, K1 = 0.86, T_POP = 1.12, T_DRAG = 2.25, D_DRAG = 1.25, T_BACK = 4.35;
const knobScreen = (k) => [CARD.x + 40 + 640 * k, CARD.y + 189];
const [kx0, ky0] = knobScreen(K0), [kx1] = knobScreen(K1);
const WP = [{ t: 0, x: 1560, y: 1010 }, { t: 1.0, x: CHIP.x + 150, y: CHIP.y + 24, click: true }, { t: 2.05, x: kx0 + 6, y: ky0 + 8, travel: 0.75 },
  { t: 4.15, x: kx1 + 70, y: ky0 + 70, travel: 0.4 }, { t: 5.5, x: 1700, y: 1020, travel: 0.9 }];

function seek(t) {
  const pop = seg(t, T_POP, 0.6, ease.outSoft), back = seg(t, T_BACK, 0.55, ease.inOut), out = pop * (1 - back);
  const drag = seg(t, T_DRAG, D_DRAG, ease.inOutSoft), k = lerp(K0, K1, drag);
  const warm = 1 - (k - K0) / (K1 - K0);
  // readouts snap to whole output frames: under sub-frame motion blur a value that changes between sub-samples
  // would average several numbers into one ghosted glyph
  const tf = frameTime(t, FPS), kf_ = lerp(K0, K1, seg(tf, T_DRAG, D_DRAG, ease.inOutSoft));
  const kelvin = Math.round((3200 + 2400 * (kf_ - K0) / (K1 - K0)) / 10) * 10;

  // final push toward the print once the card is gone
  const push = seg(t, 4.9, 1.7, ease.inOutSoft), s = 1 + 0.07 * push, fx = 740, fy = 346;
  $('#app').style.transform = `translate(${(fx * (1 - s)).toFixed(2)}px, ${(fy * (1 - s)).toFixed(2)}px) scale(${s.toFixed(5)})`;

  // background treatment (variant b): soften everything except the print
  const soft = SOFT ? out : 0;
  for (const el of stage.querySelectorAll('.soft')) el.style.filter = soft > 0.002 ? `blur(${(5 * soft).toFixed(2)}px) brightness(${(1 - 0.06 * soft).toFixed(3)})` : 'none';
  stage.style.background = mixHex('#F3F3F1', '#E9E9E6', soft);

  // the print
  film.draw(t, { warm });
  $('#chipV').textContent = `${kelvin} K`; $('#chipV').style.color = mixHex('#5D8FD6', '#B36A2C', 1 - (kf_ - K0) / (K1 - K0));
  $('#chip').style.opacity = (1 - out).toFixed(3);

  // card: morph from the chip's rect to the big card and back
  const m = { x: lerp(CHIP.x, CARD.x, out), y: lerp(CHIP.y, CARD.y, out), w: lerp(CHIP.w, CARD.w, out), h: lerp(CHIP.h, CARD.h, out), r: lerp(CHIP.r, CARD.r, out) };
  Object.assign($('#card').style, { transform: `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`, width: `${m.w.toFixed(2)}px`, height: `${m.h.toFixed(2)}px`, borderRadius: `${m.r.toFixed(2)}px`, opacity: out > 0.001 ? '1' : '0' });
  const inK = clamp((out - 0.55) / 0.45);
  $('#cardIn').style.opacity = inK.toFixed(3); $('#cardIn').style.transform = `scale(${(m.w / CARD.w).toFixed(5)})`;
  $('#val').textContent = `${kelvin} K`; $('#val').style.color = mixHex('#3F6FB8', '#B36A2C', 1 - (kf_ - K0) / (K1 - K0));
  $('#knob').style.left = `${40 + 640 * k}px`;
  const dragging = t >= T_DRAG - 0.08 && t <= T_DRAG + D_DRAG + 0.05;
  $('#knob').style.transform = `scale(${dragging ? 1.06 : 1})`;
  drawTrack(k, t, dragging ? 1 : 0);

  // cursor: grows with the card (2.4x) so the hand stays legible on a phone screen
  const c = cursorAt(t, WP); let cx = c.x, cy = c.y;
  if (t >= T_DRAG && t <= T_DRAG + D_DRAG + 0.3) { [cx] = knobScreen(k); cx += 6; cy = ky0 + 8; }
  const cs = 1 + 1.4 * out, press = dragging ? 0.1 : 0.12 * c.press;
  $('#cursor').style.transform = `translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px) scale(${(cs * (1 - press)).toFixed(4)})`;
  // release ripple
  const rp = seg(t, T_DRAG + D_DRAG + 0.05, 0.5, ease.out), rOn = rp > 0 && rp < 1;
  Object.assign($('#ripple').style, { display: rOn ? 'block' : 'none', left: `${kx1 - 60 * rp}px`, top: `${ky0 - 60 * rp}px`, width: `${120 * rp}px`, height: `${120 * rp}px`, opacity: ((1 - rp) * 0.5).toFixed(3) });

  const r = rng(Math.floor(t * FPS) + 8); gctx.clearRect(0, 0, W, H); gctx.save(); gctx.translate(-r() * 256, -r() * 256); gctx.fillStyle = gpat; gctx.fillRect(0, 0, W + 256, H + 256); gctx.restore();
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { bg: SOFT ? 'soft' : 'as-is' } });
seek(0);
