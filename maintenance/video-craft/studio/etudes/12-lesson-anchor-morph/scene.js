// 12-lesson-anchor-morph — fixed reference grid + continuous matrix morph + frontend-grade typography.
// 1920x1080 @ 60fps, 12.0s. Pure deterministic seek(t).
import { register, ease, seg, lerp, clamp, frameTime, loadFonts, FONT_STACK } from '../../../../../video-craft/kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 12.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await Promise.all(['600 40px "Noto Sans SC"', '400 32px "Noto Sans SC"'].map(f => document.fonts.load(f, '行列式面积缩放倍率翻转')));

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

// Semantic palette (strictly 2 vector semantics + 1 status accent, high luma_span >= 210)
const COL = {
  bg: '#0B0F17',
  bgRadial: '#131C2B',
  refGrid: 'rgba(226, 232, 240, 0.09)',
  refAxis: 'rgba(226, 232, 240, 0.28)',
  actGrid: 'rgba(56, 189, 248, 0.34)',
  actAxis: 'rgba(56, 189, 248, 0.65)',
  iVec: '#34D399',       // emerald = column 1 (î)
  jVec: '#FB923C',       // coral   = column 2 (ĵ)
  areaPos: '#38BDF8',    // sky blue = positive orientation
  areaZero: '#F43F5E',   // rose red = singular collapse (det = 0)
  areaNeg: '#C084FC',    // violet   = flipped orientation (det < 0)
  ink: '#F8FAFC',
  muted: '#94A3B8',
  panelBg: 'rgba(15, 23, 42, 0.78)',
  panelBorder: 'rgba(148, 163, 184, 0.22)',
};

const SANS = `"Inter Tight", ${FONT_STACK.sans}`;
const BODY = `"Inter", ${FONT_STACK.sans}`;
const MONO = `"JetBrains Mono", Consolas, monospace`;

// Matrix keyframes: [a, b, c, d] representing [[a, b], [c, d]] where î=(a,c), ĵ=(b,d)
const M_ID   = [1.0, 0.0, 0.0, 1.0];   // det =  1.00
const M_EXP  = [2.0, 1.0, 0.5, 1.5];   // det =  2.50 (shear + scale)
const M_ZERO = [2.0, 1.0, 1.0, 0.5];   // det =  0.00 (singular collapse -> counterexample!)
const M_FLIP = [-1.5, 0.5, 0.5, 1.5];  // det = -2.50 (orientation flip)

// Timeline anchors (strictly synced with score.js)
export const T = {
  morph1Start: 1.4, morph1Dur: 2.0,    // 1.4 -> 3.4: expand to 2.50
  hold1End: 4.5,
  morph2Start: 4.5, morph2Dur: 1.8,    // 4.5 -> 6.3: collapse to 0.00 (singular!)
  hold2End: 7.4,
  morph3Start: 7.4, morph3Dur: 2.0,    // 7.4 -> 9.4: flip to -2.50
  settle: 10.2,
};

function matrixAt(t) {
  let m = M_ID.slice();
  const u1 = seg(t, T.morph1Start, T.morph1Dur, ease.inOut);
  if (u1 > 0) m = m.map((v, i) => lerp(M_ID[i], M_EXP[i], u1));
  const u2 = seg(t, T.morph2Start, T.morph2Dur, ease.inOut);
  if (u2 > 0) m = m.map((v, i) => lerp(M_EXP[i], M_ZERO[i], u2));
  const u3 = seg(t, T.morph3Start, T.morph3Dur, ease.inOut);
  if (u3 > 0) m = m.map((v, i) => lerp(M_ZERO[i], M_FLIP[i], u3));
  return m;
}

// Camera subtle framing: keeps full active subject centered in left-center stage (cx=720, cy=570), right side clean for formula card
function camAt(t) {
  const zoom = 1.0
    - 0.14 * seg(t, T.morph1Start, T.morph1Dur, ease.inOut)
    + 0.06 * seg(t, T.morph2Start, T.morph2Dur, ease.inOut)
    - 0.02 * seg(t, T.morph3Start, T.morph3Dur, ease.inOut);
  const cx = 740 - 40 * seg(t, T.morph1Start, T.morph1Dur, ease.inOut);
  const cy = 585 + 15 * seg(t, T.morph3Start, T.morph3Dur, ease.inOut);
  return { cx, cy, unit: 155 * zoom };
}

function toScreen(wx, wy, cam) {
  return [cam.cx + wx * cam.unit, cam.cy - wy * cam.unit];
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawArrow(x0, y0, x1, y1, color, lw = 4.5, head = 16) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ux = dx / len, uy = dy / len;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - ux * (head * 0.7), y1 - uy * (head * 0.7));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - ux * head - uy * head * 0.48, y1 - uy * head + ux * head * 0.48);
  ctx.lineTo(x1 - ux * head + uy * head * 0.48, y1 - uy * head - ux * head * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPillTag(x, y, text, color, align = 'left', alpha = 1, useMono = true) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = useMono ? `500 22px ${MONO}` : `600 21px ${BODY}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 28, ph = 40;
  const rx = align === 'center' ? x - pw / 2 : align === 'right' ? x - pw : x;
  const ry = y - ph / 2;
  ctx.fillStyle = 'rgba(11, 15, 23, 0.90)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  roundRect(rx, ry, pw, ph, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + 14, y + 1);
  ctx.restore();
}

function seek(t) {
  const tf = frameTime(t, FPS);
  const [a, b, c, d] = matrixAt(t);
  const [af, bf, cf, df] = matrixAt(tf);
  const det = a * d - b * c;
  const detf = af * df - bf * cf;
  const cam = camAt(t);

  // 1. Background (rich deep slate radial gradient)
  const bgGrad = ctx.createRadialGradient(cam.cx, cam.cy, 80, cam.cx, cam.cy, 1250);
  bgGrad.addColorStop(0, COL.bgRadial);
  bgGrad.addColorStop(1, COL.bg);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. FIXED REFERENCE LAYER (M01: never moves, proves what transformed!)
  ctx.save();
  const N = 12;
  for (let k = -N; k <= N; k++) {
    const isAxis = k === 0;
    ctx.strokeStyle = isAxis ? COL.refAxis : COL.refGrid;
    ctx.lineWidth = isAxis ? 2 : 1;
    // vertical
    let [x0, y0] = toScreen(k, -N, cam), [x1, y1] = toScreen(k, N, cam);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    // horizontal
    [x0, y0] = toScreen(-N, k, cam); [x1, y1] = toScreen(N, k, cam);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // Ghost outline of original 1x1 unit square (dashed reference anchor)
  const [ox, oy] = toScreen(0, 0, cam);
  const [ux1, uy1] = toScreen(1, 0, cam);
  const [ux2, uy2] = toScreen(1, 1, cam);
  const [ux3, uy3] = toScreen(0, 1, cam);
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ox, oy); ctx.lineTo(ux1, uy1); ctx.lineTo(ux2, uy2); ctx.lineTo(ux3, uy3); ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 3. ACTIVE TRANSFORMED GRID (smoothly morphs over the fixed reference layer)
  const statusColor = Math.abs(det) < 0.12 ? COL.areaZero : det < 0 ? COL.areaNeg : COL.areaPos;
  ctx.save();
  for (let k = -8; k <= 8; k++) {
    const isAxis = k === 0;
    ctx.strokeStyle = isAxis
      ? (Math.abs(det) < 0.12 ? 'rgba(244,63,94,0.75)' : det < 0 ? 'rgba(192,132,252,0.68)' : COL.actAxis)
      : (Math.abs(det) < 0.12 ? 'rgba(244,63,94,0.22)' : det < 0 ? 'rgba(192,132,252,0.24)' : COL.actGrid);
    ctx.lineWidth = isAxis ? 2.4 : 1.25;
    // transformed vertical line x = k
    const [vx0, vy0] = toScreen(a * k + b * -8, c * k + d * -8, cam);
    const [vx1, vy1] = toScreen(a * k + b * 8,  c * k + d * 8,  cam);
    ctx.beginPath(); ctx.moveTo(vx0, vy0); ctx.lineTo(vx1, vy1); ctx.stroke();
    // transformed horizontal line y = k
    const [hx0, hy0] = toScreen(a * -8 + b * k, c * -8 + d * k, cam);
    const [hx1, hy1] = toScreen(a * 8 + b * k,  c * 8 + d * k,  cam);
    ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(hx1, hy1); ctx.stroke();
  }
  ctx.restore();

  // 4. TRANSFORMED UNIT PARALLELOGRAM (Hero Visual!)
  const p0 = toScreen(0, 0, cam);
  const pi = toScreen(a, c, cam);
  const pij = toScreen(a + b, c + d, cam);
  const pj = toScreen(b, d, cam);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]); ctx.lineTo(pi[0], pi[1]); ctx.lineTo(pij[0], pij[1]); ctx.lineTo(pj[0], pj[1]);
  ctx.closePath();
  ctx.fillStyle = Math.abs(det) < 0.12
    ? 'rgba(244, 63, 94, 0.30)'
    : det < 0 ? 'rgba(192, 132, 252, 0.24)' : 'rgba(56, 189, 248, 0.24)';
  ctx.fill();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Area center readout inside parallelogram (fades out cleanly when area collapses near 0)
  const areaAlpha = clamp((Math.abs(det) - 0.25) / 0.55);
  if (areaAlpha > 0.02) {
    const mx = (p0[0] + pij[0]) / 2, my = (p0[1] + pij[1]) / 2;
    ctx.globalAlpha = areaAlpha;
    ctx.font = `800 40px ${MONO}`;
    ctx.fillStyle = COL.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const signStr = detf < 0 ? '−' : '';
    ctx.fillText(`${signStr}${Math.abs(detf).toFixed(2)}×`, mx, my - 8);
    ctx.font = `500 18px ${BODY}`;
    ctx.fillStyle = statusColor;
    ctx.fillText(detf < 0 ? '翻面面积' : '面积倍率', mx, my + 24);
  }
  ctx.restore();

  // Singular collapse pulse ring around the collapsed line (when det ≈ 0)
  const zeroPulse = seg(t, 6.0, 0.45, ease.out) * (1 - seg(t, 7.2, 0.3, ease.in));
  if (zeroPulse > 0.01) {
    ctx.save();
    ctx.globalAlpha = zeroPulse;
    ctx.strokeStyle = COL.areaZero;
    ctx.lineWidth = 6;
    ctx.shadowColor = COL.areaZero;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(pij[0], pij[1]);
    ctx.stroke();
    ctx.restore();
  }

  // 5. BASIS VECTORS î (emerald) and ĵ (coral) + object-side pill callouts (M08)
  drawArrow(p0[0], p0[1], pi[0], pi[1], COL.iVec, 5.5, 18);
  drawArrow(p0[0], p0[1], pj[0], pj[1], COL.jVec, 5.5, 18);

  // Origin dot
  ctx.fillStyle = COL.ink;
  ctx.beginPath(); ctx.arc(p0[0], p0[1], 6, 0, Math.PI * 2); ctx.fill();

  // Vector coordinate callouts anchored next to vector tips (avoid overlap when collinear near det=0)
  const nearZero = clamp(1 - Math.abs(det) / 0.45);
  const iLabelX = clamp(pi[0] + (a >= 0 ? 18 : -18), 90, 1180);
  const iLabelY = clamp(pi[1] + (c <= 0.3 ? 34 : -34) - nearZero * 16, 170, 900);
  drawPillTag(iLabelX, iLabelY, `î (${af.toFixed(1)}, ${cf.toFixed(1)})`, COL.iVec, a >= 0 ? 'left' : 'right');

  const jLabelX = clamp(pj[0] + (b >= 0 ? 18 : -18) + nearZero * 24, 90, 1180);
  const jLabelY = clamp(pj[1] - 34 + nearZero * 84, 170, 900);
  drawPillTag(jLabelX, jLabelY, `ĵ (${bf.toFixed(1)}, ${df.toFixed(1)})`, COL.jVec, b >= 0 ? 'left' : 'right');

  // 6. FRONTEND-GRADE TOP HEADER + CORNER LIVE READOUT (M08: never crowds the grid)
  ctx.save();
  // Subtle top hairline
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(72, 116); ctx.lineTo(W - 72, 116); ctx.stroke();

  // Left: eyebrow + clean title
  ctx.fillStyle = COL.areaPos;
  ctx.font = `500 18px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LINEAR ALGEBRA  /  GEOMETRIC INTUITION', 72, 56);

  ctx.fillStyle = COL.ink;
  ctx.font = `800 38px ${SANS}`;
  ctx.fillText('行列式：二维空间的缩放与翻面倍率', 72, 98);

  // Right: live phase badge (changes smoothly across the 4 acts)
  let phaseLabel = '01 · 单位空间基准';
  let phaseColor = COL.areaPos;
  if (t >= T.morph1Start && t < T.morph2Start) { phaseLabel = '02 · 连续拉伸与剪切'; phaseColor = COL.areaPos; }
  else if (t >= T.morph2Start && t < T.morph3Start) { phaseLabel = '03 · 反例：压扁降维（不可逆）'; phaseColor = COL.areaZero; }
  else if (t >= T.morph3Start) { phaseLabel = '04 · 跨过零点：空间翻面'; phaseColor = COL.areaNeg; }
  drawPillTag(W - 72, 76, phaseLabel, phaseColor, 'right', 1, false);
  ctx.restore();

  // 7. RIGHT-SIDE LIVE MATRIX-TO-FORMULA CARD (M09: color-coded direct copy from î, ĵ)
  const cardX = 1320, cardY = 215, cardW = 528, cardH = 570;
  ctx.save();
  ctx.fillStyle = COL.panelBg;
  ctx.strokeStyle = COL.panelBorder;
  ctx.lineWidth = 1.5;
  roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.stroke();

  // Card header
  ctx.fillStyle = COL.muted;
  ctx.font = `500 18px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('TRANSFORMATION MATRIX  A', cardX + 36, cardY + 48);

  // Column role subtitles (directly mapped to vector colors!)
  ctx.font = `600 19px ${BODY}`;
  ctx.fillStyle = COL.iVec; ctx.fillText('î 落点', cardX + 148, cardY + 102);
  ctx.fillStyle = COL.jVec; ctx.fillText('ĵ 落点', cardX + 314, cardY + 102);

  // Matrix brackets
  const bxL = cardX + 106, bxR = cardX + 432, byT = cardY + 124, byB = cardY + 276;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(bxL + 18, byT); ctx.lineTo(bxL, byT); ctx.lineTo(bxL, byB); ctx.lineTo(bxL + 18, byB);
  ctx.moveTo(bxR - 18, byT); ctx.lineTo(bxR, byT); ctx.lineTo(bxR, byB); ctx.lineTo(bxR - 18, byB);
  ctx.stroke();

  // Matrix entries (color-coded columns = direct visual link to arrows!)
  ctx.font = `500 46px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.iVec;
  ctx.fillText(af.toFixed(1), cardX + 185, cardY + 166);
  ctx.fillText(cf.toFixed(1), cardX + 185, cardY + 236);
  ctx.fillStyle = COL.jVec;
  ctx.fillText(bf.toFixed(1), cardX + 350, cardY + 166);
  ctx.fillText(df.toFixed(1), cardX + 350, cardY + 236);

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cardX + 36, cardY + 312); ctx.lineTo(cardX + cardW - 36, cardY + 312); ctx.stroke();

  // Determinant live formula + color-coded numeric substitution (M09)
  ctx.textAlign = 'left';
  ctx.font = `500 19px ${MONO}`;
  ctx.fillStyle = COL.muted;
  ctx.fillText('det(A) = a·d − b·c', cardX + 36, cardY + 352);

  // Live color-coded substitution row
  const parts = [
    ['= ', COL.muted], [af.toFixed(1), COL.iVec], [' × ', COL.muted], [df.toFixed(1), COL.jVec],
    [' − ', COL.muted], [bf.toFixed(1), COL.jVec], [' × ', COL.muted], [cf.toFixed(1), COL.iVec],
  ];
  let sx = cardX + 36;
  ctx.font = `500 22px ${MONO}`;
  for (const [txt, col] of parts) {
    ctx.fillStyle = col;
    ctx.fillText(txt, sx, cardY + 388);
    sx += ctx.measureText(txt).width;
  }

  // Big live number
  ctx.font = `800 84px ${MONO}`;
  ctx.fillStyle = statusColor;
  const detSign = detf < -0.005 ? '−' : detf > 0.005 ? '+' : '';
  ctx.fillText(`${detSign}${Math.abs(detf).toFixed(2)}`, cardX + 36, cardY + 474);

  // Status interpretation line inside card
  ctx.font = `500 22px ${BODY}`;
  ctx.fillStyle = COL.ink;
  const note = Math.abs(det) < 0.12
    ? '两基向量共线，平面压成一维线'
    : det < 0
      ? 'î 与 ĵ 左右手系互换，空间翻面'
      : det > 1.05
        ? `每个格子面积同步放大 ${detf.toFixed(2)} 倍`
        : '静止灰网格 = 变换前的 1×1 尺子';
  ctx.fillText(note, cardX + 36, cardY + 534);
  ctx.restore();

  // 8. BOTTOM TAKEAWAY BAR (cleanly anchored in safe zone, appears smoothly at 9.8s)
  const takeA = seg(t, 9.6, 0.65, ease.out);
  if (takeA > 0.01) {
    ctx.save();
    ctx.globalAlpha = takeA;
    const barY = 968;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.lineWidth = 1.5;
    roundRect(72, barY - 34, W - 144, 68, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COL.ink;
    ctx.font = `700 28px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('行列式不是背出来的算式 —— 它直接衡量空间被拉大、压扁或翻面的倍率。', W / 2, barY + 1);
    ctx.restore();
  }
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { T } });
seek(0);
