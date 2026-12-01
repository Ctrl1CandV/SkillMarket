// 22-style-glass-botanical — 24.0s @ 60fps (96.0 BPM):
// STYLE C: Airy Daylight Liquid-Glass Spatial Workspace ("Aera" — aera.space)
// Luminous daylight pearl & sky-mist atmospheric light field + frosted translucent glass panes + specular white rims!
// Zero dark mode, zero warm beige, zero hard black outlines, zero frantic cuts — pure silky spatial serenity!
//   Act 1 (0.0-5.0s):   Luminous morning sky-mist awakens -> frosted glass pill unfolds -> "Quiet the noise."
//   Act 2 (5.0-11.5s):  2.5D spatial glass windows float in parallax -> Quiet Mode toggle gently dissolves noisy notifications
//   Act 3 (11.5-18.5s): Macro liquid-glass Atmosphere Slider morphing live sky light (Morning Mist -> Alpine Sky -> Mint Breeze)
//   Act 4 (18.5-24.0s): Glass panes gracefully converge into translucent refraction rings -> luminous pearl AERA end card!
import { register, bezier, lerp, clamp, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 24.0;
const F = '../../fonts/';
await loadFonts([
  ['Inter', F + 'inter-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

// Silky unhurried Apple-grade fluid curves
const silk = bezier(0.22, 1, 0.36, 1);
const glide = bezier(0.4, 0, 0.2, 1);

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const INK = '#162033';
const MUTE = '#5A6B86';

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// =========================================================================
// LIVE ATMOSPHERIC DAYLIGHT SKY MESH (shifts smoothly across 3 presets!)
// mood 0 = Morning Mist (soft azure/lilac), mood 1 = Alpine Sky (bright cerulean), mood 2 = Mint Breeze (fresh botanical teal)
// =========================================================================
function mixRGB(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}
function rgbStr(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

function drawDaylightAtmosphere(t, mood02) {
  const m = clamp(mood02, 0, 2);
  const f = m <= 1 ? m : m - 1;
  const bases = [
    [[238, 244, 253], [228, 242, 255], [233, 249, 244]], // canvas base
    [[147, 197, 253], [96,  165, 250], [94,  234, 212]], // orb 1 (top-left)
    [[196, 181, 253], [125, 211, 252], [110, 231, 183]], // orb 2 (right)
    [[251, 207, 232], [165, 243, 252], [186, 230, 253]], // orb 3 (bottom-center)
  ];
  const pick = (row) => m <= 1 ? mixRGB(row[0], row[1], f) : mixRGB(row[1], row[2], f);

  const bgC = pick(bases[0]);
  const c1  = pick(bases[1]);
  const c2  = pick(bases[2]);
  const c3  = pick(bases[3]);

  ctx.fillStyle = rgbStr(bgC, 1);
  ctx.fillRect(0, 0, W, H);

  // 3 gently drifting translucent daylight aurora blobs
  const blobs = [
    { x: 420 + Math.sin(t * 0.42) * 140,  y: 260 + Math.cos(t * 0.35) * 90,  r: 720, c: c1, a: 0.42 },
    { x: 1500 + Math.cos(t * 0.38) * 130, y: 380 + Math.sin(t * 0.44) * 110, r: 760, c: c2, a: 0.38 },
    { x: 960 + Math.sin(t * 0.30) * 180,  y: 940 + Math.cos(t * 0.36) * 80,  r: 740, c: c3, a: 0.36 },
  ];
  blobs.forEach((b) => {
    const g = ctx.createRadialGradient(b.x, b.y, 40, b.x, b.y, b.r);
    g.addColorStop(0, rgbStr(b.c, b.a));
    g.addColorStop(1, rgbStr(b.c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
}

// =========================================================================
// SIGNATURE LIQUID FROSTED GLASS PANEL (translucent milky fill + bright specular rim + soft tinted shadow!)
// =========================================================================
function drawGlassCard(x, y, w, h, r = 28, alpha = 0.72) {
  ctx.save();
  // Soft atmospheric tinted elevation shadow (NEVER harsh black!)
  ctx.shadowColor = 'rgba(37, 74, 128, 0.11)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  roundRect(x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.92, alpha + 0.14)})`);
  g.addColorStop(1, `rgba(255, 255, 255, ${Math.max(0.45, alpha - 0.10)})`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  // Crisp luminous specular glass border (bright white top highlight fading gently downward)
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  bg.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
  bg.addColorStop(1, 'rgba(186, 210, 240, 0.45)');
  ctx.strokeStyle = bg;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawSoftCursor(x, y, pressing = false) {
  ctx.save();
  ctx.translate(x, y);
  const r = pressing ? 15 : 19;
  // VisionOS-style luminous frosted gaze/touch pointer!
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(37, 99, 235, 0.65)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#2563EB'; ctx.fill();
  ctx.restore();
}

// =========================================================================
// ACT 1 (0.00 - 5.00 s): Morning Light Awakens -> Frosted Pill Unfolds -> "Quiet the noise."
// =========================================================================
function drawAct1Intro(t) {
  const openP = silk(seg(t, 0.30, 1.85));
  const outP  = glide(seg(t, 4.25, 5.00));

  // Translucent breathing glass halo rings behind title
  ctx.save();
  ctx.globalAlpha = (1 - outP) * 0.75;
  for (let i = 0; i < 3; i++) {
    const r = lerp(90, 290 + i * 95, openP) + Math.sin(t * 1.4 + i) * 10;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 - i * 0.16})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Frosted Glass Hero Pill expanding smoothly from center orb!
  const pw = lerp(180, 960, openP);
  const ph = lerp(180, 320, openP);
  const yOff = -outP * 80;
  ctx.save();
  ctx.globalAlpha = 1 - outP;
  drawGlassCard(W / 2 - pw / 2, H / 2 - ph / 2 + yOff, pw, ph, lerp(90, 44, openP), 0.74);

  const txtA = silk(seg(t, 1.15, 2.15));
  if (txtA > 0.02) {
    ctx.globalAlpha = txtA * (1 - outP);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2563EB';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('AERA · SPATIAL WORKSPACE', W / 2, H / 2 - 74 + yOff);

    ctx.fillStyle = INK;
    ctx.font = '600 84px "Inter", sans-serif';
    ctx.fillText('Quiet the noise.', W / 2, H / 2 + 4 + yOff);

    ctx.fillStyle = MUTE;
    ctx.font = '400 26px "Inter", sans-serif';
    ctx.fillText('A calm daylight canvas designed for uninterrupted thought.', W / 2, H / 2 + 86 + yOff);
  }
  ctx.restore();
}

// =========================================================================
// ACT 2 (5.00 - 11.50 s): 2.5D Spatial Glass Workspace -> Quiet Mode Dissolves Notification Clutter!
// =========================================================================
function drawAct2Spatial(t) {
  const inP = silk(seg(t, 5.00, 6.20));
  const quietP = silk(seg(t, 7.60, 8.85)); // Quiet Mode toggles ON at 7.60s!
  const outP = glide(seg(t, 10.65, 11.50));
  const visA = clamp(inP * (1 - outP), 0, 1);

  ctx.save();
  ctx.globalAlpha = visA;

  // Floating Spatial Top Dock Pill
  const dockY = lerp(24, 54, inP) - outP * 40;
  drawGlassCard(W / 2 - 340, dockY, 680, 64, 32, 0.78);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '600 18px "Inter", sans-serif';
  ctx.fillText('Aera', W / 2 - 304, dockY + 33);
  ctx.fillStyle = MUTE;
  ctx.font = '400 15px "Inter", sans-serif';
  ctx.fillText('Morning Session · 45 min', W / 2 - 220, dockY + 33);

  // Interactive Quiet Mode Toggle Switch inside top dock!
  const swX = W / 2 + 190, swY = dockY + 14;
  ctx.fillStyle = quietP > 0.4 ? '#0EA5E9' : MUTE;
  ctx.font = '600 14px "Inter", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(quietP > 0.4 ? 'Quiet On' : 'Quiet Mode', swX - 16, dockY + 33);
  roundRect(swX, swY, 68, 36, 18);
  ctx.fillStyle = quietP > 0.4 ? '#0EA5E9' : 'rgba(148, 163, 184, 0.35)';
  ctx.fill();
  ctx.beginPath(); ctx.arc(lerp(swX + 18, swX + 50, quietP), swY + 18, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();

  // LEFT FLOATING GLASS CARD: Calm Focus Ring (gently scales & brightens when Quiet Mode activates!)
  const fx = lerp(110, 148, inP) + quietP * 110;
  const fy = 178 + Math.sin(t * 0.9) * 6;
  const fw = 540, fh = 720;
  drawGlassCard(fx, fy, fw, fh, 36, lerp(0.70, 0.86, quietP));

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0EA5E9';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('DEEP FLOW TIMER', fx + 42, fy + 52);

  // Luminous circular focus progress ring
  const rcx = fx + fw / 2, rcy = fy + 330, rad = 162;
  ctx.beginPath(); ctx.arc(rcx, rcy, rad, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.14)'; ctx.lineWidth = 14; ctx.stroke();
  const arcEnd = -Math.PI / 2 + Math.PI * 2 * lerp(0.64, 0.78, seg(t, 5.0, 11.5));
  const rg = ctx.createLinearGradient(rcx - rad, rcy - rad, rcx + rad, rcy + rad);
  rg.addColorStop(0, '#38BDF8'); rg.addColorStop(1, '#6366F1');
  ctx.beginPath(); ctx.arc(rcx, rcy, rad, -Math.PI / 2, arcEnd);
  ctx.strokeStyle = rg; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '600 68px "Inter", sans-serif';
  ctx.fillText('38:20', rcx, rcy - 8);
  ctx.fillStyle = MUTE;
  ctx.font = '500 18px "Inter", sans-serif';
  ctx.fillText(quietP > 0.4 ? 'Silenced · 0 interruptions' : 'Active session', rcx, rcy + 48);

  // Subtle ambient wave bar inside bottom of Focus card
  for (let i = 0; i < 24; i++) {
    const bx = fx + 78 + i * 16.5;
    const h = 10 + 28 * (0.4 + 0.6 * Math.sin(t * 2.4 + i * 0.45)) * Math.sin((i / 23) * Math.PI);
    roundRect(bx, fy + 606 - h / 2, 6, h, 3);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.45)'; ctx.fill();
  }

  // CENTER-RIGHT FLOATING GLASS CARD: Clean Writing Canvas (grows subtly calmer & wider once clutter fades!)
  const wx = lerp(740, 728, inP) + quietP * 120;
  const wy = 216 - Math.sin(t * 0.8) * 6;
  const ww = 660, wh = 640;
  drawGlassCard(wx, wy, ww, wh, 36, 0.78);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTE;
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText('NOTE · ARCHITECTURE ESSAY', wx + 46, wy + 54);
  ctx.fillStyle = INK;
  ctx.font = '600 42px "Inter", sans-serif';
  ctx.fillText('Design for stillness.', wx + 46, wy + 126);

  const paras = [
    'Great tools recede into the light.',
    'When interfaces stop competing for attention,',
    'ideas unfold at their own natural tempo.',
  ];
  ctx.fillStyle = MUTE;
  ctx.font = '400 22px "Inter", sans-serif';
  paras.forEach((p, i) => ctx.fillText(p, wx + 46, wy + 216 + i * 44));

  // Calm status chip inside note card once Quiet Mode is active!
  if (quietP > 0.2) {
    ctx.save();
    ctx.globalAlpha *= clamp((quietP - 0.2) / 0.6, 0, 1);
    roundRect(wx + 46, wy + 528, 304, 48, 24);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.12)'; ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.font = '600 16px "Inter", sans-serif';
    ctx.fillText('✦  3 alerts gently held until 11:00', wx + 68, wy + 553);
    ctx.restore();
  }

  // FAR-RIGHT CLUTTER NOTIFICATIONS: gently dissolve & drift away in blur when Quiet Mode turns ON at 7.60s!
  if (quietP < 0.96) {
    const NOTIFS = [
      { app: 'Chat · 14 unread',   msg: 'Quick question on deck…', y: 230 },
      { app: 'Mail · 8 new',       msg: 'Weekly sync moved to 4pm',y: 374 },
      { app: 'Social · Trending',  msg: 'New mentions waiting',    y: 518 },
    ];
    ctx.save();
    ctx.globalAlpha *= (1 - quietP);
    if (quietP > 0.05) ctx.filter = `blur(${(quietP * 14).toFixed(1)}px)`;
    NOTIFS.forEach((n, i) => {
      const nx = 1440 + quietP * (120 + i * 40);
      const ny = n.y + quietP * -30;
      drawGlassCard(nx, ny, 390, 114, 24, 0.80);
      ctx.beginPath(); ctx.arc(nx + 32, ny + 40, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#F43F5E'; ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(n.app, nx + 50, ny + 41);
      ctx.fillStyle = MUTE;
      ctx.font = '400 16px "Inter", sans-serif';
      ctx.fillText(n.msg, nx + 50, ny + 76);
    });
    ctx.restore();
  }

  // Luminous soft touch pointer gliding up to toggle Quiet Mode at 7.60s!
  if (t >= 6.40 && t < 8.70) {
    const mp = silk(seg(t, 6.45, 7.55));
    const fadeP = 1 - seg(t, 8.15, 8.70);
    ctx.save();
    ctx.globalAlpha = fadeP;
    drawSoftCursor(lerp(W * 0.65, swX + 34, mp), lerp(H * 0.58, swY + 18, mp), Math.abs(t - 7.60) < 0.14);
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// ACT 3 (11.50 - 18.50 s): Macro Liquid-Glass Atmosphere Slider (Morning Mist -> Alpine Sky -> Mint Breeze!)
// =========================================================================
function drawAct3AtmosphereSlider(t, mood02) {
  const inP  = silk(seg(t, 11.50, 12.50));
  const outP = glide(seg(t, 17.65, 18.50));
  const visA = clamp(inP * (1 - outP), 0, 1);

  const dragP = glide(seg(t, 12.60, 16.50));
  const presetIdx = mood02 < 0.55 ? 0 : (mood02 < 1.45 ? 1 : 2);
  const PRESETS = [
    { name: 'Morning Mist', sub: 'Soft lilac light · gentle rain 34 dB', col: '#6366F1' },
    { name: 'Alpine Sky',   sub: 'Clear cerulean air · crisp breeze 28 dB', col: '#0284C7' },
    { name: 'Mint Breeze',  sub: 'Botanical daylight · open garden 24 dB', col: '#0D9488' },
  ];
  const cur = PRESETS[presetIdx];

  ctx.save();
  ctx.globalAlpha = visA;

  // Floating Hero Liquid-Glass Control Card right at screen center!
  const cw = 1040, ch = 540;
  const cx = W / 2 - cw / 2, cy = H / 2 - ch / 2 + (1 - inP) * 44 - outP * 40;
  drawGlassCard(cx, cy, cw, ch, 44, 0.76);

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = cur.col;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('AMBIENT LIGHT & SOUNDSCAPE', W / 2, cy + 72);

  ctx.fillStyle = INK;
  ctx.font = '600 72px "Inter", sans-serif';
  ctx.fillText(cur.name, W / 2, cy + 150);

  ctx.fillStyle = MUTE;
  ctx.font = '400 24px "Inter", sans-serif';
  ctx.fillText(cur.sub, W / 2, cy + 216);

  // Translucent Liquid-Glass Slider Track!
  const tx = cx + 96, ty = cy + 296, tw = cw - 192, th = 84;
  roundRect(tx, ty, tw, th, 42);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'; ctx.lineWidth = 2; ctx.stroke();

  // Luminous pastel fluid fill inside slider
  const thumbX = tx + 44 + dragP * (tw - 88);
  const fg = ctx.createLinearGradient(tx, ty, thumbX, ty);
  fg.addColorStop(0, 'rgba(99, 102, 241, 0.35)');
  fg.addColorStop(0.5, 'rgba(14, 165, 233, 0.45)');
  fg.addColorStop(1, 'rgba(20, 184, 166, 0.55)');
  roundRect(tx + 6, ty + 6, Math.max(72, thumbX - tx + 36), th - 12, 36);
  ctx.fillStyle = fg; ctx.fill();

  // Tactile Crystal Glass Thumb Sphere
  ctx.save();
  ctx.shadowColor = 'rgba(37, 74, 128, 0.22)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.beginPath(); ctx.arc(thumbX, ty + th / 2, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.beginPath(); ctx.arc(thumbX, ty + th / 2, 11, 0, Math.PI * 2);
  ctx.fillStyle = cur.col; ctx.fill();
  ctx.restore();

  // 3 Preset Dots & Labels underneath
  PRESETS.forEach((pr, i) => {
    const lx = tx + 44 + (i / 2) * (tw - 88);
    ctx.fillStyle = i === presetIdx ? INK : MUTE;
    ctx.font = i === presetIdx ? '600 18px "Inter", sans-serif' : '400 17px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pr.name, lx, ty + th + 48);
  });

  // Soft gaze/touch pointer smoothly guiding the liquid thumb
  if (t >= 12.10 && t < 17.30) {
    const enterC = silk(seg(t, 12.10, 12.58));
    const exitC = 1 - seg(t, 16.70, 17.30);
    ctx.save();
    ctx.globalAlpha = enterC * exitC;
    drawSoftCursor(lerp(W / 2, thumbX, enterC), lerp(cy + ch - 40, ty + th / 2, enterC), t >= 12.60 && t <= 16.50);
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// ACT 4 (18.50 - 24.00 s): Luminous Daylight Pearl Frosted End Card (ZERO Dark Mode!)
// =========================================================================
function drawAct4PearlEnd(t) {
  const p = silk(seg(t, 18.55, 20.15));
  const breathe = 1 + 0.015 * seg(t, 19.50, 24.00);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(breathe, breathe);
  ctx.globalAlpha = p;

  // 3 Concentric Translucent Frosted Refraction Rings
  for (let i = 0; i < 3; i++) {
    const r = 180 + i * 74 + Math.sin(t * 1.1 + i) * 6;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.88 - i * 0.22})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Luminous Central Frosted Pearl Emblem Card
  drawGlassCard(-340, -148, 680, 296, 48, 0.78);

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '600 108px "Inter", sans-serif';
  ctx.fillText('AERA', 0, -24);

  ctx.fillStyle = MUTE;
  ctx.font = '400 30px "Inter", sans-serif';
  ctx.fillText('Breathe while you build.', 0, 56);

  ctx.fillStyle = '#0D9488';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText('aera.space', 0, 108);

  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  // Global atmosphere mood morphs seamlessly from Morning Mist (0) -> Alpine Sky (1) -> Mint Breeze (2) in Act 3!
  const mood02 = glide(seg(t, 12.60, 16.50)) * 2.0;
  drawDaylightAtmosphere(t, mood02);

  if (t < 5.05)       drawAct1Intro(t);
  if (t >= 4.95 && t < 11.55) drawAct2Spatial(t);
  if (t >= 11.45 && t < 18.55) drawAct3AtmosphereSlider(t, mood02);
  if (t >= 18.50)     drawAct4PearlEnd(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
