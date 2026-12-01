// 18-lesson-full-arc-narrated — Full ~28s @ 60fps narrated physics lesson:
// "Why can a hair-thin glass fiber trap light for thousands of kilometers? (Total Internal Reflection)"
// Combines M07 (straw-in-water hook) + M01 (fixed glass/air interface & normal) + M09 (continuous Snell angle sweep)
// + M16 (critical angle 41.8 deg threshold & real-world scale closer) + M13 (same beam wrapped into curved fiber)
// + M08 (frontend HUD + 92% fixed subtitle bar) + M15 (clean VoxCPM Chinese VO).
import { register, bezier, lerp, clamp, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const ZH = '"Inter Tight", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const ZH_BODY = '"Inter", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const MONO = '"JetBrains Mono", "Consolas", monospace';

const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const uiStd   = bezier(0.2, 0, 0, 1);
const uiSpring = (x) => {
  const t = clamp(x, 0, 1);
  if (t === 0 || t === 1) return t;
  return 1 - Math.exp(-7.0 * t) * Math.cos(9.8 * t);
};

// Exact cue schedule (updated automatically from VoxCPM measured durations in vo_meta.js!)
import { VO_DURS } from './vo_meta.js';

const TEXTS = {
  c1: '插进水杯里的吸管，为什么像在水面突然折断了？秘密藏在光速的落差里。',
  c2: '光从玻璃射向空气，角度越大，出射光线越贴近界面。',
  c3: '一旦越过四十一点八度的临界角，光就彻底逃不出去了，而是百分百折回玻璃内部。',
  c4: '把这块玻璃拉成头发丝般细的光纤，就算弯成弧线，每一次碰撞都大于临界角。',
  c5: '全反射像一堵无形的镜墙，锁住这束光，跨越数千公里把信息送到你眼前。',
};

// Build exact non-overlapping timeline with comfortable 0.55s breathing pauses
const GAP = 0.55;
const CUES = [];
let cursorT = 0.40;
for (const id of ['c1', 'c2', 'c3', 'c4', 'c5']) {
  const d = VO_DURS[id] || 4.8;
  CUES.push({ id, t0: +cursorT.toFixed(3), t1: +(cursorT + d).toFixed(3), text: TEXTS[id] });
  cursorT += d + GAP;
}
const [C1, C2, C3, C4, C5] = CUES;
const DUR = +(cursorT + 1.35).toFixed(2);

// Section boundaries aligned to cue starts
const T_REFRACT  = C2.t0 - 0.15;
const T_CRIT_ACT = C3.t0 - 0.15;
const T_CRIT_HIT = C3.t0 + (C3.t1 - C3.t0) * 0.38; // right on "四十一点八度的临界角"
const T_FIBER    = C4.t0 - 0.15;
const T_SCALE    = C5.t0 - 0.15;

// Synced audio events passed to score.js
const EVENTS = [
  ...CUES.map((c) => ({ kind: 'cue', id: c.id, t0: c.t0, t1: c.t1 })),
  { kind: 'swipe', t: T_REFRACT },
  { kind: 'chime', t: T_CRIT_HIT, note: 'A5', gain: 0.044 },
  { kind: 'thud',  t: T_CRIT_HIT + 0.02 },
  { kind: 'swipe', t: T_FIBER },
  { kind: 'chime', t: C4.t0 + 1.4, note: 'D6', gain: 0.032 },
  { kind: 'chime', t: C4.t0 + 2.5, note: 'F#6', gain: 0.032 },
  { kind: 'glass', t: C5.t1 + 0.15, note: 'D6', gain: 0.036 },
];

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  bg: '#0B1220',
  glassFill: 'rgba(56, 189, 248, 0.11)',
  glassEdge: 'rgba(125, 211, 252, 0.34)',
  ink: '#F1F5F9',
  mute: '#94A3B8',
  cyan: '#38BDF8',   // Semantic 1: Glass-confined incident/reflected beam
  coral: '#FB7185',  // Semantic 2: Escaping refracted beam in air
  gold: '#FBBF24',   // Highlight: Critical angle 41.8 deg lock
};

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

function drawGlowBeam(x0, y0, x1, y1, col, intensity = 1, lw = 4.5) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  [
    { w: lw * 5.2, a: 0.11 * intensity },
    { w: lw * 2.4, a: 0.28 * intensity },
    { w: lw,       a: 0.92 * intensity },
  ].forEach((p) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.strokeStyle = col; ctx.globalAlpha = p.a;
    ctx.lineWidth = p.w; ctx.lineCap = 'round'; ctx.stroke();
  });
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = 0.65 * intensity;
  ctx.lineWidth = Math.max(1.5, lw * 0.42); ctx.stroke();
  ctx.restore();
}

// Persistent Top-Left Topic Tag (never blocks diagram)
function drawHeader(stepTag, title) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.cyan;
  ctx.font = `600 15px ${MONO}`;
  ctx.fillText(`OPTICS LAB · ${stepTag}`, 84, 60);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 38px ${ZH}`;
  ctx.fillText(title, 84, 108);
}

// =========================================================================
// SCENE 1 (0 .. T_REFRACT): Strong Phenomenon Hook — Bent Straw in Glass of Water (M07)
// =========================================================================
function drawHookStraw(t) {
  const enterP = uiDecel(seg(t, 0.0, 0.85));
  const bendP  = uiDecel(seg(t, 1.05, 2.35));
  const speedP = uiSpring(seg(t, 2.75, 3.35));

  drawHeader('01 / 现象钩子', '为什么水杯里的吸管看起来“折断”了？');

  const cx = 640, topY = 230, waterY = 470, botY = 790, halfW = 190;

  // Crisp Stylized Glass Beaker (explicit clean flat-vector scientific diagram, NOT fake 2D photorealism!)
  ctx.save();
  // Water fill inside beaker
  roundRect(cx - halfW + 8, waterY, (halfW - 8) * 2, botY - waterY - 8, 16);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  // Water surface line
  ctx.strokeStyle = COL.cyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx - halfW + 8, waterY); ctx.lineTo(cx + halfW - 8, waterY); ctx.stroke();

  // Upper straw in Air (from top-right down to water surface)
  const sxTop = cx + 115, syTop = 185;
  const sxMid = cx + 22,  syMid = waterY;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sxTop, syTop); ctx.lineTo(sxMid, syMid); ctx.stroke();
  ctx.strokeStyle = COL.coral;
  ctx.lineWidth = 8;
  ctx.setLineDash([14, 16]);
  ctx.beginPath(); ctx.moveTo(sxTop, syTop); ctx.lineTo(sxMid, syMid); ctx.stroke();
  ctx.setLineDash([]);

  // Submerged straw: visibly shifted laterally by optical refraction!
  const shiftX = lerp(0, 46, bendP);
  const sxBotTrue = cx - 86, syBot = botY - 26;
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(sxMid + shiftX, syMid + 4); ctx.lineTo(sxBotTrue + shiftX * 0.72, syBot); ctx.stroke();
  ctx.strokeStyle = COL.coral;
  ctx.lineWidth = 8;
  ctx.setLineDash([14, 16]);
  ctx.beginPath(); ctx.moveTo(sxMid + shiftX, syMid + 4); ctx.lineTo(sxBotTrue + shiftX * 0.72, syBot); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Glowing golden refraction offset indicator right at water line!
  if (bendP > 0.25) {
    ctx.save();
    ctx.globalAlpha = clamp((bendP - 0.25) / 0.5, 0, 1);
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sxMid, waterY - 24); ctx.lineTo(sxMid, waterY + 24);
    ctx.moveTo(sxMid + shiftX, waterY - 24); ctx.lineTo(sxMid + shiftX, waterY + 24);
    ctx.stroke();
    roundRect(sxMid + shiftX + 18, waterY - 20, 152, 38, 19);
    ctx.fillStyle = 'rgba(251,191,36,0.20)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = `700 16px ${ZH}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('视线错位折断', sxMid + shiftX + 94, waterY - 1);
    ctx.restore();
  }

  // Beaker outline walls
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, topY);
  ctx.lineTo(cx - halfW, botY - 22);
  ctx.arcTo(cx - halfW, botY, cx - halfW + 22, botY, 22);
  ctx.lineTo(cx + halfW - 22, botY);
  ctx.arcTo(cx + halfW, botY, cx + halfW, botY - 22, 22);
  ctx.lineTo(cx + halfW, topY);
  ctx.stroke();
  ctx.restore();

  // Right Side Speed-of-Light Comparison Cards (clear frontend hierarchy M08!)
  if (speedP > 0.01) {
    const rx = 1040;
    ctx.save();
    ctx.globalAlpha = clamp(speedP * 1.4, 0, 1);
    const cards = [
      { y: 280, tag: 'AIR · 空气',   n: 'n = 1.00', v: '300,000 km/s', bar: 1.00, col: COL.coral },
      { y: 510, tag: 'GLASS · 玻璃', n: 'n = 1.50', v: '200,000 km/s', bar: 0.67, col: COL.cyan },
    ];
    cards.forEach((c) => {
      roundRect(rx, c.y, 740, 184, 20);
      ctx.fillStyle = '#111B2E'; ctx.fill();
      ctx.strokeStyle = `${c.col}55`; ctx.lineWidth = 1.8; ctx.stroke();

      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = c.col;
      ctx.font = `600 17px ${MONO}`;
      ctx.fillText(`${c.tag}   (${c.n})`, rx + 34, c.y + 44);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 42px ${MONO}`;
      ctx.fillText(c.v, rx + 34, c.y + 100);

      // Speed bar visual comparison
      roundRect(rx + 34, c.y + 138, 672, 16, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
      roundRect(rx + 34, c.y + 138, 672 * c.bar * clamp(speedP, 0, 1), 16, 8);
      ctx.fillStyle = c.col; ctx.fill();
    });

    ctx.fillStyle = COL.mute;
    ctx.font = `500 22px ${ZH_BODY}`;
    ctx.fillText('光在不同介质中的速度落差，迫使光线在界面处发生偏折', rx, 756);
    ctx.restore();
  }
}

// =========================================================================
// SCENE 2 & 3 (T_REFRACT .. T_FIBER): Fixed Glass/Air Interface + Continuous Snell Sweep + 41.8° TIR Lock!
// =========================================================================
function drawSnellAndCritical(t) {
  const n1 = 1.50, n2 = 1.00;
  const critDeg = Math.asin(n2 / n1) * 180 / Math.PI; // 41.8103 deg!

  // Continuous incidence angle trajectory:
  //   C2: sweeps smoothly 18° -> 38°
  //   C3 first half: 38° -> 41.81° (holds briefly at critical lock!) -> sweeps to 56° (100% TIR!)
  let theta1Deg;
  if (t < T_CRIT_ACT) {
    theta1Deg = lerp(18.0, 38.0, uiStd(seg(t, T_REFRACT + 0.3, T_CRIT_ACT - 0.15)));
  } else if (t < T_CRIT_HIT) {
    theta1Deg = lerp(38.0, critDeg, uiStd(seg(t, T_CRIT_ACT, T_CRIT_HIT)));
  } else if (t < T_CRIT_HIT + 0.65) {
    theta1Deg = critDeg; // dramatic 0.65s golden pause right on the 41.8° cliff!
  } else {
    theta1Deg = lerp(critDeg, 56.0, uiDecel(seg(t, T_CRIT_HIT + 0.65, T_FIBER - 0.55)));
  }

  const th1 = theta1Deg * Math.PI / 180;
  const sin2 = (n1 / n2) * Math.sin(th1);
  const isTIR = sin2 >= 0.9995;
  const isAtCrit = Math.abs(theta1Deg - critDeg) < 0.35;
  const th2 = isTIR ? Math.PI / 2 : Math.asin(sin2);
  const theta2Deg = th2 * 180 / Math.PI;

  // Exact energy-conserving Fresnel approximation (refl + refr === 100%!)
  const reflRatio = isTIR ? 1.0 : clamp(0.06 + 0.90 * Math.pow(sin2, 5.2), 0.06, 0.98);
  const refrRatio = isTIR ? 0.0 : clamp(1.0 - reflRatio, 0.0, 1.0);

  const ox = 960, oy = 500; // EXACT FIXED REFERENCE ORIGIN (M01)

  // Bottom half: Glass medium (n1 = 1.50)
  ctx.fillStyle = COL.glassFill;
  ctx.fillRect(0, oy, W, H - oy);
  ctx.strokeStyle = isAtCrit || isTIR ? COL.gold : COL.glassEdge;
  ctx.lineWidth = isAtCrit ? 3.5 : 2.2;
  ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();

  // Medium labels on far right
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.font = `600 18px ${MONO}`;
  ctx.fillStyle = 'rgba(251,113,133,0.75)';
  ctx.fillText('AIR · 空气 (n₂ = 1.00)', W - 84, oy - 34);
  ctx.fillStyle = 'rgba(56,189,248,0.85)';
  ctx.fillText('GLASS · 玻璃 (n₁ = 1.50)', W - 84, oy + 36);

  // Vertical dashed Normal Axis (Fixed Reference Layer!)
  ctx.save();
  ctx.strokeStyle = 'rgba(148,163,184,0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.moveTo(ox, 170); ctx.lineTo(ox, 850); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COL.mute;
  ctx.font = `500 15px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('法线 NORMAL', ox, 152);
  ctx.restore();

  // Angle arcs (Incident θ1 in Cyan, Refracted θ2 in Coral)
  const arcR = 96;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, arcR, Math.PI / 2, Math.PI / 2 + th1, false);
  ctx.closePath();
  ctx.fillStyle = 'rgba(56,189,248,0.18)'; ctx.fill();
  ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.2; ctx.stroke();

  if (!isTIR) {
    ctx.beginPath(); ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, arcR, -Math.PI / 2, -Math.PI / 2 + th2, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(251,113,133,0.18)'; ctx.fill();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2.2; ctx.stroke();
  }
  ctx.restore();

  // Laser Beams!
  const L = 410;
  // 1. Incident beam coming from bottom-left into (ox, oy)
  const inX = ox - Math.sin(th1) * L;
  const inY = oy + Math.cos(th1) * L;
  drawGlowBeam(inX, inY, ox, oy, COL.cyan, 1.0, 5.2);

  // 2. Refracted escaping beam in Air (bends toward 90° and vanishes past 41.8°!)
  if (!isTIR || isAtCrit) {
    const outX = ox + Math.sin(th2) * L;
    const outY = oy - Math.cos(th2) * L;
    drawGlowBeam(ox, oy, outX, outY, isAtCrit ? COL.gold : COL.coral, isAtCrit ? 0.95 : refrRatio, 4.8);
  }

  // 3. Internal Reflected beam in Glass (grows to 100% blazing cyan/gold past 41.8°!)
  const refX = ox + Math.sin(th1) * L;
  const refY = oy + Math.cos(th1) * L;
  drawGlowBeam(ox, oy, refX, refY, isTIR ? COL.cyan : '#7DD3FC', reflRatio, isTIR ? 5.6 : 3.2);

  // Bright optical hit core at origin
  ctx.save();
  ctx.beginPath(); ctx.arc(ox, oy, isAtCrit ? 11 : 7, 0, Math.PI * 2);
  ctx.fillStyle = isAtCrit || isTIR ? COL.gold : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Header
  drawHeader(
    isTIR ? '03 / 全反射触发' : '02 / 折射与临界角',
    isTIR ? '越过 41.8° 临界角：100% 全反射锁死在玻璃内' : '入射角越大，出射光线越贴近界面'
  );

  // Top-Left Live Color-Coded Snell's Law Formula Card (M09: visual variables copied live into formula!)
  roundRect(84, 158, 530, 152, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
  ctx.strokeStyle = isTIR ? COL.gold : 'rgba(148,163,184,0.22)'; ctx.lineWidth = 1.6; ctx.stroke();

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.mute;
  ctx.font = `600 14px ${MONO}`;
  ctx.fillText("SNELL'S LAW · 实时公式代入", 112, 190);

  ctx.font = `700 25px ${MONO}`;
  ctx.fillStyle = COL.cyan;
  ctx.fillText(`1.50·sin(${theta1Deg.toFixed(1)}°)`, 112, 236);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('=', 354, 236);
  ctx.fillStyle = isTIR ? COL.gold : COL.coral;
  ctx.fillText(isAtCrit ? '1.00·sin(90.0°)' : (isTIR ? '无实数解!' : `1.00·sin(${theta2Deg.toFixed(1)}°)`), 384, 236);

  ctx.font = `500 17px ${ZH_BODY}`;
  ctx.fillStyle = isTIR ? '#FDE68A' : COL.mute;
  ctx.fillText(
    isAtCrit
      ? 'sin(θ₂) = 1.00  →  出射角恰达 90°（临界锁死）'
      : (isTIR ? `sin(θ₂) = ${sin2.toFixed(2)} > 1  →  光线彻底折回玻璃内部` : `界面反射率 ${Math.round(reflRatio * 100)}%  ·  折射逃逸 ${100 - Math.round(reflRatio * 100)}%`),
    112, 282
  );

  // Top-Right Persistent Angle Readout Card (M08!)
  roundRect(W - 434, 158, 350, 152, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
  ctx.strokeStyle = isTIR ? COL.gold : 'rgba(56,189,248,0.34)'; ctx.lineWidth = 1.8; ctx.stroke();

  ctx.fillStyle = COL.mute;
  ctx.font = `600 14px ${MONO}`;
  ctx.fillText('INCIDENCE ANGLE · 入射角 θ₁', W - 406, 190);
  ctx.fillStyle = isTIR ? COL.gold : COL.cyan;
  ctx.font = `800 50px ${MONO}`;
  ctx.fillText(`${theta1Deg.toFixed(1)}°`, W - 406, 246);
  ctx.fillStyle = isTIR ? '#FDE68A' : COL.mute;
  ctx.font = `600 16px ${ZH}`;
  ctx.fillText(isTIR ? '✓ 100% 全反射 (TIR)' : `临界角 θc = 41.8°`, W - 406, 288);

  // Dramatic Golden Threshold Badge right beside origin when critical angle hits!
  if (isAtCrit || isTIR) {
    const bp = uiSpring(seg(t, T_CRIT_HIT, T_CRIT_HIT + 0.45));
    ctx.save();
    ctx.translate(ox + 260, oy - 74);
    ctx.scale(bp, bp);
    roundRect(-165, -28, 330, 56, 28);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.18)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = `700 20px ${ZH}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(isAtCrit ? '⚡ 41.8° 临界点：光线贴壁' : '🔒 逃逸为 0% · 全反射锁死', 0, 1);
    ctx.restore();
  }
}

// =========================================================================
// SCENE 4 & 5 (T_FIBER .. DUR): Single Persistent Beam Wrapped Into Curved Optical Fiber (M13 + M16)!
// =========================================================================
function fiberCenterY(x) {
  // Smooth S-curve optical fiber across screen x in [120..1800]
  const u = (x - 120) / 1680;
  return 530 - Math.sin(u * Math.PI * 2.0) * 125;
}

function drawCurvedFiberAndScale(t) {
  const isScale = t >= T_SCALE;
  const wrapP = uiDecel(seg(t, T_FIBER, T_FIBER + 1.0));
  const beamP = uiStd(seg(t, T_FIBER + 0.55, T_SCALE + 0.4));
  const scaleP = uiDecel(seg(t, T_SCALE, T_SCALE + 0.95));

  drawHeader(
    isScale ? '05 / 现实尺度' : '04 / 光纤包层与弯曲反射',
    isScale ? '无形的镜墙：锁住光脉冲跨越数千公里' : '拉成头发丝般细的光纤：弯曲时每次碰撞仍大于 41.8°'
  );

  const halfCore = lerp(110, 62, wrapP);
  const halfClad = halfCore + 34;

  // Draw Curved Optical Fiber Cladding (outer) & Glass Core (inner)
  ctx.save();
  // Cladding tube
  ctx.beginPath();
  for (let x = 110; x <= 1810; x += 12) {
    const y = fiberCenterY(x) - halfClad;
    if (x === 110) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let x = 1810; x >= 110; x -= 12) {
    ctx.lineTo(x, fiberCenterY(x) + halfClad);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner Glass Core (n1 = 1.50)
  ctx.beginPath();
  for (let x = 110; x <= 1810; x += 12) {
    const y = fiberCenterY(x) - halfCore;
    if (x === 110) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let x = 1810; x >= 110; x -= 12) {
    ctx.lineTo(x, fiberCenterY(x) + halfCore);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.fill();
  ctx.strokeStyle = COL.cyan;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  // Zig-zag Total Internal Reflection Path inside the S-curved core (7 bounce nodes!)
  const bounceXs = [130, 355, 595, 845, 1105, 1365, 1615, 1790];
  const pts = bounceXs.map((x, idx) => {
    const cy = fiberCenterY(x);
    if (idx === 0 || idx === bounceXs.length - 1) return { x, y: cy, bounce: false };
    const side = idx % 2 === 1 ? -1 : 1;
    return { x, y: cy + side * (halfCore - 5), bounce: true, side };
  });

  // Draw progressive glowing zig-zag laser beam!
  const totalSegs = pts.length - 1;
  const progSegs = beamP * totalSegs;
  for (let i = 0; i < totalSegs; i++) {
    const sp = clamp(progSegs - i, 0, 1);
    if (sp <= 0) break;
    const a = pts[i], b = pts[i + 1];
    const ex = lerp(a.x, b.x, sp);
    const ey = lerp(a.y, b.y, sp);
    drawGlowBeam(a.x, a.y, ex, ey, COL.cyan, 1.0, 4.8);

    // Golden bounce spark + "θ > 41.8°" annotation at bounce points!
    if (sp >= 0.99 && b.bounce) {
      ctx.save();
      ctx.beginPath(); ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = COL.gold; ctx.fill();
      if (i === 1 || i === 3 || i === 5) {
        const ly = b.y + b.side * 58;
        roundRect(b.x - 62, ly - 16, 124, 32, 16);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; ctx.fill();
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.font = `600 14px ${MONO}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('θ > 41.8°', b.x, ly + 0.5);
      }
      ctx.restore();
    }
  }

  // Streaming luminous optical data packets flying along the zig-zag in Act 5!
  if (isScale) {
    for (let p = 0; p < 5; p++) {
      const u = ((t - T_SCALE) * 0.62 + p * 0.20) % 1;
      const f = u * totalSegs;
      const idx = Math.min(totalSegs - 1, Math.floor(f));
      const frac = f - idx;
      const px = lerp(pts[idx].x, pts[idx + 1].x, frac);
      const py = lerp(pts[idx].y, pts[idx + 1].y, frac);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251,191,36,0.45)'; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.restore();
    }
  }

  // Core vs Cladding Label Pills (top-left)
  roundRect(84, 158, 336, 92, 16);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.34)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.cyan; ctx.font = `600 15px ${MONO}`;
  ctx.fillText('● 纤芯 Core · n₁ = 1.50', 108, 188);
  ctx.fillStyle = COL.mute; ctx.font = `500 15px ${MONO}`;
  ctx.fillText('● 包层 Cladding · n₂ = 1.46', 108, 222);

  // Act 5 Real-World Scale Closer Banner (placed cleanly in open TOP-RIGHT where S-curve dips low!)
  if (scaleP > 0.01) {
    ctx.save();
    ctx.globalAlpha = scaleP;
    const bx = W - 640, by = 158 + (1 - scaleP) * 20;
    roundRect(bx, by, 556, 156, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.gold;
    ctx.font = `600 15px ${MONO}`;
    ctx.fillText('REAL-WORLD SCALE · 跨洋光纤网络', bx + 30, by + 38);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 38px ${MONO}`;
    ctx.fillText('200,000 km/s', bx + 30, by + 88);
    ctx.fillStyle = '#BAE6FD';
    ctx.font = `500 19px ${ZH_BODY}`;
    ctx.fillText('无形镜墙锁住光脉冲 · 跨越数千公里直达眼前', bx + 30, by + 130);
    ctx.restore();
  }
}

// =========================================================================
// FIXED 92% HEIGHT SUBTITLE BAND (M08: hides during pauses, crisp contrast pill)
// =========================================================================
function drawSubtitleBand(t) {
  const active = CUES.find((c) => t >= c.t0 && t <= c.t1);
  if (!active) return;
  const fade = Math.min(seg(t, active.t0, active.t0 + 0.14), 1 - seg(t, active.t1 - 0.14, active.t1));
  ctx.save();
  ctx.globalAlpha = clamp(fade, 0, 1);
  ctx.font = `600 32px ${ZH_BODY}`;
  const tw = ctx.measureText(active.text).width;
  const pw = tw + 68, ph = 64;
  const px = W / 2 - pw / 2, py = Math.round(H * 0.92) - ph / 2;
  roundRect(px, py, pw, ph, 16);
  ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(active.text, W / 2, py + ph / 2 + 1);
  ctx.restore();
}

function render(t) {
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural dark-lab grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.06)';
  for (let gx = 80; gx < W; gx += 64) {
    for (let gy = 80; gy < H - 120; gy += 64) ctx.fillRect(gx, gy, 2, 2);
  }

  if (t < T_REFRACT)   drawHookStraw(t);
  else if (t < T_FIBER) drawSnellAndCritical(t);
  else                  drawCurvedFiberAndScale(t);

  drawSubtitleBand(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
  meta: { cues: CUES, events: EVENTS },
});
