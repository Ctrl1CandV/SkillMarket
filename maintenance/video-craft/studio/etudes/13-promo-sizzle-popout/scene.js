// 13-promo-sizzle-popout — 120 BPM @ 60fps: warm-stone anchor flash -> 1-beat list jump -> emerald cleanser
// -> 2.4x macro popout stardust slider (UI timescale 150-300ms) -> drum-drop obsidian end card.
import { register, ease, bezier, seg, lerp, clamp, frameTime, rng, loadFonts, FONT_STACK } from '../../../../../video-craft/kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 12.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Newsreader', F + 'newsreader-latin-400-normal.woff2', { weight: '400' }],
  ['Newsreader', F + 'newsreader-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

// Material 3 / Carbon UI curves (0d design constants)
const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const uiStd   = bezier(0.2, 0, 0, 1);

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  paper: '#EFE9DD',
  ink: '#121316',
  mute: '#8B8578',
  rule: 'rgba(18, 19, 22, 0.14)',
  hl: ['#D2B58B', '#A0D3C1', '#BDD19B', '#D7B4A2'],
  emerald: '#2C765A',
  white: '#FFFFFF',
  uiMuted: '#64748B',
  uiBorder: '#E2E8F0',
  purple: '#8653D9',
  indigo: '#5B6EE1',
  obsidian: '#0E1114',
};

// Pre-render physical thin-film interference poster offscreen (real sin^2(2*pi*n*d/lambda) physics, not cheap cos rainbow!)
const posterCanvas = document.createElement('canvas');
posterCanvas.width = 720; posterCanvas.height = 420;
(function buildThinFilmPoster() {
  const g = posterCanvas.getContext('2d');
  const img = g.createImageData(720, 420);
  const d = img.data;
  for (let y = 0; y < 420; y++) {
    for (let x = 0; x < 720; x++) {
      const nx = (x - 360) / 360, ny = (y - 380) / 280;
      const r = Math.hypot(nx * 0.92, ny * 1.15);
      // Curved soap-film dome horizon
      const dome = Math.exp(-Math.pow((r - 0.92) * 5.2, 2));
      const inner = r < 0.92 ? Math.pow(r / 0.92, 2.2) : 0;
      const thick = 480 + 520 * Math.sin(nx * 2.4 + 0.5) * Math.cos(ny * 2.1) + 340 * r;
      const spec = (lam) => Math.pow(Math.sin(2 * Math.PI * 1.33 * thick / lam), 2);
      const R = spec(650), G = spec(540), B = spec(460);
      const energy = clamp(dome * 1.15 + inner * 0.52, 0, 1);
      const bg = 12 + 10 * (1 - y / 420);
      const idx = (y * 720 + x) * 4;
      d[idx]     = clamp(bg + (R * 235 + 35) * energy, 0, 255);
      d[idx + 1] = clamp(bg + (G * 225 + 28) * energy, 0, 255);
      d[idx + 2] = clamp(bg + (B * 245 + 38) * energy, 0, 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
})();

// Deterministic stardust particles inside slider rail
const rDust = rng(42);
const DUST = Array.from({ length: 34 }, () => ({
  x: rDust(), y: 0.18 + rDust() * 0.64, r: 1.4 + rDust() * 2.6,
  spd: 0.10 + rDust() * 0.22, ph: rDust() * Math.PI * 2,
}));

// 8 half-beat (0.25s) editorial anchor-flash cards (0.00 - 2.00s)
const FLASH_CARDS = [
  { pre: 'Design in ', key: 'Kroma', post: ' with living color', font: '400 104px "Newsreader"', hl: COL.hl[0], top: 'An open canvas', bot: 'how optical tone takes shape in the studio.' },
  { pre: 'Crafted with ', key: 'Precision', post: ' at every frame', font: '800 100px "Inter Tight"', hl: COL.hl[1], top: 'Optical engine', bot: 'every curve responds at 60 frames per second.' },
  { pre: 'Inside ', key: 'Kroma', post: ' Typography', font: '700 106px "Inter Tight"', hl: COL.hl[2], top: 'New perspectives', bot: 'type, rhythm, and tone on a single stage.' },
  { pre: 'What if ', key: 'Color', post: ' moved like light', font: '400 106px "Instrument Serif"', hl: COL.hl[3], top: 'Field notes', bot: 'how an idea travels from a sketch to a screen.' },
  { pre: 'A space for ', key: 'Motion', post: ' and craft', font: '400 102px "Newsreader"', hl: COL.hl[1], top: 'People and ideas', bot: 'fluid transitions without a single dropped frame.' },
  { pre: 'Exploring ', key: 'Kroma', post: ' in print', font: 'italic 400 106px "Instrument Serif"', hl: COL.hl[2], top: 'An open canvas', bot: 'warm paper meets luminous optical precision.' },
  { pre: 'Built for ', key: 'Studio', post: ' teams on a deadline', font: '500 92px "JetBrains Mono"', hl: COL.hl[3], top: 'Optical engine', bot: 'exact values, live feedback, zero guesswork.' },
  { pre: 'Meet ', key: 'Kroma', post: ' in live motion', font: '800 104px "Inter Tight"', hl: COL.hl[0], top: 'New perspectives', bot: 'from first draft to final pixel.' },
];

// 4 one-beat (0.50s) list jump items (2.00 - 4.00s)
const LIST_ROWS = [
  { name: 'Type',   spec: 'Optical Kerning · 3 Families' },
  { name: 'Grid',   spec: '12-Col Fluid · Subpixel Lock' },
  { name: 'Tone',   spec: 'OKLCH Gamut · ΔE < 0.4' },
  { name: 'Motion', spec: '60fps Spring · Zero Stutter' },
];

function drawLogoMark(cx, cy, size, color = '#FFFFFF') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.14;
  ctx.lineJoin = 'round';
  // Clean geometric interlocking diamond aperture
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size, 0); ctx.lineTo(0, size); ctx.lineTo(-size, 0); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPointer(x, y, scale = 1, hand = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  if (!hand) {
    // High-contrast black-filled, white-outlined arrow pointer
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 34); ctx.lineTo(9, 26); ctx.lineTo(15, 38);
    ctx.lineTo(20, 35); ctx.lineTo(14, 23); ctx.lineTo(25, 22); ctx.closePath();
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else {
    // Clean high-contrast grabbing hand / precision ring
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  }
  ctx.restore();
}

function drawPaperFrame(topLabel, botLabel) {
  ctx.fillStyle = COL.paper;
  ctx.fillRect(0, 0, W, H);
  // Subtle warm paper top/bottom vignette gradient
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(18,19,22,0.06)');
  vg.addColorStop(0.14, 'rgba(18,19,22,0)');
  vg.addColorStop(0.86, 'rgba(18,19,22,0)');
  vg.addColorStop(1, 'rgba(18,19,22,0.09)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Editorial 1px hairlines (M01: fixed container)
  ctx.strokeStyle = COL.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 136); ctx.lineTo(W - 96, 136);
  ctx.moveTo(96, H - 128); ctx.lineTo(W - 96, H - 128);
  ctx.stroke();

  if (topLabel) {
    ctx.fillStyle = COL.mute;
    ctx.font = '400 28px "Newsreader"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(topLabel, 96, 114);
  }
  if (botLabel) {
    ctx.fillStyle = COL.mute;
    ctx.font = '400 26px "Newsreader"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(botLabel, 96, H - 148);
  }
}

function drawFlashShot(t) {
  const idx = clamp(Math.floor(t / 0.25), 0, FLASH_CARDS.length - 1);
  const localT = t - idx * 0.25;
  const c = FLASH_CARDS[idx];
  drawPaperFrame(c.top, c.bot);

  ctx.save();
  ctx.font = c.font;
  ctx.textBaseline = 'middle';
  const wPre = ctx.measureText(c.pre).width;
  const wKey = ctx.measureText(c.key).width;
  // Lock hero keyword DEAD CENTER horizontally (zero eye hunting!)
  const keyX = W / 2 - wKey / 2;
  const y = H / 2;

  // Highlighter block sweeps across keyword in 90ms (ultra-crisp UI feel)
  const sweep = uiDecel(clamp(localT / 0.09));
  ctx.fillStyle = c.hl;
  ctx.fillRect(keyX - 14, y - 58, (wKey + 28) * sweep, 116);

  ctx.fillStyle = COL.ink;
  ctx.textAlign = 'left';
  ctx.fillText(c.pre, keyX - wPre, y + 4);
  ctx.fillText(c.key, keyX, y + 4);
  ctx.fillText(c.post, keyX + wKey, y + 4);
  ctx.restore();
}

function drawListShot(t) {
  const localT = t - 2.0;
  const active = clamp(Math.floor(localT / 0.50), 0, LIST_ROWS.length - 1);
  const stepT = localT - active * 0.50;
  drawPaperFrame('Optical System  /  01–04', 'Four synchronized layers, one coherent studio.');

  const baseX = 640, startY = 305, gapY = 148;
  LIST_ROWS.forEach((row, i) => {
    const y = startY + i * gapY;
    const isAct = i === active;
    ctx.save();
    ctx.font = '400 116px "Instrument Serif"';
    ctx.textBaseline = 'middle';
    const kw = ctx.measureText(row.name).width;

    if (isAct) {
      const sw = uiDecel(clamp(stepT / 0.10));
      ctx.fillStyle = COL.hl[2];
      ctx.fillRect(baseX - 18, y - 56, (kw + 36) * sw, 110);
    }

    ctx.fillStyle = isAct ? COL.ink : 'rgba(18, 19, 22, 0.34)';
    ctx.textAlign = 'left';
    ctx.fillText(row.name, baseX, y + 4);

    if (isAct) {
      const specA = uiDecel(clamp(stepT / 0.12));
      ctx.globalAlpha = specA;
      ctx.font = '500 28px "JetBrains Mono"';
      ctx.fillStyle = COL.ink;
      ctx.fillText(row.spec, 1080 + (1 - specA) * 14, y + 4);
    }
    ctx.restore();
  });
}

function drawEmeraldCleanser(t) {
  const lt = t - 4.0; // 0.0 -> 1.0s
  ctx.fillStyle = COL.emerald;
  ctx.fillRect(0, 0, W, H);

  const open = seg(lt, 0.0, 0.28, uiDecel);
  const spread = seg(lt, 0.30, 0.36, uiStd);

  const logoX = lerp(W / 2, W / 2 - 260, spread);
  const logoS = lerp(34, 48, open);
  drawLogoMark(logoX, H / 2, logoS, '#FFFFFF');

  if (spread > 0.01) {
    ctx.save();
    ctx.globalAlpha = spread;
    ctx.font = '800 104px "Inter Tight"';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kroma Studio', logoX + 76 + (1 - spread) * 28, H / 2 + 4);
    ctx.restore();
  }
}

function drawPopoutWorkspace(t) {
  const tf = frameTime(t, FPS);
  const lt = t - 5.0;  // 0.0 -> 5.0s
  const ltf = tf - 5.0;

  ctx.fillStyle = COL.white;
  ctx.fillRect(0, 0, W, H);

  // Camera zoom-in on click at lt=0.45s (1.92x macro push in 450ms — keeps all 3 checks + card + poster cleanly framed!)
  const zoomP = seg(lt, 0.45, 0.45, uiDecel);
  const zoom = lerp(1.0, 1.92, zoomP);
  const focusX = lerp(W / 2, 1045, zoomP);
  const focusY = lerp(H / 2, 622, zoomP);

  // Slider value: drags smoothly from 0 (Draft) -> 4 (Print) during lt = 0.95 -> 2.65s
  const dragU = seg(lt, 0.95, 1.70, ease.inOut);
  const dragUf = seg(ltf, 0.95, 1.70, ease.inOut);
  const stopIdx = clamp(Math.round(dragUf * 4), 0, 4);
  const STOPS = [
    { name: 'Draft',    sub: 'Kroma Fast · 8-bit sRGB' },
    { name: 'Balanced', sub: 'Kroma Engine · Standard' },
    { name: 'Crisp',    sub: 'Kroma Engine · Subpixel' },
    { name: 'Studio',   sub: 'Kroma Pro · 16-bit P3' },
    { name: 'Print',    sub: 'OKLCH Optical · Full Fidelity' },
  ];

  // Lightning toggle: hover at 2.85s -> tooltip -> click at 3.25s -> active purple + 3 checkmarks staggered 0.15s
  const tipA = seg(lt, 2.82, 0.16, uiDecel) * (1 - seg(lt, 3.28, 0.12, ease.in));
  const boostOn = lt >= 3.25;
  const boostP = seg(lt, 3.25, 0.20, uiDecel);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-focusX, -focusY);

  // --- Left Sidebar (context) ---
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 280, H);
  ctx.strokeStyle = COL.uiBorder; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(280, 0); ctx.lineTo(280, H); ctx.stroke();

  drawLogoMark(54, 58, 12, '#0F172A');
  ctx.fillStyle = '#0F172A'; ctx.font = '700 22px "Inter Tight"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Kroma Studio', 80, 58);

  const nav = ['Canvas', 'Color Lab', 'Typography', 'Export'];
  nav.forEach((n, i) => {
    ctx.fillStyle = i === 1 ? '#0F172A' : '#94A3B8';
    ctx.font = `${i === 1 ? 600 : 500} 18px "Inter"`;
    ctx.fillText(n, 42, 146 + i * 44);
  });

  // --- Main Workspace Canvas Content (dims slightly when popout opens!) ---
  ctx.save();
  ctx.globalAlpha = lerp(1.0, 0.55, zoomP);
  // Headline message
  ctx.fillStyle = '#0F172A'; ctx.font = '700 28px "Inter Tight"';
  ctx.fillText('Refined optical spectrum for editorial cover.', 430, 154);
  ctx.fillStyle = '#64748B'; ctx.font = '400 20px "Inter"';
  ctx.fillText('Real-time thin-film interference shader with OKLCH gamut lock.', 430, 192);
  ctx.restore();

  // Thin-film iridescent poster artboard (stays SHARP because slider acts on it!)
  const px = 430, py = 236, pw = 560, ph = 326;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.clip();
  ctx.filter = `blur(${((1 - dragU) * 3.5).toFixed(2)}px) saturate(${(0.75 + dragU * 0.45).toFixed(2)})`;
  ctx.drawImage(posterCanvas, px, py, pw, ph);
  ctx.filter = 'none';
  ctx.restore();
  ctx.strokeStyle = 'rgba(15,23,42,0.10)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.stroke();

  // Right-side countable check badges (staggered 0.15s after boost click — M19, all 3 cleanly inside zoomed viewport!)
  const CHECKS = ['ΔE < 0.40', '60fps Lock', 'P3 Gamut'];
  CHECKS.forEach((label, i) => {
    const ca = seg(lt, 3.35 + i * 0.15, 0.18, uiDecel);
    if (ca <= 0.01) return;
    const bx = 1020, by = 434 + i * 44;
    ctx.save();
    ctx.globalAlpha = ca;
    ctx.fillStyle = '#ECFDF5';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(bx, by - 16 + (1 - ca) * 10, 168, 32, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#059669';
    ctx.font = '600 15px "JetBrains Mono"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`✓ ${label}`, bx + 16, by + (1 - ca) * 10);
    ctx.restore();
  });

  // Bottom prompt / toolbar bar (context)
  ctx.save();
  ctx.globalAlpha = lerp(1.0, 0.50, zoomP);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(430, 742, 920, 118, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#94A3B8'; ctx.font = '400 22px "Inter"'; ctx.textAlign = 'left';
  ctx.fillText('Adjust tone, motion curve, or optical grain...', 462, 782);
  // Trigger pill button
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath(); ctx.roundRect(1020, 804, 210, 38, 19); ctx.fill();
  ctx.fillStyle = '#334155'; ctx.font = '500 16px "Inter"'; ctx.textAlign = 'center';
  ctx.fillText('Optical Precision', 1125, 824);
  ctx.restore();

  // --- HERO FLOATING MACRO POPOUT CARD (opens at lt=0.45s!) ---
  const popP = seg(lt, 0.45, 0.26, uiDecel);
  if (popP > 0.01) {
    const cw = 480, ch = 198;
    const cx = 820, cy = 588 + (1 - popP) * 26;
    ctx.save();
    ctx.globalAlpha = popP;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 24); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)'; ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top-left lightning icon (turns purple when clicked at 3.25s)
    const lx = cx + 32, ly = cy + 36;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.fillStyle = boostOn ? COL.purple : '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(2, -11); ctx.lineTo(-7, 2); ctx.lineTo(0, 2); ctx.lineTo(-2, 11); ctx.lineTo(8, -2); ctx.lineTo(1, -2); ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Hover pill around center title during final settle (lt >= 3.85s)
    const hoverA = seg(lt, 3.85, 0.18, uiDecel);
    if (hoverA > 0.01) {
      ctx.fillStyle = `rgba(241, 245, 249, ${hoverA.toFixed(2)})`;
      ctx.beginPath(); ctx.roundRect(cx + 125, cy + 16, 230, 62, 12); ctx.fill();
    }

    // Card title + subtitle (updated on frameTime)
    const st = STOPS[stopIdx];
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 24px "Inter"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(st.name, cx + cw / 2, cy + 38);
    ctx.fillStyle = stopIdx === 4 ? COL.purple : '#64748B';
    ctx.font = '500 15px "Inter"';
    ctx.fillText(st.sub, cx + cw / 2, cy + 64);

    // Stardust Slider Track
    const tx = cx + 28, ty = cy + 114, tw = cw - 56, th = 50;
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 25); ctx.fill();

    // Filled gradient bar (slate -> indigo -> stardust violet!)
    const knobX = lerp(tx + 25, tx + tw - 25, dragU);
    const fillW = Math.max(50, knobX - tx + 25);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(tx, ty, fillW, th, 25); ctx.clip();
    const gRail = ctx.createLinearGradient(tx, ty, tx + tw, ty);
    if (dragU < 0.35) {
      gRail.addColorStop(0, '#94A3B8'); gRail.addColorStop(1, '#64748B');
    } else {
      gRail.addColorStop(0, '#5B6EE1'); gRail.addColorStop(0.55, '#7C3AED'); gRail.addColorStop(1, '#A855F7');
    }
    ctx.fillStyle = gRail;
    ctx.fillRect(tx, ty, fillW, th);

    // Drifting glowing stardust particles inside filled track!
    const dustAlpha = clamp((dragU - 0.25) / 0.55);
    if (dustAlpha > 0.02) {
      for (const p of DUST) {
        const px2 = tx + ((p.x + t * p.spd) % 1) * tw;
        const py2 = ty + p.y * th;
        const twk = 0.45 + 0.55 * Math.sin(t * 7 + p.ph);
        ctx.fillStyle = `rgba(255, 255, 255, ${(dustAlpha * twk * 0.85).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px2, py2, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // 5 stop dots along rail
    for (let s = 0; s < 5; s++) {
      const dx = lerp(tx + 25, tx + tw - 25, s / 4);
      ctx.fillStyle = dx < knobX - 18 ? 'rgba(255,255,255,0.45)' : 'rgba(100,116,139,0.45)';
      ctx.beginPath(); ctx.arc(dx, ty + th / 2, 3, 0, Math.PI * 2); ctx.fill();
    }

    // White physical slider knob
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(knobX, ty + th / 2, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Black floating tooltip over lightning icon (lt = 2.82 -> 3.28s)
    if (tipA > 0.01) {
      ctx.save();
      ctx.globalAlpha = tipA;
      const ttw = 174, tth = 52, ttx = lx - 22, tty = ly - 74 + (1 - tipA) * 8;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.roundRect(ttx, tty, ttw, tth, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '600 15px "Inter"'; ctx.textAlign = 'center';
      ctx.fillText('60fps Live', ttx + ttw / 2, tty + 19);
      ctx.fillStyle = '#94A3B8'; ctx.font = '400 12px "Inter"';
      ctx.fillText('Subpixel optical pass', ttx + ttw / 2, tty + 37);
      ctx.restore();
    }
    ctx.restore();
  }

  // --- ENLARGED HIGH-CONTRAST CURSOR TRAJECTORY ---
  let curX = 1220, curY = 890, isHand = false;
  if (lt < 0.45) {
    const u = seg(lt, 0.0, 0.38, uiDecel);
    curX = lerp(1240, 1110, u); curY = lerp(900, 824, u);
  } else if (lt < 0.95) {
    const u = seg(lt, 0.55, 0.35, uiDecel);
    curX = lerp(1110, 873, u); curY = lerp(824, 727, u);
  } else if (lt < 2.65) {
    isHand = true;
    curX = lerp(873, 1247, dragU); curY = 727;
  } else if (lt < 3.60) {
    const u = seg(lt, 2.68, 0.28, uiDecel);
    curX = lerp(1247, 856, u); curY = lerp(727, 628, u);
  } else {
    const u = seg(lt, 3.60, 0.32, uiDecel);
    curX = lerp(856, 956, u); curY = lerp(628, 642, u);
  }
  drawPointer(curX, curY, lerp(1.1, 0.88, zoomP), isHand);

  ctx.restore();
}

function drawEndCard(t) {
  const lt = t - 10.0; // 0.0 -> 2.0s
  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient emerald-violet glow behind mark
  const rg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 560);
  rg.addColorStop(0, 'rgba(134, 83, 217, 0.16)');
  rg.addColorStop(0.5, 'rgba(44, 118, 90, 0.08)');
  rg.addColorStop(1, 'rgba(14, 17, 20, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  const aIn = seg(lt, 0.0, 0.45, uiDecel);
  const subA = seg(lt, 0.30, 0.55, uiDecel);

  ctx.save();
  ctx.globalAlpha = aIn;
  const sc = lerp(0.96, 1.0, aIn);
  ctx.translate(W / 2, H / 2 - 22);
  ctx.scale(sc, sc);
  drawLogoMark(-248, 0, 34, '#FFFFFF');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 84px "Inter Tight"';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Kroma Studio', -188, 3);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = subA;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.font = 'italic 400 40px "Instrument Serif"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Crafted for every pixel.', W / 2, H / 2 + 64 + (1 - subA) * 10);
  ctx.restore();
}

function seek(t) {
  if (t < 2.0) drawFlashShot(t);
  else if (t < 4.0) drawListShot(t);
  else if (t < 5.0) drawEmeraldCleanser(t);
  else if (t < 10.0) drawPopoutWorkspace(t);
  else drawEndCard(t);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek });
seek(0);
