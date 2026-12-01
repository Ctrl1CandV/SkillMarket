// 21-style-swiss-bauhaus — 24.0s @ 60fps (132.0 BPM, B = 0.4545s):
// STYLE B: International Swiss / Bauhaus Grid — PURE WHITE #FFFFFF + 2.5px Jet-Black Rules + Klein Blue #0044FF + Signal Yellow #FFD600.
// Zero warm paper, zero serif italic, zero soft drop shadows, zero dark obsidian end card!
//   Act 1 (0.00-5.45s):   Mechanical Swiss grid subdivision 1x1 -> 2x2 -> 4x3 live geometric poster
//   Act 2 (5.45-11.82s):  Live MODUL Bento Grid Engine — dragging Klein-Blue divider rails recalculating real UI cells & CSS Grid tokens
//   Act 3 (11.82-17.27s): One-shot Responsive Breakpoint Morph (DESKTOP 1440 -> TABLET 834 -> MOBILE 390) + live Bauhaus token swap
//   Act 4 (17.27-24.00s): 4-shape Bauhaus geometric relay -> 21.27s CRISP PURE-WHITE HIGH-KEY SWISS END LOCK!
import { register, bezier, lerp, clamp, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 24.0;
const B = 60 / 132; // 0.454545s exact beat!
const F = '../../fonts/';
await loadFonts([
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

// Crisp mechanical Swiss snap curve (fast, decisive, zero mushy overshoot)
const snap = bezier(0.12, 0.9, 0.16, 1);
const std  = bezier(0.25, 0, 0.1, 1);

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  white: '#FFFFFF',
  off: '#F5F6F8',
  black: '#0A0A0A',
  blue: '#0044FF',    // International Klein Cobalt
  yellow: '#FFD600',  // Signal Yellow
  red: '#FF2A1F',     // Bauhaus Vermilion
  mute: '#6E737D',
};

function drawSwissRule(x0, y0, x1, y1, lw = 2.5, col = COL.black) {
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}

function drawCell(x, y, w, h, bg = COL.white) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COL.black;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
}

// Crisp zero-shadow Swiss cursor triangle
function drawSwissCursor(x, y, col = COL.blue) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 32); ctx.lineTo(10, 23); ctx.lineTo(24, 23);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = COL.black; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

// =========================================================================
// ACT 1 (0.00 - 5.45 s): Mechanical Grid Subdivision 1x1 -> 2x2 -> 4x3 Bauhaus Poster
// =========================================================================
function drawAct1GridSplit(t) {
  ctx.fillStyle = COL.white;
  ctx.fillRect(0, 0, W, H);

  // Outer architectural frame (pure 2.5px black border, zero shadow!)
  const M = 56, gx = M, gy = M, gw = W - M * 2, gh = H - M * 2;
  ctx.strokeStyle = COL.black; ctx.lineWidth = 2.5;
  ctx.strokeRect(gx, gy, gw, gh);

  // Stage 1 (0..1.82s = 4 beats): 1x1 splits vertically & horizontally into 2x2!
  const sV1 = snap(seg(t, 0.00, 0.42));
  const sH1 = snap(seg(t, 0.91, 1.32));
  // Stage 2 (1.82..3.64s): Subdivides into crisp 4x3 Bauhaus grid!
  const sSub = snap(seg(t, 1.82, 2.35));
  // Stage 3 (3.64..5.45s): Geometric primary-color blocks snap into cells with bold type!
  const sBlk1 = snap(seg(t, 2.73, 3.12));
  const sBlk2 = snap(seg(t, 3.64, 4.02));
  const sBlk3 = snap(seg(t, 4.55, 4.92));

  const colW = gw / 4, rowH = gh / 3;

  // Color Accent Cells (flat zero-shadow primary Bauhaus fills!)
  if (sBlk1 > 0.01) {
    // Top-left Klein Blue square with giant white quarter-arc
    ctx.save();
    ctx.beginPath(); ctx.rect(gx, gy, colW * 2, rowH * sBlk1); ctx.clip();
    ctx.fillStyle = COL.blue;
    ctx.fillRect(gx, gy, colW * 2, rowH);
    ctx.beginPath(); ctx.arc(gx + colW * 2, gy + rowH, rowH * 0.85, Math.PI, Math.PI * 1.5);
    ctx.lineTo(gx + colW * 2, gy + rowH); ctx.closePath();
    ctx.fillStyle = COL.white; ctx.fill();
    ctx.fillStyle = COL.white;
    ctx.font = '800 104px "Inter Tight", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('STRICT', gx + 42, gy + rowH * 0.52);
    ctx.restore();
  }

  if (sBlk2 > 0.01) {
    // Center-right Signal Yellow cell with giant black circle + "GRID"
    ctx.save();
    ctx.beginPath(); ctx.rect(gx + colW * 2, gy + rowH, colW * 2 * sBlk2, rowH); ctx.clip();
    ctx.fillStyle = COL.yellow;
    ctx.fillRect(gx + colW * 2, gy + rowH, colW * 2, rowH);
    ctx.beginPath(); ctx.arc(gx + colW * 3.52, gy + rowH * 1.5, 92, 0, Math.PI * 2);
    ctx.fillStyle = COL.black; ctx.fill();
    ctx.fillStyle = COL.black;
    ctx.font = '800 116px "Inter Tight", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('SYSTEM', gx + colW * 2 + 40, gy + rowH * 1.52);
    ctx.restore();
  }

  if (sBlk3 > 0.01) {
    // Bottom-left Jet Black cell with sharp Bauhaus red triangle + "MODUL"
    ctx.save();
    ctx.beginPath(); ctx.rect(gx, gy + rowH * 2, colW * 3, rowH * sBlk3); ctx.clip();
    ctx.fillStyle = COL.black;
    ctx.fillRect(gx, gy + rowH * 2, colW * 3, rowH);
    ctx.fillStyle = COL.red;
    ctx.beginPath();
    ctx.moveTo(gx + 46, gy + rowH * 2.82);
    ctx.lineTo(gx + 132, gy + rowH * 2.18);
    ctx.lineTo(gx + 218, gy + rowH * 2.82);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.white;
    ctx.font = '800 108px "Inter Tight", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('ZERO CHAOS.', gx + 264, gy + rowH * 2.52);
    ctx.restore();
  }

  // Opening clean giant statement in center cell (with pure white knockout band so rules never cut through letters!)
  if (t < 3.00) {
    const a = 1 - seg(t, 2.45, 2.95);
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = COL.white;
    ctx.fillRect(W / 2 - 560, H / 2 - 110, 1120, 240);
    ctx.fillStyle = COL.black;
    ctx.font = '800 132px "Inter Tight", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('DESIGN BY GRID.', W / 2, H / 2 - 18);
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillStyle = COL.blue;
    ctx.fillText('MODUL // 12-COLUMN MATHEMATICAL ENGINE', W / 2, H / 2 + 88);
    ctx.restore();
  }

  // Crisp Swiss Grid Hairlines sweeping across frame (initial 2x2 center-H line cleanly yields to 4x3 rows!)
  drawSwissRule(gx + gw * 0.5, gy, gx + gw * 0.5, gy + gh * sV1, 2.5);
  if (sSub < 0.5) {
    ctx.save();
    ctx.globalAlpha = 1 - sSub * 2;
    drawSwissRule(gx, gy + gh * 0.5, gx + gw * sH1, gy + gh * 0.5, 2.5);
    ctx.restore();
  }
  if (sSub > 0.01) {
    drawSwissRule(gx + colW, gy, gx + colW, gy + gh * sSub, 2.5);
    drawSwissRule(gx + colW * 3, gy, gx + colW * 3, gy + gh * sSub, 2.5);
    drawSwissRule(gx, gy + rowH, gx + gw * sSub, gy + rowH, 2.5);
    drawSwissRule(gx, gy + rowH * 2, gx + gw * sSub, gy + rowH * 2, 2.5);
  }

  // Clean Swiss Index Coordinates stamped inside empty white cells
  if (sSub > 0.5) {
    ctx.fillStyle = COL.black;
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('01 / A', gx + colW * 2 + 18, gy + 18);
    ctx.fillText('02 / B', gx + 18, gy + rowH + 18);
    ctx.fillText('03 / C', gx + colW * 3 + 18, gy + rowH * 2 + 18);
    ctx.fillStyle = COL.blue;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText('132 BPM · 60 FPS', gx + colW * 2 + 18, gy + rowH - 42);
  }
}

// =========================================================================
// ACT 2 (5.45 - 11.82 s): LIVE MODUL BENTO GRID ENGINE — Interactive Divider Rail Drags!
// =========================================================================
function drawAct2LiveBento(t) {
  ctx.fillStyle = COL.white;
  ctx.fillRect(0, 0, W, H);

  // Top Swiss Utility Header Bar (pure white, solid black bottom rule)
  ctx.fillStyle = COL.black;
  ctx.fillRect(56, 42, 34, 34);
  ctx.fillStyle = COL.yellow;
  ctx.fillRect(73, 42, 17, 17);
  ctx.fillStyle = COL.black;
  ctx.font = '800 28px "Inter Tight", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MODUL', 106, 60);
  ctx.fillStyle = COL.mute;
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText('WORKSPACE / LIVE-BENTO-SYSTEM.GRID', 238, 60);

  // Live dynamic CSS Grid split ratios animated by cursor dragging the vertical & horizontal handles!
  const drag1 = snap(seg(t, 6.35, 7.60)); // widen left column 0.34 -> 0.54
  const drag2 = snap(seg(t, 8.20, 9.55)); // raise mid horizontal rail 0.56 -> 0.38
  const splitX = lerp(0.34, 0.54, drag1);
  const splitY = lerp(0.56, 0.38, drag2);

  // Live CSS Grid readout top-right
  const fr1 = (splitX * 4).toFixed(2);
  const fr2 = ((1 - splitX) * 4).toFixed(2);
  ctx.fillStyle = COL.blue;
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`grid-template-columns: ${fr1}fr ${fr2}fr;`, W - 56, 60);

  drawSwissRule(56, 98, W - 56, 98, 2.5);

  // Main Interactive Bento Container
  const bx = 56, by = 122, bw = W - 112, bh = 898;
  const xCut = bx + bw * splitX;
  const yCut = by + bh * splitY;

  // CELL A (Top-Left): Editorial Hero Metric Block (fluidly scales font & padding to live cell width!)
  drawCell(bx, by, xCut - bx, yCut - by, COL.white);
  ctx.save();
  ctx.beginPath(); ctx.rect(bx + 2, by + 2, xCut - bx - 4, yCut - by - 4); ctx.clip();
  ctx.fillStyle = COL.blue;
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('CELL 01 · FLUID TYPOGRAPHY', bx + 32, by + 28);
  const heroSz = Math.round(lerp(66, 98, drag1));
  ctx.fillStyle = COL.black;
  ctx.font = `800 ${heroSz}px "Inter Tight", sans-serif`;
  ctx.fillText('Every pixel', bx + 32, by + 76);
  ctx.fillText('locks to math.', bx + 32, by + 76 + heroSz * 1.05);
  ctx.restore();

  // CELL B (Top-Right): Signal Yellow Live Geometric Bar Chart (automatically reflows bar spacing!)
  const rx = xCut, rw = bx + bw - xCut, rh1 = yCut - by;
  drawCell(rx, by, rw, rh1, COL.yellow);
  ctx.save();
  ctx.beginPath(); ctx.rect(rx + 2, by + 2, rw - 4, rh1 - 4); ctx.clip();
  ctx.fillStyle = COL.black;
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('CELL 02 · AUTO-REFLOW METRICS', rx + 28, by + 26);
  const bars = [0.42, 0.78, 0.56, 0.94, 0.68, 0.85, 0.50];
  const pad = 32, barGap = 14;
  const barW = (rw - pad * 2 - barGap * (bars.length - 1)) / bars.length;
  const maxBH = rh1 - 110;
  bars.forEach((v, i) => {
    const h = Math.max(18, maxBH * v);
    ctx.fillStyle = i === 3 ? COL.blue : COL.black;
    ctx.fillRect(rx + pad + i * (barW + barGap), by + rh1 - 30 - h, barW, h);
  });
  ctx.restore();

  // CELL C (Bottom-Left): Klein Blue Interactive Geometric Artwork + Alignment Crosshair
  const bh2 = by + bh - yCut;
  drawCell(bx, yCut, xCut - bx, bh2, COL.blue);
  ctx.save();
  ctx.beginPath(); ctx.rect(bx + 2, yCut + 2, xCut - bx - 4, bh2 - 4); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('CELL 03 · PROPORTIONAL CANVAS', bx + 32, yCut + 26);
  const cx = bx + (xCut - bx) * 0.5, cy = yCut + bh2 * 0.54;
  const rad = Math.min(xCut - bx, bh2) * 0.30;
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = COL.white; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = COL.yellow; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx - rad * 1.4, cy); ctx.lineTo(cx + rad * 1.4, cy);
  ctx.moveTo(cx, cy - rad * 1.4); ctx.lineTo(cx, cy + rad * 1.4); ctx.stroke();
  ctx.restore();

  // CELL D (Bottom-Right): Clean Jet-Black Live Compiled Code Output (reflows in real time!)
  drawCell(rx, yCut, rw, bh2, COL.black);
  ctx.save();
  ctx.beginPath(); ctx.rect(rx + 2, yCut + 2, rw - 4, bh2 - 4); ctx.clip();
  ctx.fillStyle = COL.yellow;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('CELL 04 · LIVE COMPILED LAYOUT', rx + 30, yCut + 28);
  const codeLines = [
    `.modul-stage {`,
    `  display: grid;`,
    `  grid-template-columns: ${fr1}fr ${fr2}fr;`,
    `  grid-template-rows: ${(splitY * 100).toFixed(0)}% ${((1 - splitY) * 100).toFixed(0)}%;`,
    `  gap: 0px; border: 2.5px solid #0A0A0A;`,
    `}`,
  ];
  ctx.font = '500 20px "JetBrains Mono", monospace';
  codeLines.forEach((ln, i) => {
    ctx.fillStyle = i === 2 || i === 3 ? COL.yellow : '#FFFFFF';
    ctx.fillText(ln, rx + 30, yCut + 88 + i * 44);
  });
  ctx.restore();

  // Bright Active Drag Handle Indicator on the active divider rail!
  const draggingV = t >= 6.10 && t < 7.90;
  const draggingH = t >= 8.05 && t < 9.90;
  if (draggingV) {
    ctx.fillStyle = COL.red;
    ctx.fillRect(xCut - 4, by, 8, bh);
    ctx.fillStyle = COL.black;
    ctx.fillRect(xCut - 18, by + bh * 0.42, 36, 72);
    ctx.fillStyle = COL.white;
    ctx.fillRect(xCut - 5, by + bh * 0.42 + 22, 3, 28);
    ctx.fillRect(xCut + 2, by + bh * 0.42 + 22, 3, 28);
  }
  if (draggingH) {
    ctx.fillStyle = COL.red;
    ctx.fillRect(bx, yCut - 4, bw, 8);
    ctx.fillStyle = COL.black;
    ctx.fillRect(bx + bw * 0.80, yCut - 18, 72, 36);
    ctx.fillStyle = COL.white;
    ctx.fillRect(bx + bw * 0.80 + 22, yCut - 5, 28, 3);
    ctx.fillRect(bx + bw * 0.80 + 22, yCut + 2, 28, 3);
  }

  // Crisp Swiss Triangle Cursor dragging Rail 1 -> Rail 2!
  let curX, curY;
  if (t < 6.35) {
    const p = snap(seg(t, 5.55, 6.32));
    curX = lerp(W * 0.72, xCut + 4, p);
    curY = lerp(H * 0.78, by + bh * 0.45, p);
  } else if (t < 7.80) {
    curX = xCut + 4;
    curY = by + bh * 0.45;
  } else if (t < 8.20) {
    const p = snap(seg(t, 7.80, 8.18));
    curX = lerp(xCut + 4, bx + bw * 0.82, p);
    curY = lerp(by + bh * 0.45, yCut + 4, p);
  } else {
    curX = bx + bw * 0.82;
    curY = yCut + 4;
  }
  drawSwissCursor(curX, curY, draggingV || draggingH ? COL.red : COL.blue);
}

// =========================================================================
// ACT 3 (11.82 - 17.27 s): One-Shot Responsive Breakpoint Morph (Desktop -> Tablet -> Mobile) + Token Matrix!
// =========================================================================
function drawAct3Responsive(t) {
  ctx.fillStyle = COL.white;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural ruler ticks along top & left margins
  ctx.fillStyle = COL.black;
  for (let x = 80; x < W - 80; x += 40) {
    ctx.fillRect(x, 0, 1.5, x % 160 === 0 ? 18 : 9);
  }

  // Smooth breakpoint morphing width:
  //   11.82..13.64s: DESKTOP 1440px (screen width 1520)
  //   13.64..15.45s: TABLET  834px  (screen width 980)
  //   15.45..17.27s: MOBILE  390px  (screen width 500)
  const pTab = snap(seg(t, 13.64, 14.22));
  const pMob = snap(seg(t, 15.45, 16.02));
  const fw = lerp(lerp(1520, 980, pTab), 500, pMob);
  const fh = 740;
  const fx = W / 2 - fw / 2, fy = 196;

  // Color token switches cleanly on each breakpoint!
  const accent = pMob > 0.5 ? COL.red : (pTab > 0.5 ? COL.yellow : COL.blue);
  const accentFg = pTab > 0.5 && pMob <= 0.5 ? COL.black : COL.white;
  const modeTxt = pMob > 0.5 ? 'MOBILE · 390 PX · 1 COL' : (pTab > 0.5 ? 'TABLET · 834 PX · 2 COL' : 'DESKTOP · 1440 PX · 3 COL');

  // Top Header + Live Width Ruler Pill
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.black;
  ctx.font = '800 54px "Inter Tight", sans-serif';
  ctx.fillText('One grid. Every screen.', W / 2, 86);

  // Dimension bracket line right above morphing viewport
  ctx.strokeStyle = COL.black; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fx, 156); ctx.lineTo(fx + fw, 156);
  ctx.moveTo(fx, 144); ctx.lineTo(fx, 168);
  ctx.moveTo(fx + fw, 144); ctx.lineTo(fx + fw, 168);
  ctx.stroke();
  ctx.fillStyle = COL.white;
  ctx.fillRect(W / 2 - 170, 138, 340, 34);
  ctx.fillStyle = COL.blue;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(modeTxt, W / 2, 156);

  // Morphing Responsive Product Frame (zero shadows, pure solid 3px Swiss frame!)
  ctx.fillStyle = COL.white;
  ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = COL.black; ctx.lineWidth = 3;
  ctx.strokeRect(fx, fy, fw, fh);

  ctx.save();
  ctx.beginPath(); ctx.rect(fx + 2, fy + 2, fw - 4, fh - 4); ctx.clip();

  // Internal Navigation Strip
  ctx.fillStyle = COL.black;
  ctx.fillRect(fx, fy, fw, 64);
  ctx.fillStyle = COL.white;
  ctx.font = '800 22px "Inter Tight", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MODUL.SYSTEM', fx + 26, fy + 33);
  ctx.fillStyle = accent;
  ctx.fillRect(fx + fw - 128, fy + 16, 102, 32);
  ctx.fillStyle = accentFg;
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EXPORT', fx + fw - 77, fy + 33);

  // Internal Responsive Cards dynamically snapping 3-col -> 2-col -> 1-col!
  const cols = pMob > 0.5 ? 1 : (pTab > 0.5 ? 2 : 3);
  const pad = 28, gap = 20;
  const cw = (fw - pad * 2 - gap * (cols - 1)) / cols;
  const ch = cols === 1 ? 184 : (cols === 2 ? 286 : 580);
  const CARDS = [
    { no: '01', title: 'Tokens',  bg: accent,    fg: accentFg, sub: 'Zero CSS bloat' },
    { no: '02', title: 'Columns', bg: COL.off,   fg: COL.black,sub: 'Sub-pixel lock' },
    { no: '03', title: 'Ship',    bg: COL.black, fg: COL.white,sub: 'Native React/CSS' },
  ];
  CARDS.forEach((c, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = fx + pad + col * (cw + gap);
    const cy = fy + 92 + row * (ch + gap);
    ctx.fillStyle = c.bg;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = COL.black; ctx.lineWidth = 2.2;
    ctx.strokeRect(cx, cy, cw, ch);

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = c.fg;
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(c.no, cx + 22, cy + 20);
    ctx.font = '800 44px "Inter Tight", sans-serif';
    ctx.fillText(c.title, cx + 22, cy + 56);
    ctx.font = '500 18px "Inter", sans-serif';
    ctx.globalAlpha = 0.78;
    ctx.fillText(c.sub, cx + 22, cy + 114);
    ctx.globalAlpha = 1;
  });

  ctx.restore();

  // Bottom Token Swatch Selector Bar
  const swY = 978;
  const SW = [
    { name: 'KLEIN BLUE', col: COL.blue, active: pTab <= 0.5 },
    { name: 'SIGNAL YELLOW', col: COL.yellow, active: pTab > 0.5 && pMob <= 0.5 },
    { name: 'BAUHAUS RED', col: COL.red, active: pMob > 0.5 },
  ];
  SW.forEach((s, i) => {
    const sx = W / 2 - 420 + i * 290;
    ctx.fillStyle = s.active ? COL.black : COL.white;
    ctx.fillRect(sx, swY - 24, 260, 48);
    ctx.strokeStyle = COL.black; ctx.lineWidth = 2.2;
    ctx.strokeRect(sx, swY - 24, 260, 48);
    ctx.fillStyle = s.col;
    ctx.fillRect(sx + 12, swY - 12, 24, 24);
    ctx.fillStyle = s.active ? COL.white : COL.black;
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s.name, sx + 48, swY + 1);
  });
}

// =========================================================================
// ACT 4 (17.27 - 24.00 s): 4-Shape Bauhaus Relay -> PURE-WHITE HIGH-KEY SWISS END LOCK!
// =========================================================================
function drawAct4(t) {
  if (t < 21.27) {
    // 17.27-21.27s: 4 crisp 1.0s Bauhaus Geometric Shape Relays (Circle -> Triangle -> Square -> Grid)
    const idx = Math.min(3, Math.floor((t - 17.27) / 1.0));
    const loc = (t - 17.27) - idx * 1.0;
    const p = snap(clamp(loc / 0.36, 0, 1));

    const SLIDES = [
      { bg: COL.blue,   fg: COL.white,  word: 'PROPORTION', shape: 'circle' },
      { bg: COL.yellow, fg: COL.black,  word: 'ALIGNMENT',  shape: 'tri'    },
      { bg: COL.red,    fg: COL.white,  word: 'VELOCITY',   shape: 'square' },
      { bg: COL.black,  fg: COL.white,  word: 'PRECISION',  shape: 'grid'   },
    ];
    const s = SLIDES[idx];
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, W, H);

    // Oversized Bauhaus Primary Geometric Icon on Left, Massive Tight Sans on Right
    ctx.save();
    ctx.translate(440, H / 2);
    ctx.scale(lerp(0.65, 1.0, p), lerp(0.65, 1.0, p));
    ctx.fillStyle = s.fg;
    if (s.shape === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.fill();
    } else if (s.shape === 'tri') {
      ctx.beginPath(); ctx.moveTo(0, -210); ctx.lineTo(220, 185); ctx.lineTo(-220, 185); ctx.closePath(); ctx.fill();
    } else if (s.shape === 'square') {
      ctx.fillRect(-195, -195, 390, 390);
    } else {
      ctx.strokeStyle = COL.yellow; ctx.lineWidth = 10;
      ctx.strokeRect(-190, -190, 380, 380);
      ctx.beginPath();
      ctx.moveTo(0, -190); ctx.lineTo(0, 190);
      ctx.moveTo(-190, 0); ctx.lineTo(190, 0); ctx.stroke();
    }
    ctx.restore();

    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = s.fg;
    ctx.font = '800 156px "Inter Tight", sans-serif';
    ctx.fillText(s.word, 740 + (1 - p) * 60, H / 2 - 14);
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.globalAlpha = 0.78;
    ctx.fillText(`0${idx + 1} / 04 · MODUL DESIGN ENGINE`, 744, H / 2 + 104);
    ctx.globalAlpha = 1;
  } else {
    // 21.27-24.00s: CRISP PURE-WHITE HIGH-KEY SWISS GRID END LOCK! (ZERO dark obsidian!)
    ctx.fillStyle = COL.white;
    ctx.fillRect(0, 0, W, H);
    const p = snap(seg(t, 21.27, 21.85));

    // Crisp outer Swiss grid box + 3 primary color corner blocks locking cleanly!
    const M = 56;
    ctx.strokeStyle = COL.black; ctx.lineWidth = 2.5;
    ctx.strokeRect(M, M, W - M * 2, H - M * 2);

    // Subtle structural crosshairs framing the pure-white brand center
    drawSwissRule(M, 260, W - M, 260, 2.5);
    drawSwissRule(M, H - 260, W - M, H - 260, 2.5);
    drawSwissRule(420, M, 420, H - M, 2.5);
    drawSwissRule(W - 420, M, W - 420, H - M, 2.5);

    // Top-left Klein Blue square, bottom-right Signal Yellow square, top-right Bauhaus Red bar
    ctx.fillStyle = COL.blue;
    ctx.fillRect(M, M, (420 - M) * p, 260 - M);
    ctx.fillStyle = COL.yellow;
    ctx.fillRect(W - 420, H - 260, (420 - M) * p, 260 - M);
    ctx.fillStyle = COL.red;
    ctx.fillRect(W - 420, M, (420 - M) * p, 56);

    // Center Brand Lockup in massive pure-black Inter Tight on luminous white!
    ctx.save();
    ctx.globalAlpha = clamp(p * 1.4, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.black;
    ctx.font = '800 184px "Inter Tight", sans-serif';
    ctx.fillText('MODUL', W / 2, H / 2 - 22);

    ctx.fillStyle = COL.blue;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('modul.grid  //  BUILT ON PURE MATHEMATICS', W / 2, H / 2 + 114);
    ctx.restore();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (t < 5.45)       drawAct1GridSplit(t);
  else if (t < 11.82) drawAct2LiveBento(t);
  else if (t < 17.27) drawAct3Responsive(t);
  else                drawAct4(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
