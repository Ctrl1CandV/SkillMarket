// 15-opener-scale-lock — 9.0s @ 60fps, 120 BPM opener:
// 0.0-1.0s Extreme scale contrast (88% height "01" on mint -> 4% green dot in obsidian void)
// 1.0-2.5s Dot splits into 2 -> 1 -> 4 -> 12 multi-cell stage with credits occupying grid cells
// 2.5-4.5s Syllable scatter-reassemble + 0.25s high-contrast paper/crimson flash cuts
// 4.5-6.8s Vertical bar shape-relay -> macro letter strokes converging asynchronously onto center grid
// 6.8-9.0s Full title GRIDLINE locks + opening dots merge back to fire top/bottom emerald locking bars!
import { register, ease, bezier, seg, lerp, clamp, spring, loadFonts, FONT_STACK } from '../../../../../video-craft/kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 9.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);
await Promise.all(['600 32px "Noto Sans SC"'].map(f => document.fonts.load(f, '坐标线数字与空间设计')));

const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  mint: '#16C46A',
  obsidian: '#080A0D',
  paper: '#EFE9DD',
  crimson: '#E11D48',
  ink: '#0B0D10',
  white: '#F8FAFC',
};

function drawSubtleGrid(alpha = 0.08, step = 120) {
  ctx.save();
  ctx.strokeStyle = `rgba(248, 250, 252, ${alpha})`;
  ctx.lineWidth = 1;
  for (let x = step; x < W; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = step; y < H; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();
}

// ACT 1: 0.00 - 1.00s (Extreme scale contrast: edge-pressing giant "01" -> tiny 4% mint dot!)
function drawAct1(t) {
  if (t < 0.50) {
    // 0.00-0.50s: Pure mint #16C46A + giant edge-pressing black "01" (88% frame height!)
    ctx.fillStyle = COL.mint;
    ctx.fillRect(0, 0, W, H);
    const sc = lerp(1.04, 1.0, seg(t, 0, 0.22, uiDecel));
    ctx.save();
    ctx.translate(W / 2, H / 2 + 24); ctx.scale(sc, sc);
    ctx.fillStyle = COL.ink;
    ctx.font = '800 940px "Inter Tight"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('0 1', 0, 0);
    ctx.restore();
  } else {
    // 0.50-1.00s: Instant snap to obsidian void + 4% height mint dot pulsing cleanly!
    const lt = t - 0.50;
    ctx.fillStyle = COL.obsidian;
    ctx.fillRect(0, 0, W, H);
    drawSubtleGrid(0.05);
    const r = lerp(42, 24, seg(lt, 0, 0.25, uiDecel));
    ctx.fillStyle = COL.mint;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.fill();
  }
}

// ACT 2: 1.00 - 2.50s (Dot splits into 2 -> Playgrounds 1->4->12 multi-cell stage + credits inside cells!)
function drawAct2(t) {
  const lt = t - 1.0; // 0.0 -> 1.5s
  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);

  if (lt < 0.50) {
    // 1.00-1.50s: Single dot splits horizontally into 2 white dots connected by razor line (Counterpart motif!)
    drawSubtleGrid(0.07);
    const sp = seg(lt, 0.0, 0.36, uiDecel);
    const dx = lerp(0, 340, sp);
    ctx.strokeStyle = COL.mint; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(W / 2 - dx, H / 2); ctx.lineTo(W / 2 + dx, H / 2); ctx.stroke();
    ctx.fillStyle = COL.white;
    ctx.beginPath(); ctx.arc(W / 2 - dx, H / 2, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + dx, H / 2, 18, 0, Math.PI * 2); ctx.fill();
  } else {
    // 1.50-2.00s: 2x2 grid (4 cells); 2.00-2.50s: 4x3 grid (12 cells), credits OCCUPY cells!
    const is12 = lt >= 1.00;
    const cols = is12 ? 4 : 2, rows = is12 ? 3 : 2;
    const stepT = is12 ? (lt - 1.00) : (lt - 0.50);
    const cw = W / cols, ch = H / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const x = c * cw, y = r * ch;
        const isCredit = (!is12 && (idx === 1 || idx === 2)) || (is12 && (idx === 5 || idx === 6));
        const isAccent = (!is12 && idx === 0) || (is12 && (idx === 2 || idx === 9));

        ctx.fillStyle = isAccent ? COL.mint : isCredit ? COL.paper : '#0F131A';
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);

        if (isCredit) {
          ctx.fillStyle = COL.ink;
          ctx.font = is12 ? '800 54px "Inter Tight"' : '800 88px "Inter Tight"';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const lbl = (!is12 ? (idx === 1 ? 'FORM' : 'SPACE') : (idx === 5 ? 'DESIGN' : 'SYSTEMS'));
          ctx.fillText(lbl, x + cw / 2, y + ch / 2);
        } else {
          // Animated synchronized geometric chevron / arc inside each tile (Playgrounds multi-stage!)
          const phase = stepT * Math.PI * 2.4 + idx * 0.45;
          const cx = x + cw / 2, cy = y + ch / 2;
          const rad = Math.min(cw, ch) * 0.26;
          ctx.strokeStyle = isAccent ? COL.ink : COL.mint;
          ctx.lineWidth = is12 ? 5 : 8;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, phase, phase + Math.PI * 1.25);
          ctx.stroke();
          ctx.fillStyle = isAccent ? COL.ink : COL.white;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(phase) * rad, cy + Math.sin(phase) * rad, is12 ? 6 : 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

// ACT 3: 2.50 - 4.50s (Gemini Canvas syllable scatter-reassemble + 0.25s high-contrast flash cuts!)
function drawAct3(t) {
  const lt = t - 2.5; // 0.0 -> 2.0s

  // High-contrast 0.25s flash beats at 1.00-1.25s (warm paper) and 1.25-1.50s (crimson wash!)
  if (lt >= 1.00 && lt < 1.25) {
    ctx.fillStyle = COL.paper; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COL.ink; ctx.font = '800 180px "Inter Tight"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MEASURE', W / 2, H / 2);
    return;
  }
  if (lt >= 1.25 && lt < 1.50) {
    ctx.fillStyle = COL.crimson; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COL.white; ctx.font = '800 180px "Inter Tight"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('RHYTHM', W / 2, H / 2);
    return;
  }

  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);
  drawSubtleGrid(0.06);

  if (lt < 1.00) {
    // Syllable scatter -> snap assemble with EXACT measured kerning: "AR / CHI / TEC / TURE"
    const p = seg(lt, 0.05, 0.46, uiDecel);
    ctx.font = '800 132px "Inter Tight"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const parts = [
      { s: 'AR',   sx: -340, sy: -210, col: COL.white },
      { s: 'CHI',  sx:  180, sy: -240, col: COL.mint },
      { s: 'TEC',  sx: -220, sy:  220, col: COL.white },
      { s: 'TURE', sx:  360, sy:  190, col: COL.white },
    ];
    const widths = parts.map(q => ctx.measureText(q.s).width);
    const total = widths.reduce((a, b) => a + b, 0);
    let curX = W / 2 - total / 2;
    parts.forEach((q, idx) => {
      const tx = curX;
      curX += widths[idx];
      ctx.fillStyle = q.col;
      ctx.fillText(q.s, tx + lerp(q.sx, 0, p), H / 2 + lerp(q.sy, 0, p));
    });
  } else {
    // 1.50-2.00s: "IN MOTION" snaps in with 1 letter playful spring tilt ("O" tilts then snaps!)
    const lt2 = lt - 1.50;
    const p = seg(lt2, 0.0, 0.22, uiDecel);
    const word = 'IN MOTION';
    ctx.font = '800 148px "Inter Tight"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const startX = W / 2 - 420;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const cx = startX + i * 105;
      ctx.save();
      ctx.translate(cx, H / 2);
      if (i === 4) { // local surprise on 'O' (Palm Royale move!)
        const rot = (1 - spring(lt2, { stiffness: 320, damping: 14 })) * 0.42;
        ctx.rotate(rot);
        ctx.fillStyle = COL.mint;
      } else {
        ctx.fillStyle = COL.white;
      }
      ctx.globalAlpha = p;
      ctx.fillText(ch, 0, (1 - p) * 24);
      ctx.restore();
    }
  }
}

// ACT 4: 4.50 - 9.00s (Vertical bar shape-relay -> macro letters converge asynchronously -> GRIDLINE lock + merging dots!)
function drawAct4(t) {
  const lt = t - 4.5; // 0.0 -> 4.5s (title locks at lt=2.30s -> t=6.80s!)
  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);
  drawSubtleGrid(0.08);

  // Shape relay (4.50-5.10s): glowing emerald vertical bar sweeps across center to trigger letter convergence!
  const barIn = seg(lt, 0.0, 0.25, uiDecel);
  const barOut = 1 - seg(lt, 0.35, 0.30, ease.in);
  if (barIn * barOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = barIn * barOut;
    const bx = lerp(W * 0.15, W * 0.85, seg(lt, 0.0, 0.65, ease.inOut));
    ctx.fillStyle = COL.mint;
    ctx.shadowColor = COL.mint; ctx.shadowBlur = 32;
    ctx.fillRect(bx - 10, H * 0.16, 20, H * 0.68);
    ctx.restore();
  }

  // Asynchronous letter convergence (Stranger Things move!):
  // Each letter of "GRIDLINE" travels from its own macro off-center origin, ALL locking cleanly at lt = 2.30s (t=6.80s)!
  const LETTERS = [
    { ch: 'G', ox: -780, oy: -380, osc: 3.4, delay: 0.20, dur: 2.10 },
    { ch: 'R', ox: -420, oy:  420, osc: 2.9, delay: 0.35, dur: 1.95 },
    { ch: 'I', ox: -180, oy: -460, osc: 3.1, delay: 0.15, dur: 2.15 },
    { ch: 'D', ox:  140, oy:  460, osc: 3.2, delay: 0.45, dur: 1.85 },
    { ch: 'L', ox:  380, oy: -410, osc: 2.8, delay: 0.30, dur: 2.00 },
    { ch: 'I', ox:  640, oy:  390, osc: 3.0, delay: 0.50, dur: 1.80 },
    { ch: 'N', ox:  820, oy: -340, osc: 3.3, delay: 0.25, dur: 2.05 },
    { ch: 'E', ox:  960, oy:  360, osc: 3.5, delay: 0.40, dur: 1.90 },
  ];
  const spacing = 124;
  const totalW = (LETTERS.length - 1) * spacing;
  const baseX = W / 2 - totalW / 2;

  LETTERS.forEach((L, i) => {
    const u = seg(lt, L.delay, L.dur, ease.out);
    const tx = baseX + i * spacing;
    const x = lerp(tx + L.ox, tx, u);
    const y = lerp(H / 2 + L.oy, H / 2 - 10, u);
    const sc = lerp(L.osc, 1.0, u);
    const a = clamp(u * 2.2);

    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.font = '800 132px "Inter Tight"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Letters start hollow crimson/mint strokes when giant, fill crisp white as they lock!
    if (u < 0.85) {
      ctx.strokeStyle = i % 2 === 0 ? COL.mint : COL.white;
      ctx.lineWidth = 2.5;
      ctx.strokeText(L.ch, 0, 0);
    }
    ctx.fillStyle = `rgba(248, 250, 252, ${clamp((u - 0.55) / 0.38).toFixed(3)})`;
    ctx.fillText(L.ch, 0, 0);
    ctx.restore();
  });

  // 6.80s (lt=2.30s): OPENING DOTS MERGE BACK + RAZOR EMERALD LOCKING BARS FIRE! (Counterpart + Stranger Things lock!)
  const lockP = seg(lt, 2.30, 0.32, uiDecel);
  if (lockP > 0.01) {
    const barW = 980 * lockP;
    ctx.save();
    ctx.fillStyle = COL.mint;
    ctx.shadowColor = 'rgba(22, 196, 106, 0.55)'; ctx.shadowBlur = 18;
    // Top & bottom locking bars
    ctx.fillRect(W / 2 - barW / 2, H / 2 - 96, barW, 4);
    ctx.fillRect(W / 2 - barW / 2, H / 2 + 78, barW, 4);
    ctx.shadowColor = 'transparent';

    // Two dots fly back from edges and merge into the single center mint dot above title (bookend!)
    const dotDist = lerp(490, 0, lockP);
    ctx.fillStyle = COL.mint;
    ctx.beginPath(); ctx.arc(W / 2 - dotDist, H / 2 - 134, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + dotDist, H / 2 - 134, 9, 0, Math.PI * 2); ctx.fill();

    // Clean bilingual subtitle locks below bottom bar
    const subA = seg(lt, 2.45, 0.35, uiDecel);
    ctx.globalAlpha = subA;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.font = `600 30px "Inter Tight", ${FONT_STACK.sans}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('坐标线  ·  数字与空间设计   VOL.01', W / 2, H / 2 + 132 + (1 - subA) * 10);
    ctx.restore();
  }
}

function seek(t) {
  if (t < 1.0) drawAct1(t);
  else if (t < 2.5) drawAct2(t);
  else if (t < 4.5) drawAct3(t);
  else drawAct4(t);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek });
seek(0);
