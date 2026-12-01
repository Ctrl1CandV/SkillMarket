// 16-promo-flagship-sizzle — Full 28.0s @ 60fps (120.0 BPM, 14 bars) four-act product film:
//   Act 1 (0.0-6.0s):   Editorial masthead -> 8x0.25s warm-stone anchor flash -> 4x0.50s index jump -> emerald cleanser
//   Act 2 (6.0-12.0s):  4-cursor live multiplayer artboard -> split obsidian IDE token diff + live preview
//   Act 3 (12.0-20.0s): Laser scanline reveal -> 5.0s silky 2x macro stardust slider + thin-film poster -> 3D extruded slanted timeline
//   Act 4 (20.0-28.0s): 4x0.50s kinetic proof sprint -> converging lock -> 25.0s sudden -15 dB drum-drop obsidian end card
import { register, ease, bezier, lerp, clamp, frameTime, rng, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 28.0;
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

// Material 3 / Carbon UI motion curves
const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const uiStd   = bezier(0.2, 0, 0, 1);
const uiSpring = (x) => {
  const t = clamp(x, 0, 1);
  if (t === 0 || t === 1) return t;
  return 1 - Math.exp(-7.5 * t) * Math.cos(10.5 * t);
};

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  paper: '#EFE9DD',
  paperDeep: '#E5DEC9',
  ink: '#121316',
  mute: '#7B7568',
  rule: 'rgba(18, 19, 22, 0.14)',
  hl: ['#D8BA8E', '#9CD2BE', '#BED29A', '#DFA8AF'],
  emerald: '#1E6B50',
  emeraldBright: '#2BD692',
  cobalt: '#1D4ED8',
  obsidian: '#0A0D12',
  panel: '#12161E',
  white: '#FFFFFF',
  uiBg: '#F6F5F1',
  uiBorder: '#E2E6EC',
  uiMuted: '#64748B',
};

// === Pre-rendered subtle organic paper grain tile (fast, deterministic) ===
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 240; grainCanvas.height = 240;
(function buildGrain() {
  const g = grainCanvas.getContext('2d');
  const img = g.createImageData(240, 240);
  const rand = rng(1601);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 44;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 14;
  }
  g.putImageData(img, 0, 0);
})();
const grainPat = ctx.createPattern(grainCanvas, 'repeat');

// === Physical thin-film interference engine (real sin^2(2*pi*n*d/lambda), 3 optical wavelengths) ===
function thinFilmRGB(dNm) {
  const n = 1.46;
  const refl = (lam) => {
    const s = Math.sin((2 * Math.PI * n * dNm) / lam);
    return s * s;
  };
  return [refl(645), refl(535), refl(450)];
}

// Precompute 5 calibrated optical posters (380..690 nm) for silky real-time crossfade at 60fps!
const STOPS_NM = [380, 460, 540, 610, 690];
const STOP_LABELS = ['380 nm · Violet', '460 nm · Cobalt', '540 nm · Emerald', '610 nm · Amber', '690 nm · Ruby'];
const filmCanvases = STOPS_NM.map((baseNm, idx) => {
  const cv = document.createElement('canvas');
  cv.width = 760; cv.height = 460;
  const g = cv.getContext('2d');
  const img = g.createImageData(760, 460);
  const d = img.data;
  for (let y = 0; y < 460; y++) {
    const ny = (y / 460) * 2 - 1;
    for (let x = 0; x < 760; x++) {
      const nx = (x / 760) * 2 - 1;
      const r = Math.hypot(nx * 1.15 - 0.12, ny * 0.92 + 0.05);
      const wave = Math.sin(nx * 3.1 + idx * 0.45) * 0.14 + Math.cos(ny * 2.6 - nx * 1.4) * 0.10;
      const thick = baseNm + 160 * Math.exp(-r * r * 1.45) + 95 * wave;
      const [rr, gg, bb] = thinFilmRGB(thick);
      const spec = Math.pow(clamp(1 - r * 0.72, 0, 1), 1.8) * 0.92 + 0.16;
      const rim = Math.exp(-Math.pow((r - 0.62) * 5.2, 2)) * 0.55;
      const k = (y * 760 + x) * 4;
      d[k]     = clamp(Math.round((16 + 220 * rr * spec + 165 * rim * (0.5 + rr * 0.5))), 0, 255);
      d[k + 1] = clamp(Math.round((20 + 225 * gg * spec + 175 * rim * (0.5 + gg * 0.5))), 0, 255);
      d[k + 2] = clamp(Math.round((28 + 235 * bb * spec + 185 * rim * (0.5 + bb * 0.5))), 0, 255);
      d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // Subtle crisp architectural grid overlay on poster
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(380, 230, 148, 0, Math.PI * 2);
  g.moveTo(48, 230); g.lineTo(712, 230);
  g.moveTo(380, 36); g.lineTo(380, 424);
  g.stroke();
  return cv;
});

// Pre-render blurred version of poster for Act 3 scanline reveal
const blurPoster = document.createElement('canvas');
blurPoster.width = 760; blurPoster.height = 460;
{
  const bg = blurPoster.getContext('2d');
  bg.filter = 'blur(18px) brightness(0.78)';
  bg.drawImage(filmCanvases[2], -20, -20, 800, 500);
}

// Deterministic stardust particles inside macro slider track
const STARS = (() => {
  const rand = rng(1688);
  return Array.from({ length: 84 }, () => ({
    x: rand(), y: rand(),
    r: 0.7 + rand() * 1.8,
    sp: 0.6 + rand() * 1.9,
    ph: rand() * Math.PI * 2,
    hue: rand() > 0.5 ? '#9BF6D3' : '#C4B5FD',
  }));
})();

// === Drawing Primitives ===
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

function drawCursor(x, y, scale = 1, label = '', color = '#121316', pressing = false) {
  ctx.save();
  ctx.translate(x, y);
  const s = scale * (pressing ? 0.88 : 1);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(7.2, 20.4);
  ctx.lineTo(12.2, 30.8);
  ctx.lineTo(16.2, 28.8);
  ctx.lineTo(11.2, 18.4);
  ctx.lineTo(20.0, 18.4);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  if (label) {
    ctx.shadowBlur = 6;
    ctx.font = '600 13px "Inter", sans-serif';
    const tw = ctx.measureText(label).width;
    roundRect(14, 22, tw + 18, 24, 12);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 23, 34.5);
  }
  ctx.restore();
}

function drawBlendedFilm(x, y, w, h, pos01) {
  const f = clamp(pos01, 0, 1) * (filmCanvases.length - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(filmCanvases.length - 1, i0 + 1);
  const a = f - i0;
  ctx.save();
  ctx.drawImage(filmCanvases[i0], x, y, w, h);
  if (a > 0.005) {
    ctx.globalAlpha = a;
    ctx.drawImage(filmCanvases[i1], x, y, w, h);
  }
  ctx.restore();
}

// =========================================================================
// ACT 1 (0.00 - 6.00 s): Warm-Stone Editorial -> 8x0.25s Flash -> 4x0.50s List -> Emerald Cleanser
// =========================================================================
function drawAct1(t) {
  if (t < 4.50) {
    ctx.fillStyle = COL.paper;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = grainPat;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial header bar across top
    ctx.fillStyle = COL.mute;
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('KROMA STUDIO · VOL. 04', 100, 74);
    ctx.textAlign = 'right';
    ctx.fillText('60 FPS · OPTICAL ENGINE', W - 100, 74);
    ctx.fillStyle = COL.rule;
    ctx.fillRect(100, 94, W - 200, 1.5);

    if (t < 0.50) {
      // 0.00-0.50s: Crisp editorial masthead
      const p = uiDecel(t / 0.35);
      const sc = lerp(1.0, 1.035, t / 0.50);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(sc, sc);
      ctx.globalAlpha = clamp(p * 1.4, 0, 1);
      ctx.fillStyle = COL.ink;
      ctx.font = '400 italic 138px "Instrument Serif", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('The optical design engine.', 0, -24 + (1 - p) * 28);
      ctx.font = '500 22px "JetBrains Mono", monospace';
      ctx.fillStyle = COL.mute;
      ctx.fillText('CO-CREATE · COMPILE · REFRACT · SHIP', 0, 86);
      ctx.restore();
    } else if (t < 2.50) {
      // 0.50-2.50s: 8 x 0.25s anchored half-beat flashes
      const WORDS = [
        { k: '01', w: 'Sketch',    font: '400 italic 172px "Instrument Serif", Georgia, serif', hl: COL.hl[0] },
        { k: '02', w: 'ITERATE',   font: '800 156px "Inter Tight", sans-serif',                 hl: COL.hl[1] },
        { k: '03', w: 'co-create', font: '500 132px "JetBrains Mono", monospace',               hl: COL.hl[2] },
        { k: '04', w: 'Compile',   font: '400 172px "Instrument Serif", Georgia, serif',        hl: COL.hl[3] },
        { k: '05', w: 'REFRACT',   font: '800 158px "Inter Tight", sans-serif',                 hl: COL.hl[1] },
        { k: '06', w: 'measure',   font: '500 134px "JetBrains Mono", monospace',               hl: COL.hl[0] },
        { k: '07', w: 'Inspect',   font: '400 italic 172px "Instrument Serif", Georgia, serif', hl: COL.hl[2] },
        { k: '08', w: 'SHIP.',     font: '800 176px "Inter Tight", sans-serif',                 hl: COL.hl[3] },
      ];
      const idx = Math.min(7, Math.floor((t - 0.50) / 0.25));
      const loc = ((t - 0.50) - idx * 0.25) / 0.25;
      const item = WORDS[idx];
      const sweep = uiDecel(clamp(loc / 0.55, 0, 1));

      ctx.save();
      ctx.font = item.font;
      const tw = ctx.measureText(item.w).width;
      const bx = W / 2 - tw / 2 - 34;
      const bw = tw + 68;
      // Highlighter wash sweeps cleanly behind anchored word
      roundRect(bx, H / 2 - 96, bw * sweep, 192, 14);
      ctx.fillStyle = item.hl;
      ctx.fill();

      ctx.fillStyle = COL.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.w, W / 2, H / 2 + 4);

      // Step counter & thin progress bar
      ctx.font = '500 22px "JetBrains Mono", monospace';
      ctx.fillStyle = COL.mute;
      ctx.fillText(`ACT I · ${item.k} / 08`, W / 2, H / 2 - 156);
      ctx.fillStyle = COL.rule;
      ctx.fillRect(W / 2 - 180, H / 2 + 162, 360, 4);
      ctx.fillStyle = COL.ink;
      ctx.fillRect(W / 2 - 180, H / 2 + 162, 360 * ((idx + 1) / 8), 4);
      ctx.restore();
    } else {
      // 2.50-4.50s: 4 x 0.50s 1-beat list jump
      const ROWS = [
        { n: '01', name: 'Multiplayer Canvas',  meta: '4 cursors · 0.8 ms sync' },
        { n: '02', name: 'Live Shader Tokens',  meta: 'Instant AST diff · +42 -11' },
        { n: '03', name: 'Thin-Film Optics',    meta: 'Physical 380–690 nm interference' },
        { n: '04', name: 'Extruded Releases',   meta: 'Version timeline · v4.0 Engine' },
      ];
      const active = Math.min(3, Math.floor((t - 2.50) / 0.50));
      const loc = ((t - 2.50) - active * 0.50) / 0.50;
      const pop = uiDecel(clamp(loc / 0.35, 0, 1));

      ctx.save();
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillStyle = COL.mute;
      ctx.textAlign = 'left';
      ctx.fillText('SYSTEM ARCHITECTURE · FOUR PILLARS', 180, 224);

      const startY = 285, rowH = 152;
      ROWS.forEach((r, i) => {
        const y = startY + i * rowH;
        const isAct = i === active;
        if (isAct) {
          roundRect(148, y - 16, W - 296, rowH - 22, 16);
          ctx.fillStyle = COL.ink;
          ctx.fill();
        } else {
          ctx.fillStyle = COL.rule;
          ctx.fillRect(180, y + rowH - 36, W - 360, 1.5);
        }

        const shiftX = isAct ? lerp(18, 0, pop) : 0;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.font = '500 26px "JetBrains Mono", monospace';
        ctx.fillStyle = isAct ? COL.emeraldBright : COL.mute;
        ctx.fillText(r.n, 194 + shiftX, y + 50);

        ctx.font = isAct ? '700 54px "Inter Tight", sans-serif' : '400 50px "Instrument Serif", Georgia, serif';
        ctx.fillStyle = isAct ? COL.paper : 'rgba(18,19,22,0.52)';
        ctx.fillText(r.name, 286 + shiftX, y + 50);

        ctx.textAlign = 'right';
        ctx.font = '500 22px "JetBrains Mono", monospace';
        ctx.fillStyle = isAct ? 'rgba(239,233,221,0.88)' : 'rgba(18,19,22,0.34)';
        ctx.fillText(r.meta, W - 194, y + 50);
      });
      ctx.restore();
    }
  } else {
    // 4.50-6.00s: Emerald Cleanser + Beat Punch into Drop 1
    ctx.fillStyle = COL.emerald;
    ctx.fillRect(0, 0, W, H);
    const p1 = uiDecel(seg(t, 4.50, 4.88));
    const p2 = uiDecel(seg(t, 5.25, 5.62));
    const zoom = lerp(1.0, 1.05, seg(t, 4.50, 6.00));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.globalAlpha = p1;
    ctx.fillStyle = '#F5F2EA';
    ctx.font = '400 italic 118px "Instrument Serif", Georgia, serif';
    ctx.fillText('Built for teams.', 0, -64 + (1 - p1) * 28);

    // Expanding hairline divider
    ctx.fillStyle = 'rgba(245,242,234,0.35)';
    ctx.fillRect(-260 * p2, 8, 520 * p2, 2);

    ctx.globalAlpha = p2;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 112px "Inter Tight", sans-serif';
    ctx.fillText('Felt at 60 fps.', 0, 88 + (1 - p2) * 24);
    ctx.restore();
  }
}

// =========================================================================
// ACT 2A (6.00 - 9.00 s): Drop 1 — 4-Cursor Live Multiplayer Studio Canvas
// =========================================================================
function drawAct2Multiplayer(t) {
  const lt = t - 6.00;
  const camZoom = lerp(1.0, 1.08, uiDecel(clamp(lt / 3.0, 0, 1)));
  ctx.fillStyle = '#EAECEF';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-W / 2, -H / 2);

  // Main App Shell
  const ax = 90, ay = 64, aw = 1740, ah = 952;
  ctx.shadowColor = 'rgba(10,14,22,0.16)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  roundRect(ax, ay, aw, ah, 20);
  ctx.fillStyle = COL.uiBg;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  ctx.save();
  roundRect(ax, ay, aw, ah, 20);
  ctx.clip();

  // Top Bar
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(ax, ay, aw, 64);
  ctx.fillStyle = COL.uiBorder;
  ctx.fillRect(ax, ay + 64, aw, 1.5);
  // Window dots + Title
  ['#FF5F56', '#FFBD2E', '#27C93F'].forEach((c, i) => {
    ctx.beginPath(); ctx.arc(ax + 30 + i * 22, ay + 32, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill();
  });
  ctx.font = '600 18px "Inter", sans-serif';
  ctx.fillStyle = COL.ink;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('kroma / brand-campaign-2026.krm', ax + 114, ay + 33);

  // Live collaborator avatar pills on right
  const collab = [
    { name: 'M', c: '#E85D4A' },
    { name: 'L', c: '#3B82F6' },
    { name: 'K', c: '#10B981' },
    { name: 'N', c: '#8B5CF6' },
  ];
  collab.forEach((p, i) => {
    const px = ax + aw - 245 + i * 32;
    ctx.beginPath(); ctx.arc(px, ay + 32, 16, 0, Math.PI * 2);
    ctx.fillStyle = p.c; ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '700 13px "Inter", sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(p.name, px, ay + 33);
  });
  roundRect(ax + aw - 110, ay + 16, 86, 32, 8);
  ctx.fillStyle = COL.ink; ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '600 14px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('Share', ax + aw - 67, ay + 32.5);

  // Left Dark Layer Sidebar (#13161C)
  const sbW = 310;
  ctx.fillStyle = '#13161C';
  ctx.fillRect(ax, ay + 65, sbW, ah - 65);
  ctx.fillStyle = 'rgba(255,255,255,0.44)';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LAYERS · LIVE SYNC', ax + 26, ay + 104);

  const mayaSelect = seg(t, 6.45, 6.60);
  const leoColor = uiDecel(seg(t, 7.65, 8.15));
  const layers = [
    { name: 'Frame · Hero Poster', tag: 'F', active: false },
    { name: 'Optical Orb Shader',  tag: '◆', active: mayaSelect > 0.3, col: '#E85D4A' },
    { name: 'Headline · SIGNAL',   tag: 'T', active: t > 7.40, col: '#10B981' },
    { name: 'Accent Palette Token',tag: '●', active: t > 7.55, col: '#3B82F6' },
    { name: 'Grid Guides · 12col', tag: '#', active: false },
  ];
  layers.forEach((L, i) => {
    const ly = ay + 132 + i * 58;
    if (L.active) {
      roundRect(ax + 14, ly, sbW - 28, 46, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fill();
      ctx.fillStyle = L.col;
      ctx.fillRect(ax + 14, ly + 10, 4, 26);
    }
    ctx.fillStyle = L.active ? '#FFFFFF' : 'rgba(255,255,255,0.60)';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(L.tag, ax + 30, ly + 24);
    ctx.font = '500 16px "Inter", sans-serif';
    ctx.fillText(L.name, ax + 58, ly + 24);
  });

  // Subtle dot grid in workspace
  ctx.fillStyle = 'rgba(18,19,22,0.10)';
  for (let gx = ax + sbW + 32; gx < ax + aw - 20; gx += 32) {
    for (let gy = ay + 96; gy < ay + ah - 20; gy += 32) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Right Inspector Panel (compact swatches)
  const ipX = ax + aw - 260;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(ipX, ay + 65, 260, ah - 65);
  ctx.fillStyle = COL.uiBorder;
  ctx.fillRect(ipX, ay + 65, 1.5, ah - 65);
  ctx.fillStyle = COL.uiMuted;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText('OPTICAL PALETTE', ipX + 24, ay + 106);
  const swatches = ['#334155', '#1E6B50', '#1D4ED8', '#8B5CF6'];
  swatches.forEach((sc, i) => {
    const sx = ipX + 24 + i * 54, sy = ay + 130;
    roundRect(sx, sy, 42, 42, 10);
    ctx.fillStyle = sc; ctx.fill();
    const sel = (leoColor < 0.2 && i === 0) || (leoColor >= 0.2 && i === 1);
    if (sel) {
      ctx.strokeStyle = '#3B82F6'; ctx.lineWidth = 3; ctx.stroke();
    }
  });
  ctx.fillStyle = COL.uiMuted;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText('TELEMETRY', ipX + 24, ay + 224);
  ctx.fillStyle = COL.ink;
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText('0.8 ms', ipX + 24, ay + 260);
  ctx.fillStyle = '#10B981';
  ctx.font = '500 14px "Inter", sans-serif';
  ctx.fillText('● 4 active peers', ipX + 24, ay + 292);

  // Center Artboard Poster being collaboratively edited!
  const px = ax + sbW + 170, py = ay + 132, pw = 830, ph = 740;
  ctx.shadowColor = 'rgba(15,23,42,0.12)';
  ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  roundRect(px, py, pw, ph, 16);
  // Poster background shifts smoothly when Leo clicks swatch
  const bgR = Math.round(lerp(24, 14, leoColor));
  const bgG = Math.round(lerp(29, 38, leoColor));
  const bgB = Math.round(lerp(39, 34, leoColor));
  ctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  // Maya drags Optical Orb from offset (-145, 55) right into center snap (0, 0) at t=7.20s!
  const dragP = uiDecel(seg(t, 6.55, 7.20));
  const orbX = px + pw * 0.5 + lerp(-148, 0, dragP);
  const orbY = py + ph * 0.44 + lerp(58, 0, dragP);
  ctx.save();
  ctx.beginPath();
  ctx.arc(orbX, orbY, 152, 0, Math.PI * 2);
  ctx.clip();
  drawBlendedFilm(orbX - 240, orbY - 170, 480, 340, lerp(0.15, 0.52, leoColor));
  ctx.restore();
  ctx.beginPath(); ctx.arc(orbX, orbY, 152, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();

  // Live magenta smart alignment guides flashing right when orb snaps to center (7.15-7.85s)
  const snapA = Math.sin(clamp(seg(t, 7.16, 7.85), 0, 1) * Math.PI);
  if (snapA > 0.02) {
    ctx.save();
    ctx.globalAlpha = snapA * 0.9;
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.5, py); ctx.lineTo(px + pw * 0.5, py + ph);
    ctx.moveTo(px, py + ph * 0.44); ctx.lineTo(px + pw, py + ph * 0.44);
    ctx.stroke();
    ctx.setLineDash([]);
    roundRect(px + pw * 0.5 + 10, py + 18, 92, 26, 6);
    ctx.fillStyle = '#F43F5E'; ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.fillText('X: 0 px', px + pw * 0.5 + 56, py + 31);
    ctx.restore();
  }

  // Headline inside poster (Kai selects & tightens tracking at 7.45-8.20s)
  const kaiP = uiDecel(seg(t, 7.45, 8.15));
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F5F2EA';
  ctx.font = '800 94px "Inter Tight", sans-serif';
  ctx.fillText('SIGNAL', px + pw * 0.5, py + ph * 0.78);
  ctx.fillStyle = 'rgba(245,242,234,0.68)';
  ctx.font = '400 italic 30px "Instrument Serif", Georgia, serif';
  ctx.fillText('Optical Precision · 2026', px + pw * 0.5, py + ph * 0.88);
  // Kai's green selection bounding box
  if (t > 7.40) {
    const bw = lerp(372, 326, kaiP);
    ctx.strokeStyle = '#10B981'; ctx.lineWidth = 2;
    ctx.strokeRect(px + pw * 0.5 - bw / 2, py + ph * 0.78 - 52, bw, 102);
    // Corner handles
    [[0, 0], [bw, 0], [0, 102], [bw, 102]].forEach(([dx, dy]) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + pw * 0.5 - bw / 2 + dx - 4, py + ph * 0.78 - 52 + dy - 4, 8, 8);
      ctx.strokeRect(px + pw * 0.5 - bw / 2 + dx - 4, py + ph * 0.78 - 52 + dy - 4, 8, 8);
    });
  }
  ctx.restore();

  // Nadia's spring comment pin ("Ship it ✓") at t=8.40s
  const pinP = uiSpring(seg(t, 8.40, 8.85));
  if (pinP > 0.01) {
    const nx = px + pw - 208, ny = py + 86;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.scale(pinP, pinP);
    roundRect(0, 0, 168, 46, 23);
    ctx.fillStyle = '#8B5CF6'; ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '600 16px "Inter", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Nadia: Ship it ✓', 84, 24);
    ctx.restore();
  }

  // === 4 NAMED MULTIPLAYER CURSORS ===
  // 1. Maya: clicks sidebar layer (6.45) -> drags orb to center (6.55..7.20)
  const m1 = uiDecel(seg(t, 6.00, 6.45));
  const mx = t < 6.50 ? lerp(ax + 420, ax + 180, m1) : (t < 6.55 ? lerp(ax + 180, orbX + 20, (t - 6.50) / 0.05) : orbX + 18);
  const my = t < 6.50 ? lerp(ay + 420, ay + 212, m1) : (t < 6.55 ? lerp(ay + 212, orbY + 12, (t - 6.50) / 0.05) : orbY + 12);
  drawCursor(mx, my, 1.15, 'Maya', '#E85D4A', t >= 6.42 && t <= 7.22);

  // 2. Leo: glides to right inspector emerald swatch (clicks at 7.65)
  const l1 = uiDecel(seg(t, 6.30, 7.62));
  const lx = lerp(px + pw - 140, ipX + 99, l1);
  const ly = lerp(py + ph - 120, ay + 151, l1);
  drawCursor(lx, ly, 1.15, 'Leo', '#3B82F6', Math.abs(t - 7.65) < 0.08);

  // 3. Kai: glides to headline right handle & tightens width
  const k1 = uiDecel(seg(t, 6.50, 7.42));
  const kx = t < 7.45 ? lerp(px + 120, px + pw * 0.5 + 186, k1) : px + pw * 0.5 + lerp(186, 163, kaiP);
  const ky = lerp(py + ph - 60, py + ph * 0.78, k1);
  drawCursor(kx, ky, 1.15, 'Kai', '#10B981', t > 7.45 && t < 8.15);

  // 4. Nadia: sweeps in top-right of poster to drop "Ship it ✓" at 8.40s
  const n1 = uiDecel(seg(t, 7.35, 8.38));
  const nadX = lerp(ax + aw - 120, px + pw - 196, n1);
  const nadY = lerp(ay + 620, py + 114, n1);
  drawCursor(nadX, nadY, 1.15, 'Nadia', '#8B5CF6', Math.abs(t - 8.40) < 0.08);

  ctx.restore(); // clip
  ctx.restore(); // camZoom
}

// =========================================================================
// ACT 2B (9.00 - 12.00 s): Split Obsidian IDE Token Diff + Instant Live Preview
// =========================================================================
function drawAct2CodeDiff(t) {
  const lt = t - 9.00;
  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald radial glow behind right preview card after diff applies (t >= 10.25s)
  const diffP = uiDecel(seg(t, 10.25, 10.75));
  const glow = ctx.createRadialGradient(1420, 540, 40, 1420, 540, 540);
  glow.addColorStop(0, `rgba(43, 214, 146, ${0.06 + 0.16 * diffP})`);
  glow.addColorStop(1, 'rgba(10, 13, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Left Pane: Crisp Code Editor
  const ex = 88, ey = 110, ew = 920, eh = 860;
  roundRect(ex, ey, ew, eh, 18);
  ctx.fillStyle = '#11161F';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Editor Tab Bar
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  roundRect(ex, ey, ew, 56, 18);
  ctx.fill();
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('tokens.shader.ts', ex + 30, ey + 28);

  // Diff count badge pops in at 10.25s
  if (diffP > 0.02) {
    ctx.save();
    ctx.globalAlpha = diffP;
    roundRect(ex + ew - 168, ey + 14, 140, 28, 8);
    ctx.fillStyle = 'rgba(16,185,129,0.16)'; ctx.fill();
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = '#34D399';
    ctx.textAlign = 'center';
    ctx.fillText('+42   -11', ex + ew - 98, ey + 29);
    ctx.restore();
  }

  // Typed code lines (0..1.15s typing -> 10.25s instant diff block!)
  const lines = [
    { no: '01', txt: 'export const kromaSurface = defineShader({', col: '#94A3B8', kind: 'norm' },
    { no: '02', txt: '  model: "thin-film-interference",',         col: '#E2E8F0', kind: 'norm' },
    { no: '03', txt: '  ior: 1.46,  // fused silica coating',     col: '#93C5FD', kind: 'norm' },
    { no: '04', txt: '  roughness: 0.42,',                        col: '#FCA5A5', kind: 'del'  },
    { no: '05', txt: '  filmThicknessNm: 540,',                   col: '#6EE7B7', kind: 'add'  },
    { no: '06', txt: '  dispersion: 0.18,',                       col: '#6EE7B7', kind: 'add'  },
    { no: '07', txt: '  targetFps: 60,',                          col: '#6EE7B7', kind: 'add'  },
    { no: '08', txt: '});',                                       col: '#94A3B8', kind: 'norm' },
  ];

  const typedChars = Math.floor(clamp(lt / 1.12, 0, 1) * 44);
  lines.forEach((L, i) => {
    const ly = ey + 108 + i * 74;
    if (L.kind === 'add' && diffP <= 0.02) return;
    if (L.kind === 'del' && diffP > 0.02) {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 * diffP})`;
      ctx.fillRect(ex + 2, ly - 28, ew - 4, 58);
    }
    if (L.kind === 'add') {
      ctx.save();
      ctx.globalAlpha = diffP;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fillRect(ex + 2, ly - 28, ew - 4, 58);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(ex + 2, ly - 28, 5, 58);
    }

    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148,163,184,0.42)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const prefix = (L.kind === 'del' && diffP > 0.02) ? '-' : (L.kind === 'add' ? '+' : ' ');
    ctx.fillText(`${L.no} ${prefix}`, ex + 26, ly);

    ctx.fillStyle = L.col;
    let displayTxt = L.txt;
    if (i === 2 && lt < 1.15) displayTxt = L.txt.slice(0, typedChars);
    ctx.fillText(displayTxt, ex + 102, ly);

    // Blinking cursor while typing line 3
    if (i === 2 && lt < 1.18) {
      const cw = ctx.measureText(displayTxt).width;
      ctx.fillStyle = '#34D399';
      ctx.fillRect(ex + 104 + cw, ly - 15, 11, 30);
    }
    if (L.kind === 'add') ctx.restore();
  });

  // Right Pane: Live Preview Card reacting instantaneously at 10.25s!
  const rx = 1072, ry = 148, rw = 760, rh = 784;
  roundRect(rx, ry, rw, rh, 22);
  ctx.fillStyle = '#141923';
  ctx.fill();
  ctx.strokeStyle = diffP > 0.1 ? 'rgba(43,214,146,0.42)' : 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LIVE SHADER PREVIEW', rx + 36, ry + 42);

  // Material Preview Surface
  const mx = rx + 36, my = ry + 78, mw = rw - 72, mh = 480;
  ctx.save();
  roundRect(mx, my, mw, mh, 16);
  ctx.clip();
  // Before diff: flat matte slate
  ctx.fillStyle = '#242B37';
  ctx.fillRect(mx, my, mw, mh);
  // After diff: vibrant physical thin-film optical render sweeps in!
  if (diffP > 0.01) {
    ctx.globalAlpha = diffP;
    drawBlendedFilm(mx, my, mw, mh, lerp(0.35, 0.56, seg(t, 10.25, 12.00)));
  }
  ctx.restore();

  // Caption & Telemetry Pill inside preview card
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 40px "Inter Tight", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(diffP > 0.4 ? 'Thin-Film Optical Glass' : 'Matte Base Material', rx + 36, ry + 622);
  ctx.fillStyle = 'rgba(255,255,255,0.56)';
  ctx.font = '400 20px "Inter", sans-serif';
  ctx.fillText(diffP > 0.4 ? '540 nm dispersion · real-time GPU shader' : 'Waiting for shader token commit…', rx + 36, ry + 664);

  const badgeP = uiSpring(seg(t, 10.55, 11.15));
  if (badgeP > 0.01) {
    ctx.save();
    ctx.translate(rx + 36, ry + 706);
    ctx.scale(badgeP, badgeP);
    roundRect(0, 0, 290, 44, 22);
    ctx.fillStyle = 'rgba(16,185,129,0.20)'; ctx.fill();
    ctx.strokeStyle = '#34D399'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#6EE7B7';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('● 60.0 fps · 0.4 ms', 145, 23);
    ctx.restore();
  }
}

// =========================================================================
// ACT 3A (12.00 - 12.50 s): Laser Scanline Sharpness Reveal
// =========================================================================
function drawAct3Scanline(t) {
  const p = uiStd(seg(t, 12.00, 12.48));
  const scanX = lerp(0, W, p);
  ctx.fillStyle = '#090C10';
  ctx.fillRect(0, 0, W, H);

  // Right of scanline: frosted blurred poster
  ctx.drawImage(blurPoster, 0, 0, W, H);
  // Left of scanline: razor-sharp physical optical film + crisp optical HUD overlay
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, scanX, H); ctx.clip();
  ctx.drawImage(filmCanvases[2], 0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(120, 96, W - 240, H - 192);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('OPTICAL PASS · 540 NM · 60 FPS', 156, 152);
  ctx.font = '400 italic 82px "Instrument Serif", Georgia, serif';
  ctx.fillText('Physical Refraction.', 156, H - 142);
  ctx.restore();

  // Crisp luminous laser scanline bar
  const g = ctx.createLinearGradient(scanX - 90, 0, scanX + 20, 0);
  g.addColorStop(0, 'rgba(43,214,146,0)');
  g.addColorStop(0.82, 'rgba(43,214,146,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(scanX - 90, 0, 96, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(scanX - 2, 0, 4, H);
}

// =========================================================================
// ACT 3B (12.50 - 17.50 s): SILKY 5.0s SLOW HOLD — 2x Floating Macro Stardust Slider
// =========================================================================
function drawAct3MacroSlider(t) {
  const enterP = uiDecel(seg(t, 12.50, 13.05));
  // Smooth continuous drag across 5 stops from 13.40 to 15.35s
  const dragP = uiStd(seg(t, 13.40, 15.35));
  const stopIdx = Math.min(4, Math.round(dragP * 4));

  // Background: softly blurred workspace chrome (rule 03: secondary retreats, optical poster stays RAZOR SHARP!)
  ctx.fillStyle = '#F2F4F8';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, W, 88);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(48, 128, 340, 880);
  ctx.fillStyle = '#CBD5E1';
  for (let i = 0; i < 6; i++) {
    roundRect(80, 170 + i * 74, 240, 34, 8); ctx.fill();
  }
  ctx.restore();

  // Subtle backdrop wash so macro card + poster pop cleanly
  ctx.fillStyle = 'rgba(12, 16, 24, 0.24)';
  ctx.fillRect(0, 0, W, H);

  // RIGHT HERO: Razor-sharp physical thin-film poster responding in real time to slider!
  const px = 1030, py = 174, pw = 790, ph = 620;
  ctx.save();
  ctx.shadowColor = 'rgba(10,14,22,0.34)';
  ctx.shadowBlur = 46; ctx.shadowOffsetY = 20;
  roundRect(px, py, pw, ph, 24);
  ctx.fillStyle = '#0D1117'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  roundRect(px, py, pw, ph, 24);
  ctx.clip();
  drawBlendedFilm(px, py, pw, ph, dragP);

  // Crisp caption overlaid inside poster bottom
  const vg = ctx.createLinearGradient(0, py + ph - 160, 0, py + ph);
  vg.addColorStop(0, 'rgba(10,13,18,0)');
  vg.addColorStop(1, 'rgba(10,13,18,0.78)');
  ctx.fillStyle = vg;
  ctx.fillRect(px, py + ph - 160, pw, 160);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`λ = ${Math.round(lerp(380, 690, dragP))} nm`, px + 36, py + ph - 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '400 italic 26px "Instrument Serif", Georgia, serif';
  ctx.fillText('Thin-Film Interference · Live', px + pw - 36, py + ph - 46);
  ctx.restore();

  // LEFT HERO: 1.9x Floating Macro Popout Stardust Slider Card (generous margin, zero clipping!)
  const cx = 112, cy = 190, cw = 840, ch = 486;
  ctx.save();
  const cardScale = lerp(0.92, 1.0, enterP);
  ctx.translate(cx + cw / 2, cy + ch / 2);
  ctx.scale(cardScale, cardScale);
  ctx.translate(-(cx + cw / 2), -(cy + ch / 2));

  ctx.shadowColor = 'rgba(10,14,22,0.36)';
  ctx.shadowBlur = 54; ctx.shadowOffsetY = 26;
  roundRect(cx, cy, cw, ch, 28);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(15,23,42,0.08)'; ctx.lineWidth = 2; ctx.stroke();

  // Card Header
  ctx.fillStyle = COL.uiMuted;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('OPTICAL PRECISION · LAYER 02', cx + 44, cy + 56);
  ctx.fillStyle = COL.ink;
  ctx.font = '800 44px "Inter Tight", sans-serif';
  ctx.fillText('Spectral Film Thickness', cx + 44, cy + 108);

  // Stardust Shader Slider Track
  const tx = cx + 44, ty = cy + 206, tw = cw - 88, th = 92;
  ctx.save();
  roundRect(tx, ty, tw, th, 20);
  ctx.fillStyle = '#0B1018'; ctx.fill();
  ctx.clip();

  // Active thin-film ribbon filling left of thumb
  const thumbX = tx + 34 + dragP * (tw - 68);
  const [rr, gg, bb] = thinFilmRGB(lerp(380, 690, dragP));
  const rg = ctx.createLinearGradient(tx, ty, thumbX, ty);
  rg.addColorStop(0, 'rgba(30, 107, 80, 0.55)');
  rg.addColorStop(1, `rgba(${Math.round(90 + rr * 165)}, ${Math.round(110 + gg * 145)}, ${Math.round(130 + bb * 125)}, 0.88)`);
  ctx.fillStyle = rg;
  ctx.fillRect(tx, ty, thumbX - tx, th);

  // Shimmering deterministic stardust particles inside track
  STARS.forEach((s) => {
    const sx = tx + ((s.x + t * 0.03 * s.sp) % 1) * tw;
    const sy = ty + s.y * th;
    const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4.2 * s.sp + s.ph));
    ctx.fillStyle = s.hue;
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.restore();

  // 5 Calibrated Stop Ticks below track
  STOPS_NM.forEach((nm, i) => {
    const sx = tx + 34 + (i / 4) * (tw - 68);
    ctx.fillStyle = i <= stopIdx ? COL.ink : '#CBD5E1';
    ctx.fillRect(sx - 1.5, ty + th + 12, 3, 10);
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${nm}`, sx, ty + th + 38);
  });

  // Glowing Floating Tooltip above thumb
  const tipW = 196, tipX = clamp(thumbX - tipW / 2, tx, tx + tw - tipW);
  roundRect(tipX, ty - 54, tipW, 38, 12);
  ctx.fillStyle = '#0F172A'; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(STOP_LABELS[stopIdx], tipX + tipW / 2, ty - 35);

  // Tactile Slider Thumb Handle
  ctx.shadowColor = 'rgba(0,0,0,0.30)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  roundRect(thumbX - 18, ty + 10, 36, th - 20, 14);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(thumbX - 4, ty + 32, 2.5, 28);
  ctx.fillRect(thumbX + 1.5, ty + 32, 2.5, 28);

  // Apply button bottom-right of card
  const btnPress = Math.abs(t - 15.55) < 0.08;
  const bx = cx + cw - 254, by = cy + ch - 84, bw = 210, bh = 54;
  roundRect(bx, by, bw, bh, 14);
  ctx.fillStyle = t >= 15.55 ? COL.emerald : COL.ink;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 18px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t >= 15.55 ? '✓ Applied to Kit' : '⚡ Apply to Kit', bx + bw / 2, by + bh / 2 + 1);
  ctx.restore();

  // 3 Staggered Emerald Checkmark Chips cleanly beneath the macro card (0.15s stagger from 15.70s!)
  const CHIPS = ['P3 Gamut Calibrated', '60 fps Shader Ready', 'Tokens Synced to Team'];
  CHIPS.forEach((label, i) => {
    const cp = uiSpring(seg(t, 15.70 + i * 0.15, 16.20 + i * 0.15));
    if (cp <= 0.01) return;
    const chX = 112 + i * 284, chY = 716;
    ctx.save();
    ctx.translate(chX, chY + (1 - cp) * 26);
    ctx.globalAlpha = clamp(cp * 1.4, 0, 1);
    roundRect(0, 0, 266, 54, 27);
    ctx.fillStyle = '#0F172A'; ctx.fill();
    ctx.strokeStyle = '#34D399'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#34D399';
    ctx.font = '700 18px "Inter", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('✓', 22, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 17px "Inter", sans-serif';
    ctx.fillText(label, 48, 28);
    ctx.restore();
  });

  // Oversized Crisp Macro Cursor (enters -> drags thumb -> clicks Apply -> parks safely off text!)
  let curX, curY, pressing = false;
  if (t < 13.38) {
    const p = uiDecel(seg(t, 12.70, 13.35));
    curX = lerp(420, thumbX + 6, p);
    curY = lerp(640, ty + 48, p);
  } else if (t < 15.38) {
    curX = thumbX + 6;
    curY = ty + 48;
    pressing = true;
  } else if (t < 15.65) {
    const p = uiDecel(seg(t, 15.38, 15.55));
    curX = lerp(thumbX + 6, bx + 110, p);
    curY = lerp(ty + 48, by + 28, p);
    pressing = btnPress;
  } else {
    const p = uiDecel(seg(t, 15.65, 16.15));
    curX = lerp(bx + 110, 968, p);
    curY = lerp(by + 28, 650, p);
  }
  drawCursor(curX, curY, 1.55, '', '#0F172A', pressing);
}

// =========================================================================
// ACT 3C (17.50 - 20.00 s): 3D Extruded Slanted Timeline with Charcoal Hero Card
// =========================================================================
function drawAct3Timeline(t) {
  const lt = t - 17.50;
  ctx.fillStyle = '#ECE8DF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grainPat;
  ctx.fillRect(0, 0, W, H);

  // Top Header
  ctx.fillStyle = COL.mute;
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('RELEASE VELOCITY · 2023 — 2026', 110, 88);
  ctx.fillStyle = COL.ink;
  ctx.font = '400 italic 64px "Instrument Serif", Georgia, serif';
  ctx.fillText('Four generations, one continuous engine.', 110, 162);

  // Slanted 2.5 deg axis + 5 extruded 3D cards sliding right-to-left!
  const CARDS = [
    { ver: 'v1.0', yr: '2023', title: 'Vector Core',       sub: 'Canvas 2D primitives',      hero: false },
    { ver: 'v2.0', yr: '2024', title: 'Live Multiplayer',  sub: 'CRDT sub-ms cursor sync',   hero: false },
    { ver: 'v3.0', yr: '2025', title: 'Token Compiler',    sub: 'Instant AST shader diffs',  hero: false },
    { ver: 'v4.0', yr: '2026', title: 'Optical Engine',    sub: '60 fps physical thin-film', hero: true  },
    { ver: 'v4.2', yr: 'NEXT', title: 'Spatial Studio',    sub: 'Native GPU motion graph',   hero: false },
  ];

  // Camera scroll locks smoothly onto v4.0 (index 3) at t = 18.55s!
  const scrollP = uiDecel(seg(t, 17.50, 18.85));
  const focusIdx = lerp(1.15, 3.0, scrollP);

  ctx.save();
  ctx.translate(W / 2, 600);
  ctx.rotate(-2.4 * Math.PI / 180);

  // Fine hairline rail with tick marks
  ctx.fillStyle = 'rgba(18,19,22,0.18)';
  ctx.fillRect(-1200, 196, 2400, 2);

  const spacing = 460;
  CARDS.forEach((c, i) => {
    const dist = i - focusIdx;
    const cx = dist * spacing;
    if (Math.abs(cx) > 1350) return;

    const near = clamp(1 - Math.abs(dist) / 1.1, 0, 1);
    const lift = near * 36;
    // Steep invert curve on v4.0 hero card (avoid muddy gray midpoint!)
    const invert = c.hero ? clamp((near - 0.55) / 0.22, 0, 1) : 0;
    const cw = 370, ch = 310;
    const x = cx - cw / 2;
    const y = -ch / 2 - lift;

    ctx.save();
    // Subtle depth softening for far outer cards (matches verified 04 DOF conclusion)
    const blurPx = clamp((Math.abs(dist) - 0.55) * 4.5, 0, 6);
    if (blurPx > 0.35) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;

    // Soft cast shadow onto paper
    ctx.shadowColor = `rgba(18,19,22,${0.12 + 0.16 * near})`;
    ctx.shadowBlur = 22 + 20 * near;
    ctx.shadowOffsetY = 18 + 14 * near;

    // REAL 7px 3D Extruded Side & Bottom Bevel Thickness!
    const extrudeX = 7, extrudeY = 8;
    roundRect(x + extrudeX, y + extrudeY, cw, ch, 18);
    ctx.fillStyle = invert > 0.5 ? '#07090C' : '#C9C2B3';
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    // Card Front Face
    roundRect(x, y, cw, ch, 18);
    ctx.fillStyle = invert > 0.5 ? '#161A20' : '#FAF8F3';
    ctx.fill();
    ctx.strokeStyle = invert > 0.5 ? 'rgba(43,214,146,0.45)' : 'rgba(18,19,22,0.12)';
    ctx.lineWidth = invert > 0.5 ? 2 : 1.5;
    ctx.stroke();

    // Card Contents
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillStyle = invert > 0.5 ? COL.emeraldBright : COL.mute;
    ctx.fillText(`${c.ver} · ${c.yr}`, x + 32, y + 48);

    if (invert > 0.5) {
      ctx.beginPath(); ctx.arc(x + cw - 36, y + 48, 7, 0, Math.PI * 2);
      ctx.fillStyle = COL.emeraldBright; ctx.fill();
    }

    ctx.fillStyle = invert > 0.5 ? '#FFFFFF' : COL.ink;
    ctx.font = invert > 0.5 ? '800 42px "Inter Tight", sans-serif' : '700 36px "Inter Tight", sans-serif';
    ctx.fillText(c.title, x + 32, y + 146);

    ctx.fillStyle = invert > 0.5 ? 'rgba(255,255,255,0.72)' : COL.mute;
    ctx.font = '400 20px "Inter", sans-serif';
    ctx.fillText(c.sub, x + 32, y + 198);

    // Mini optical accent bar inside hero card
    if (invert > 0.5) {
      roundRect(x + 32, y + 242, cw - 64, 34, 10);
      ctx.fillStyle = 'rgba(43,214,146,0.16)'; ctx.fill();
      ctx.fillStyle = '#6EE7B7';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText('● ACTIVE RELEASE · 60 FPS', x + 48, y + 259);
    }

    // Rail stem & dot below card
    ctx.fillStyle = invert > 0.5 ? COL.emerald : 'rgba(18,19,22,0.28)';
    ctx.fillRect(cx - 1, y + ch + 12, 2, 196 - (y + ch + 12));
    ctx.beginPath(); ctx.arc(cx, 196, invert > 0.5 ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  });

  ctx.restore();
}

// =========================================================================
// ACT 4 (20.00 - 28.00 s): 4x0.50s Kinetic Proof Sprint -> Lock -> 25.0s Sudden Drum-Drop End Card
// =========================================================================
function drawAct4(t) {
  if (t < 22.00) {
    // 20.00-22.00s: 4 x 0.50s high-contrast full-bleed kinetic proof cuts!
    const CARDS = [
      { bg: '#0B0D11', fg: '#FFFFFF', acc: '#2BD692', big: '0.4 ms',    sub: 'FRAME RENDER TIME' },
      { bg: '#EFE9DD', fg: '#121316', acc: '#1E6B50', big: '60 FPS',    sub: 'NATIVE MOTION ENGINE' },
      { bg: '#1D4ED8', fg: '#FFFFFF', acc: '#93C5FD', big: '4 CURSORS', sub: 'ZERO-CONFLICT CRDT' },
      { bg: '#1E6B50', fg: '#F5F2EA', acc: '#FFFFFF', big: 'SHIP',      sub: 'TONIGHT.' },
    ];
    const idx = Math.min(3, Math.floor((t - 20.00) / 0.50));
    const loc = ((t - 20.00) - idx * 0.50) / 0.50;
    const c = CARDS[idx];
    const punch = lerp(1.09, 1.0, uiDecel(clamp(loc / 0.35, 0, 1)));

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(punch, punch);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.fg;
    ctx.font = '800 228px "Inter Tight", sans-serif';
    ctx.fillText(c.big, 0, -28);
    ctx.fillStyle = c.acc;
    ctx.font = '600 30px "JetBrains Mono", monospace';
    ctx.fillText(c.sub, 0, 126);
    ctx.restore();
  } else if (t < 25.00) {
    // 22.00-25.00s: Converging Lock + 24.50-25.00s tight convergence into center emerald dot!
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(0, 0, W, H);
    const lockP = uiDecel(seg(t, 22.00, 22.75));
    const collapseP = uiStd(seg(t, 24.50, 24.98));

    // Luminous thin-film horizon arc rising gently behind text
    ctx.save();
    ctx.globalAlpha = (1 - collapseP) * 0.85;
    const hg = ctx.createRadialGradient(W / 2, H + 280, 320, W / 2, H + 280, 960);
    hg.addColorStop(0, 'rgba(43, 214, 146, 0.38)');
    hg.addColorStop(0.45, 'rgba(59, 130, 246, 0.16)');
    hg.addColorStop(1, 'rgba(9, 11, 14, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (collapseP < 0.92) {
      ctx.save();
      ctx.globalAlpha = clamp(1 - collapseP * 1.4, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '400 italic 112px "Instrument Serif", Georgia, serif';
      ctx.fillText('Design at the', W / 2, 344 + (1 - lockP) * 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 128px "Inter Tight", sans-serif';
      ctx.fillText('speed of thought.', W / 2, 474 + (1 - lockP) * 36);

      // Sleek mini preview horizon window gliding cleanly below (aspect-preserving thin-film orb + mini toolbar)
      const mw = 680, mh = 248, mx = W / 2 - mw / 2, my = 594 + (1 - lockP) * 58;
      roundRect(mx, my, mw, mh, 18);
      ctx.fillStyle = '#121720'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
      // Mini window header
      ['#FF5F56', '#FFBD2E', '#27C93F'].forEach((dc, i) => {
        ctx.beginPath(); ctx.arc(mx + 26 + i * 18, my + 24, 5, 0, Math.PI * 2);
        ctx.fillStyle = dc; ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.50)';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('kroma.design · 60.0 fps', mx + mw - 22, my + 24);
      ctx.save();
      roundRect(mx + 14, my + 44, mw - 28, mh - 58, 12);
      ctx.clip();
      // Draw film aspect-preserved (760x460 centered inside 652x190 viewport)
      drawBlendedFilm(mx + 14, my + 44 - 92, mw - 28, 394, lerp(0.25, 0.65, seg(t, 22.00, 24.50)));
      ctx.restore();
      ctx.restore();
    }

    // 24.50-25.00s: Precision radial aperture lines snapping into single emerald point!
    if (collapseP > 0.01) {
      const r = lerp(460, 12, collapseP);
      ctx.save();
      ctx.strokeStyle = '#2BD692';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#2BD692';
      ctx.beginPath(); ctx.arc(W / 2, H / 2, lerp(4, 14, collapseP), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else {
    // 25.00-28.00s: SUDDEN -15 dB DRUM-DROP OBSIDIAN END CARD!
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(0, 0, W, H);
    const p = uiDecel(seg(t, 25.00, 25.65));
    const breathe = 1 + 0.012 * seg(t, 25.00, 28.00);

    // Subtle deep emerald ambient halo
    const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 520);
    g.addColorStop(0, 'rgba(43, 214, 146, 0.10)');
    g.addColorStop(1, 'rgba(9, 11, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(breathe, breathe);

    // Center emerald dot splits outward into sleek framing hairlines
    const barW = lerp(14, 340, p);
    ctx.fillStyle = '#2BD692';
    ctx.fillRect(-barW / 2, -108, barW, 3);
    ctx.fillRect(-barW / 2, 105, barW, 3);

    ctx.globalAlpha = clamp(p * 1.3, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 108px "Inter Tight", sans-serif';
    ctx.fillText('KROMA STUDIO', 0, -14);

    ctx.fillStyle = 'rgba(245,242,234,0.72)';
    ctx.font = '400 italic 36px "Instrument Serif", Georgia, serif';
    ctx.fillText('Optical speed for modern teams.', 0, 56);

    ctx.fillStyle = '#2BD692';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('kroma.design', 0, 158);
    ctx.restore();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (t < 6.00)       drawAct1(t);
  else if (t < 9.00)  drawAct2Multiplayer(t);
  else if (t < 12.00) drawAct2CodeDiff(t);
  else if (t < 12.50) drawAct3Scanline(t);
  else if (t < 17.50) drawAct3MacroSlider(t);
  else if (t < 20.00) drawAct3Timeline(t);
  else                drawAct4(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
