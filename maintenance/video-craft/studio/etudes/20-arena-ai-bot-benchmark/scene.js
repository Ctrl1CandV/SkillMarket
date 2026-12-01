// 20-arena-ai-bot-benchmark — 28.0s @ 60fps (120.0 BPM):
// "BotArena" — Live AI-Bot Code Competition & Elo Evaluation Platform (4-Bot Tactical Tank Ricochet Arena).
// Anchored in bright warm architectural drafting paper (#F3F0E8) with crisp obsidian only for high-contrast code/end beats:
//   Act 1 (0.0-5.5s):   Editorial hook (crossing out saturated MMLU 91.2%) -> 4-model roster flash
//   Act 2 (5.5-9.0s):   Obsidian Bot Code Sandbox (writing computeBankShot() + 0.9ms verify -> Deploy click)
//   Act 3 (9.0-19.0s):  10s Bright Architectural Tank Arena + Live Elo & Thought Feed + 2.05x Macro Slow-Mo 2-Wall Bank Shot KO!
//   Act 4 (19.0-28.0s): 10,000-Match Elo Benchmark Dashboard -> 4x0.50s kinetic sprint -> -15 dB drum-drop end card
import { register, bezier, lerp, clamp, rng, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 28.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const uiStd   = bezier(0.2, 0, 0, 1);
const uiSpring = (x) => {
  const t = clamp(x, 0, 1);
  if (t === 0 || t === 1) return t;
  return 1 - Math.exp(-7.2 * t) * Math.cos(10.0 * t);
};

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  paper: '#F3F0E8',
  paperCard: '#FFFFFF',
  paperSub: '#E7E2D5',
  ink: '#14161A',
  mute: '#6B6A65',
  rule: 'rgba(20, 22, 26, 0.12)',
  obsidian: '#0D1015',
  panelDark: '#131822',
  coral: '#E8543E',   // Alpha-7
  cobalt: '#2563EB',  // Kestrel-4
  emerald: '#0F8B62', // Vektor-X
  amber: '#D97706',   // Orion-Pro
  emeraldBright: '#2BD692',
};

const MODELS = [
  { id: 'Alpha-7',   tag: 'ALPHA-7',   col: COL.coral,   elo0: 1824, elo1: 1858, win: '64.2%', ms: '0.9 ms', bank: 0.91 },
  { id: 'Kestrel-4', tag: 'KESTREL-4', col: COL.cobalt,  elo0: 1836, elo1: 1822, win: '58.7%', ms: '1.2 ms', bank: 0.78 },
  { id: 'Vektor-X',  tag: 'VEKTOR-X',  col: COL.emerald, elo0: 1768, elo1: 1754, win: '44.1%', ms: '1.6 ms', bank: 0.61 },
  { id: 'Orion-Pro', tag: 'ORION-PRO', col: COL.amber,   elo0: 1720, elo1: 1708, win: '33.0%', ms: '2.1 ms', bank: 0.48 },
];

// Subtle architectural paper grain tile
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 240; grainCanvas.height = 240;
{
  const g = grainCanvas.getContext('2d');
  const img = g.createImageData(240, 240);
  const rand = rng(2026);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 38;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 12;
  }
  g.putImageData(img, 0, 0);
}
const grainPat = ctx.createPattern(grainCanvas, 'repeat');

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

function drawCursor(x, y, scale = 1, pressing = false) {
  ctx.save();
  ctx.translate(x, y);
  const s = scale * (pressing ? 0.88 : 1);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 26); ctx.lineTo(7, 20.5);
  ctx.lineTo(12, 30.5); ctx.lineTo(16, 28.5); ctx.lineTo(11, 18.5); ctx.lineTo(20, 18.5);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.strokeStyle = '#0D1015'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// =========================================================================
// ACT 1 (0.00 - 5.50 s): Bright Editorial Hook -> Saturated Static Benchmark Struck Out -> 4-Model Roster
// =========================================================================
function drawAct1(t) {
  ctx.fillStyle = COL.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grainPat;
  ctx.fillRect(0, 0, W, H);

  // Clean editorial masthead bar
  ctx.fillStyle = COL.mute;
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('BOTARENA · LIVE CODE EVALUATION', 100, 74);
  ctx.textAlign = 'right';
  ctx.fillText('IRON GRID · 60 TICKS/S · DETERMINISTIC', W - 100, 74);
  ctx.fillStyle = COL.rule;
  ctx.fillRect(100, 94, W - 200, 1.5);

  if (t < 2.25) {
    // 0.00-2.25s: Boring static multiple-choice benchmark card -> decisively struck through in vermilion coral!
    const enterP = uiDecel(seg(t, 0.00, 0.40));
    const strikeP = uiDecel(seg(t, 1.02, 1.38));

    ctx.save();
    ctx.globalAlpha = enterP;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.mute;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('STATIC MULTIPLE-CHOICE BENCHMARKS', W / 2, 340);

    // Classic boring score card
    roundRect(W / 2 - 430, 396, 860, 194, 20);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.strokeStyle = COL.rule; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = strikeP > 0.3 ? 'rgba(20,22,26,0.34)' : COL.ink;
    ctx.font = '700 84px "JetBrains Mono", monospace';
    ctx.fillText('MMLU · 91.2%', W / 2, 494);

    // Thick decisive vermilion marker slash across static benchmark!
    if (strikeP > 0.01) {
      ctx.strokeStyle = COL.coral;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(W / 2 - 390, 526);
      ctx.lineTo(lerp(W / 2 - 390, W / 2 + 390, strikeP), lerp(526, 456, strikeP));
      ctx.stroke();

      ctx.fillStyle = COL.coral;
      ctx.font = '800 54px "Inter Tight", sans-serif';
      ctx.globalAlpha = clamp((strikeP - 0.35) / 0.5, 0, 1);
      ctx.fillText('Static leaderboards are saturated.', W / 2, 686);
    }
    ctx.restore();
  } else if (t < 3.50) {
    // 2.25-3.50s: Crisp editorial thesis reveal
    const p = uiDecel(seg(t, 2.25, 2.70));
    const zoom = lerp(1.0, 1.04, seg(t, 2.25, 3.50));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = p;
    ctx.fillStyle = COL.ink;
    ctx.font = '400 italic 114px "Instrument Serif", Georgia, serif';
    ctx.fillText('Put their code', 0, -56 + (1 - p) * 24);
    ctx.fillStyle = COL.coral;
    ctx.font = '800 124px "Inter Tight", sans-serif';
    ctx.fillText('in the arena.', 0, 74 + (1 - p) * 28);
    ctx.restore();
  } else {
    // 3.50-5.50s: 4 x 0.50s Competing Bot Roster Flash Cards!
    const idx = Math.min(3, Math.floor((t - 3.50) / 0.50));
    const loc = ((t - 3.50) - idx * 0.50) / 0.50;
    const pop = uiDecel(clamp(loc / 0.35, 0, 1));
    const m = MODELS[idx];

    ctx.save();
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillStyle = COL.mute;
    ctx.textAlign = 'left';
    ctx.fillText('MATCH #4092 · FOUR AUTONOMOUS CODE BOTS', 180, 224);

    const startY = 285, rowH = 152;
    MODELS.forEach((item, i) => {
      const y = startY + i * rowH;
      const isAct = i === idx;
      if (isAct) {
        roundRect(148, y - 16, W - 296, rowH - 22, 18);
        ctx.fillStyle = COL.ink; ctx.fill();
      } else {
        ctx.fillStyle = COL.rule;
        ctx.fillRect(180, y + rowH - 36, W - 360, 1.5);
      }

      const sx = isAct ? lerp(18, 0, pop) : 0;
      // Color faction square
      roundRect(194 + sx, y + 32, 34, 34, 9);
      ctx.fillStyle = item.col; ctx.fill();

      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = isAct ? '800 54px "Inter Tight", sans-serif' : '400 48px "Instrument Serif", Georgia, serif';
      ctx.fillStyle = isAct ? '#FFFFFF' : 'rgba(20,22,26,0.45)';
      ctx.fillText(item.id, 258 + sx, y + 50);

      ctx.textAlign = 'right';
      ctx.font = '500 22px "JetBrains Mono", monospace';
      ctx.fillStyle = isAct ? item.col : 'rgba(20,22,26,0.34)';
      ctx.fillText(`ELO ${item.elo0}  ·  ${item.ms}/tick`, W - 194, y + 50);
    });
    ctx.restore();
  }
}

// =========================================================================
// ACT 2 (5.50 - 9.00 s): High-Contrast Obsidian Bot Strategy Sandbox Compilation
// =========================================================================
function drawAct2CodeSandbox(t) {
  const lt = t - 5.50;
  ctx.fillStyle = COL.obsidian;
  ctx.fillRect(0, 0, W, H);

  // Subtle coral/emerald top glow
  const g = ctx.createRadialGradient(1420, 440, 40, 1420, 440, 560);
  g.addColorStop(0, 'rgba(232, 84, 62, 0.14)');
  g.addColorStop(1, 'rgba(13, 16, 21, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Left: Live Bot TypeScript Code Editor
  const ex = 84, ey = 96, ew = 1040, eh = 888;
  roundRect(ex, ey, ew, eh, 20);
  ctx.fillStyle = COL.panelDark; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5; ctx.stroke();

  // Header Tab
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  roundRect(ex, ey, ew, 56, 20); ctx.fill();
  ctx.beginPath(); ctx.arc(ex + 30, ey + 28, 7, 0, Math.PI * 2);
  ctx.fillStyle = COL.coral; ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('alpha-7 / bot_strategy.ts', ex + 50, ey + 29);

  const verifiedP = uiSpring(seg(t, 7.80, 8.25));
  if (verifiedP > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp(verifiedP, 0, 1);
    roundRect(ex + ew - 252, ey + 13, 224, 30, 8);
    ctx.fillStyle = 'rgba(43,214,146,0.18)'; ctx.fill();
    ctx.fillStyle = COL.emeraldBright;
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓ SANDBOX · 0.9 ms/tick', ex + ew - 140, ey + 29);
    ctx.restore();
  }

  const CODE = [
    { no: '01', txt: 'export function nextAction(state: ArenaState) {', col: '#94A3B8' },
    { no: '02', txt: '  const enemy = nearestThreat(state.bots);',      col: '#E2E8F0' },
    { no: '03', txt: '  if (lineOfSightBlocked(state.walls, enemy)) {', col: '#93C5FD' },
    { no: '04', txt: '    // Unfold target across top & right walls',  col: '#64748B' },
    { no: '05', txt: '    const bank = computeRicochet(enemy, 2);',    col: '#FDE68A', hi: true },
    { no: '06', txt: '    if (bank.clear) return { aim: bank.angle, fire: true };', col: '#6EE7B7', hi: true },
    { no: '07', txt: '  }',                                            col: '#93C5FD' },
    { no: '08', txt: '  return dodgeIncoming(state.shells, 140);',     col: '#E2E8F0' },
    { no: '09', txt: '}',                                              col: '#94A3B8' },
  ];

  // Fast live typing progress (5.55..7.65s)
  const totalChars = CODE.reduce((s, l) => s + l.txt.length, 0);
  let remain = Math.floor(clamp((t - 5.55) / 2.05, 0, 1) * totalChars);

  CODE.forEach((L, i) => {
    const ly = ey + 114 + i * 78;
    const n = Math.min(L.txt.length, Math.max(0, remain));
    remain -= L.txt.length;
    if (n <= 0 && i > 0) return;

    if (L.hi && n > 6) {
      ctx.fillStyle = 'rgba(232, 84, 62, 0.14)';
      ctx.fillRect(ex + 2, ly - 28, ew - 4, 58);
      ctx.fillStyle = COL.coral;
      ctx.fillRect(ex + 2, ly - 28, 5, 58);
    }

    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148,163,184,0.38)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(L.no, ex + 26, ly);

    const shown = L.txt.slice(0, n);
    ctx.fillStyle = L.col;
    ctx.fillText(shown, ex + 82, ly);

    if (n < L.txt.length && n > 0) {
      const cw = ctx.measureText(shown).width;
      ctx.fillStyle = COL.coral;
      ctx.fillRect(ex + 84 + cw, ly - 15, 11, 30);
    }
  });

  // Right: Sandbox Telemetry & Deploy Card
  const rx = 1172, ry = 148, rw = 664, rh = 784;
  roundRect(rx, ry, rw, rh, 22);
  ctx.fillStyle = '#141923'; ctx.fill();
  ctx.strokeStyle = verifiedP > 0.2 ? 'rgba(43,214,146,0.40)' : 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.8; ctx.stroke();

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.coral;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('BOT SANDBOX · PRE-MATCH CHECK', rx + 36, ry + 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Inter Tight", sans-serif';
  ctx.fillText('Alpha-7 Bot Ready', rx + 36, ry + 104);

  // Mini geometry diagram previewing 2-wall ricochet logic inside sandbox card!
  const px = rx + 36, py = ry + 156, pw = rw - 72, ph = 290;
  roundRect(px, py, pw, ph, 16);
  ctx.fillStyle = '#0B0F17'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.2; ctx.stroke();

  // Wall lines + obstacle + preview dotted bank ray
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
  ctx.strokeRect(px + 24, py + 24, pw - 48, ph - 48);
  ctx.fillStyle = '#2A3342';
  roundRect(px + 290, py + 86, 36, 132, 6); ctx.fill();

  const rayP = uiDecel(seg(t, 6.75, 7.80));
  if (rayP > 0.01) {
    ctx.save();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(px + 130, py + 168);
    ctx.lineTo(lerp(px + 130, px + 360, clamp(rayP * 3, 0, 1)), lerp(py + 168, py + 24, clamp(rayP * 3, 0, 1)));
    if (rayP > 0.33) {
      const p2 = clamp((rayP - 0.33) * 3, 0, 1);
      ctx.lineTo(lerp(px + 360, px + pw - 24, p2), lerp(py + 24, py + 150, p2));
    }
    if (rayP > 0.66) {
      const p3 = clamp((rayP - 0.66) * 3, 0, 1);
      ctx.lineTo(lerp(px + pw - 24, px + 440, p3), lerp(py + 150, py + 216, p3));
    }
    ctx.stroke(); ctx.setLineDash([]);
    // Tank dots
    ctx.beginPath(); ctx.arc(px + 130, py + 168, 12, 0, Math.PI * 2); ctx.fillStyle = COL.coral; ctx.fill();
    ctx.beginPath(); ctx.arc(px + 440, py + 216, 12, 0, Math.PI * 2); ctx.fillStyle = COL.cobalt; ctx.fill();
    ctx.restore();
  }

  // Sandbox verification checklist
  const CHECKS = [
    { label: 'Isolated WebAssembly Sandbox', t0: 6.40 },
    { label: 'Max Tick Latency < 2.0 ms (0.9 ms)', t0: 7.05 },
    { label: 'Zero External Network Calls', t0: 7.60 },
  ];
  CHECKS.forEach((ck, i) => {
    const p = uiDecel(seg(t, ck.t0, ck.t0 + 0.35));
    const cy = ry + 492 + i * 54;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * p;
    ctx.fillStyle = p > 0.5 ? COL.emeraldBright : '#64748B';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(p > 0.5 ? '✓' : '○', rx + 38, cy);
    ctx.fillStyle = p > 0.5 ? '#FFFFFF' : '#94A3B8';
    ctx.font = '500 19px "Inter", sans-serif';
    ctx.fillText(ck.label, rx + 70, cy);
    ctx.restore();
  });

  // Deploy to Arena Button (clicked cleanly at t=8.35s!)
  const btnX = rx + 36, btnY = ry + 676, btnW = rw - 72, btnH = 68;
  const pressed = Math.abs(t - 8.35) < 0.09;
  const deployed = t >= 8.35;
  roundRect(btnX, btnY, btnW, btnH, 16);
  ctx.fillStyle = deployed ? COL.emeraldBright : COL.coral;
  ctx.fill();
  ctx.fillStyle = deployed ? '#07110C' : '#FFFFFF';
  ctx.font = '800 22px "Inter Tight", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(deployed ? '● LAUNCHING MATCH #4092…' : '▶  Deploy All 4 Bots to Arena', btnX + btnW / 2, btnY + btnH / 2 + 1);

  // Cursor glides cleanly onto right side of Deploy button at 8.35s (zero text overlap!)
  const cp = uiDecel(seg(t, 7.60, 8.32));
  drawCursor(lerp(rx + 460, btnX + btnW * 0.84, cp), lerp(ry + 540, btnY + 38, cp), 1.35, pressed);
}

// =========================================================================
// ACT 3 (9.00 - 19.00 s): BRIGHT ARCHITECTURAL TANK ARENA + 2.05x MACRO SLOW-MO BANK SHOT KO!
// =========================================================================
// Arena-local coordinates: [0..1170] x [0..860]
const AW = 1170, AH = 860;
const WALLS = [
  { x: 455, y: 340, w: 230, h: 140 }, // central monolith
  { x: 790, y: 180, w: 72,  h: 230 }, // upper-right tactical L-pillar!
  { x: 230, y: 530, w: 160, h: 68  }, // lower-left cover
  { x: 820, y: 620, w: 165, h: 68  }, // lower-right cover
];

// Exact mirror-physics 2-wall bank shot coordinates (verified slope +-0.9193 to 0.01 deg!)
const BANK_P0 = { x: 640,   y: 290   }; // Alpha-7 position
const BANK_P1 = { x: 929.3, y: 24.0  }; // Bounce #1: Top Arena Wall (t=14.85s)
const BANK_P2 = { x: 1146.0,y: 223.2 }; // Bounce #2: Right Arena Wall (t=15.28s)
const BANK_P3 = { x: 970.0, y: 385.0 }; // Direct Hit on Kestrel-4 behind pillar (t=15.68s)!

function drawSculptedTank(x, y, bodyAng, turAng, col, label, alive = true, deadP = 0) {
  ctx.save();
  ctx.translate(x, y);

  if (!alive) {
    // Crisp architectural KO ring + scorched ghost marker
    const ring = uiDecel(clamp(deadP * 2.2, 0, 1));
    if (ring < 0.99) {
      ctx.beginPath(); ctx.arc(0, 0, lerp(18, 128, ring), 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.globalAlpha = (1 - ring) * 0.85;
      ctx.lineWidth = lerp(8, 1.5, ring);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#6B6A65'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14); ctx.stroke();
    ctx.restore();
    return;
  }

  // Soft elevation shadow onto drafting paper
  ctx.save();
  ctx.rotate(bodyAng);
  ctx.shadowColor = 'rgba(20, 22, 26, 0.22)';
  ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;

  // Tank Treads (dark graphite side tracks)
  roundRect(-27, -23, 54, 10, 4);
  ctx.fillStyle = '#1E222B'; ctx.fill();
  roundRect(-27, 13, 54, 10, 4);
  ctx.fillStyle = '#1E222B'; ctx.fill();

  // Main Beveled Hull
  roundRect(-23, -17, 46, 34, 9);
  ctx.fillStyle = col; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.2; ctx.stroke();

  // Front direction chevron on hull
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(8, -6); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Independently rotating Turret & Barrel
  ctx.save();
  ctx.rotate(turAng);
  roundRect(4, -4.5, 29, 9, 4);
  ctx.fillStyle = '#14161A'; ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
  ctx.restore();

  // Crisp Model Callout Tag below tank
  ctx.font = '700 13px "JetBrains Mono", monospace';
  const tw = ctx.measureText(label).width;
  roundRect(-tw / 2 - 9, 30, tw + 18, 22, 11);
  ctx.fillStyle = 'rgba(20,22,26,0.86)'; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 41.5);

  ctx.restore();
}

function drawShell(x, y, tx, ty, col, big = false) {
  ctx.save();
  // Crisp tapered glowing motion trail
  const g = ctx.createLinearGradient(tx, ty, x, y);
  g.addColorStop(0, `${col}00`);
  g.addColorStop(1, col);
  ctx.strokeStyle = g;
  ctx.lineWidth = big ? 7 : 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();

  // Bright shell core
  ctx.beginPath(); ctx.arc(x, y, big ? 8.5 : 6, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, big ? 4.2 : 3, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();
}

function drawBounceSpark(x, y, col, p) {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, lerp(6, 46, uiDecel(p)), 0, Math.PI * 2);
  ctx.strokeStyle = col;
  ctx.globalAlpha = (1 - p) * 0.9;
  ctx.lineWidth = lerp(4, 1, p);
  ctx.stroke();
  ctx.restore();
}

function drawAct3Arena(t) {
  // Warm bright architectural studio backdrop!
  ctx.fillStyle = COL.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grainPat;
  ctx.fillRect(0, 0, W, H);

  // Macro 2.05x slow-mo zoom during 13.50..17.65s focusing squarely on the upper-right ricochet corridor!
  const zIn  = uiDecel(seg(t, 13.50, 14.25));
  const zOut = uiDecel(seg(t, 17.05, 17.85));
  const zoomP = clamp(zIn - zOut, 0, 1);

  // Compute live deterministic positions for all 4 AI tanks!
  // 1. Alpha-7 (Coral): sweeps cleanly along upper clear lane into firing spot (640, 290) by t=13.5s
  const aMove = uiStd(seg(t, 9.0, 13.4));
  const aX = lerp(310, BANK_P0.x, aMove);
  const aY = lerp(220, BANK_P0.y, aMove) - Math.sin(aMove * Math.PI) * 52;
  const aAim = t < 11.2 ? Math.atan2(440 - aY, 255 - aX) : (t < 13.3 ? Math.atan2(385 - aY, 970 - aX) : lerp(0.25, Math.atan2(BANK_P1.y - BANK_P0.y, BANK_P1.x - BANK_P0.x), uiDecel(seg(t, 13.4, 14.15))));

  // 2. Kestrel-4 (Cobalt): patrols right flank and tucks cleanly behind L-pillar at (970, 385) by t=13.4s!
  const kMove = uiStd(seg(t, 9.0, 13.4));
  const kX = lerp(1030, BANK_P3.x, kMove);
  const kY = lerp(700, BANK_P3.y, kMove);
  const kAlive = t < 15.68;
  const kAim = Math.atan2(aY - kY, aX - kX);

  // 3. Vektor-X (Emerald): open upper-left corridor (zero obstacles between Alpha-7 & Vektor-X!) -> KO at t=10.65s!
  const vX = lerp(195, 255, seg(t, 9.0, 10.65));
  const vY = lerp(465, 435, seg(t, 9.0, 10.65));
  const vAlive = t < 10.65;

  // 4. Orion-Pro (Amber): lower open alley -> eliminated cleanly across clear bottom lane at t=12.60s!
  const oX = lerp(220, 410, seg(t, 9.0, 12.60));
  const oY = lerp(755, 745, seg(t, 9.0, 12.60));
  const oAlive = t < 12.60;

  // Arena viewport placement on screen
  const ax = 84, ay = 132;

  // Top Global Product Navigation Bar (fades cleanly out during 1.82x macro slow-mo!)
  ctx.save();
  ctx.globalAlpha = clamp(1 - zoomP * 1.8, 0, 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = COL.rule;
  ctx.fillRect(0, 86, W, 1.5);
  roundRect(84, 24, 38, 38, 10);
  ctx.fillStyle = COL.ink; ctx.fill();
  ctx.fillStyle = COL.coral;
  ctx.beginPath(); ctx.arc(103, 43, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COL.ink;
  ctx.font = '800 24px "Inter Tight", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('BotArena', 136, 44);
  ctx.fillStyle = COL.mute;
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('IRON GRID · MATCH #4092 · SEED 0x9F4A', 274, 44);

  // Live Match Status Pill top-right
  roundRect(W - 394, 22, 310, 42, 21);
  ctx.fillStyle = t >= 15.68 ? 'rgba(232,84,62,0.14)' : 'rgba(15,139,98,0.12)'; ctx.fill();
  ctx.fillStyle = t >= 15.68 ? COL.coral : COL.emerald;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(t >= 15.68 ? '★ ALPHA-7 WINS · +34 ELO' : '● LIVE 60 TICKS/S · 4 BOTS', W - 239, 44);
  ctx.restore();

  // === RIGHT PANEL: LIVE ELO LEADERBOARD + LIVE BOT THOUGHT LOG (blurs/fades gracefully during 2.05x zoom) ===
  if (zoomP < 0.96) {
    ctx.save();
    ctx.globalAlpha = 1 - zoomP * 0.92;
    const rx = 1290, ry = 132, rw = 546, rh = 860;

    // Top Card: Live Elo Leaderboard (Alpha-7 visibly overtakes Kestrel-4 at t=15.68s!)
    roundRect(rx, ry, rw, 424, 20);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.strokeStyle = COL.rule; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.mute;
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText('LIVE MATCH ELO · REAL-TIME RATING', rx + 28, ry + 38);

    const swapP = uiDecel(seg(t, 15.72, 16.35));
    const ORDER = [
      { m: MODELS[1], slot0: 0, slot1: 1, alive: kAlive, delta: swapP > 0.2 ? '-14' : '' },
      { m: MODELS[0], slot0: 1, slot1: 0, alive: true,   delta: swapP > 0.2 ? '+34' : '' },
      { m: MODELS[2], slot0: 2, slot1: 2, alive: vAlive, delta: !vAlive ? '-14' : '' },
      { m: MODELS[3], slot0: 3, slot1: 3, alive: oAlive, delta: !oAlive ? '-12' : '' },
    ];
    ORDER.forEach((row) => {
      const slot = lerp(row.slot0, row.slot1, swapP);
      const y = ry + 76 + slot * 82;
      const isLeader = (swapP < 0.5 && row.slot0 === 0) || (swapP >= 0.5 && row.slot1 === 0);

      roundRect(rx + 22, y, rw - 44, 68, 14);
      ctx.fillStyle = isLeader ? '#14161A' : '#F8F6F0'; ctx.fill();
      if (!row.alive) ctx.globalAlpha *= 0.52;

      // Color bar + Rank
      roundRect(rx + 36, y + 16, 6, 36, 3);
      ctx.fillStyle = row.m.col; ctx.fill();

      ctx.fillStyle = isLeader ? 'rgba(255,255,255,0.55)' : COL.mute;
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText(`#${Math.round(slot) + 1}`, rx + 56, y + 35);

      ctx.fillStyle = isLeader ? '#FFFFFF' : COL.ink;
      ctx.font = '700 22px "Inter Tight", sans-serif';
      ctx.fillText(row.m.id, rx + 96, y + 35);

      const eloNow = Math.round(lerp(row.m.elo0, row.m.elo1, row.alive ? swapP : 1));
      ctx.textAlign = 'right';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillStyle = isLeader ? COL.emeraldBright : COL.ink;
      ctx.fillText(`${eloNow}`, rx + rw - 104, y + 35);

      if (row.delta) {
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.fillStyle = row.delta.startsWith('+') ? COL.emeraldBright : COL.coral;
        ctx.fillText(row.delta, rx + rw - 40, y + 35);
      }
      ctx.textAlign = 'left';
      if (!row.alive) ctx.globalAlpha = 1 - zoomP * 0.92;
    });

    // Bottom Card: Real-Time Bot Code Action Stream
    const ly = ry + 452, lh = 408;
    roundRect(rx, ly, rw, lh, 20);
    ctx.fillStyle = '#14161A'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.50)';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText('LIVE BOT API STREAM · 60 HZ', rx + 28, ly + 36);

    const LOGS = [
      { t0: 9.10,  bot: 'Alpha-7',   col: COL.coral,   msg: 'move(vector=[0.8, 0.2]) · 0.8ms' },
      { t0: 9.60,  bot: 'Alpha-7',   col: COL.coral,   msg: 'fire(target=Vektor-X, lead=12px)' },
      { t0: 10.65, bot: 'SYSTEM',    col: COL.emeraldBright, msg: 'KO: Alpha-7 eliminated Vektor-X' },
      { t0: 11.70, bot: 'Kestrel-4', col: COL.cobalt,  msg: 'fire(target=Orion-Pro) · 1.1ms' },
      { t0: 12.60, bot: 'SYSTEM',    col: COL.emeraldBright, msg: 'KO: Kestrel-4 eliminated Orion-Pro' },
      { t0: 13.55, bot: 'Alpha-7',   col: COL.coral,   msg: 'computeRicochet(walls=2, ang=42.6°)' },
      { t0: 15.68, bot: 'SYSTEM',    col: '#FDE68A',   msg: '★ BANK SHOT KO! Alpha-7 #1 (+34)' },
    ];
    const vis = LOGS.filter((l) => t >= l.t0).slice(-6);
    vis.forEach((l, i) => {
      const y = ly + 82 + i * 52;
      ctx.fillStyle = l.col;
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillText(l.bot, rx + 28, y);
      ctx.fillStyle = 'rgba(255,255,255,0.84)';
      ctx.font = '500 14px "JetBrains Mono", monospace';
      ctx.fillText(l.msg, rx + 132, y);
    });
    ctx.restore();
  }

  // === LEFT/CENTER SHOWPIECE: BRIGHT ARCHITECTURAL ARENA WITH 1.82x MACRO SLOW-MO CAMERA ===
  ctx.save();
  // Exact viewport-centered macro focus framing ALL of Alpha-7, L-pillar, BOUNCE #1 (top wall), BOUNCE #2 (right wall), and Kestrel-4!
  const focusScreenX = ax + 875;
  const focusScreenY = ay + 218;
  const camScale = lerp(1.0, 1.82, zoomP);

  ctx.translate(W * 0.50, H * 0.52);
  ctx.scale(camScale, camScale);
  ctx.translate(-lerp(W * 0.50, focusScreenX, zoomP), -lerp(H * 0.52, focusScreenY, zoomP));

  // Arena Board Outer Frame (sculpted warm architectural drafting board!)
  ctx.shadowColor = 'rgba(20,22,26,0.14)';
  ctx.shadowBlur = 32; ctx.shadowOffsetY = 14;
  roundRect(ax, ay, AW, AH, 20);
  ctx.fillStyle = '#FAF8F3'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  ctx.save();
  roundRect(ax, ay, AW, AH, 20);
  ctx.clip();
  ctx.translate(ax, ay);

  // Clean Fine Drafting Grid (65px cells)
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.065)';
  ctx.lineWidth = 1;
  for (let gx = 65; gx < AW; gx += 65) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, AH); ctx.stroke();
  }
  for (let gy = 66; gy < AH; gy += 66) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(AW, gy); ctx.stroke();
  }

  // Inner Bounce Wall Rim (clearly marks x=24..1146, y=24..836 ricochet boundaries!)
  ctx.strokeStyle = '#14161A';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, AW - 40, AH - 40);

  // Sculpted Architectural Cover Obstacles (with tactile 6px extruded depth shadow!)
  WALLS.forEach((w) => {
    roundRect(w.x + 6, w.y + 7, w.w, w.h, 12);
    ctx.fillStyle = '#D5CFC2'; ctx.fill();
    roundRect(w.x, w.y, w.w, w.h, 12);
    ctx.fillStyle = '#232730'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
  });

  // === EARLY SKIRMISH SHELLS (9.60..12.60s) ===
  if (t >= 9.60 && t < 10.65) {
    const p = seg(t, 9.60, 10.65);
    const sx = lerp(aX + 20, vX, p), sy = lerp(aY + 20, vY, p);
    drawShell(sx, sy, lerp(aX + 20, vX, Math.max(0, p - 0.14)), lerp(aY + 20, vY, Math.max(0, p - 0.14)), COL.coral);
  }
  if (t >= 11.70 && t < 12.60) {
    const p = seg(t, 11.70, 12.60);
    const sx = lerp(kX - 20, oX, p), sy = lerp(kY, oY, p);
    drawShell(sx, sy, lerp(kX - 20, oX, Math.max(0, p - 0.15)), lerp(kY, oY, Math.max(0, p - 0.15)), COL.cobalt);
  }

  // === THE SHOWSTOPPER: AI COMPUTED 2-WALL BANK SHOT PREDICTION RAY (13.65..15.70s)! ===
  if (t >= 13.65 && t < 16.40) {
    const rayP = uiDecel(seg(t, 13.65, 14.32));
    const fadeOut = 1 - seg(t, 15.72, 16.35);
    ctx.save();
    ctx.globalAlpha = 0.85 * fadeOut;
    ctx.strokeStyle = COL.coral;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(BANK_P0.x, BANK_P0.y);
    const p1 = clamp(rayP * 3, 0, 1);
    ctx.lineTo(lerp(BANK_P0.x, BANK_P1.x, p1), lerp(BANK_P0.y, BANK_P1.y, p1));
    if (rayP > 0.33) {
      const p2 = clamp((rayP - 0.33) * 3, 0, 1);
      ctx.lineTo(lerp(BANK_P1.x, BANK_P2.x, p2), lerp(BANK_P1.y, BANK_P2.y, p2));
    }
    if (rayP > 0.66) {
      const p3 = clamp((rayP - 0.66) * 3, 0, 1);
      ctx.lineTo(lerp(BANK_P2.x, BANK_P3.x, p3), lerp(BANK_P2.y, BANK_P3.y, p3));
    }
    ctx.stroke(); ctx.setLineDash([]);

    // Crisp tactical bounce angle markers on Wall #1 & Wall #2!
    if (rayP > 0.45) {
      roundRect(BANK_P1.x - 52, BANK_P1.y + 14, 104, 24, 12);
      ctx.fillStyle = COL.ink; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BOUNCE #1', BANK_P1.x, BANK_P1.y + 26.5);
    }
    if (rayP > 0.80) {
      roundRect(BANK_P2.x - 114, BANK_P2.y - 12, 102, 24, 12);
      ctx.fillStyle = COL.ink; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BOUNCE #2', BANK_P2.x - 63, BANK_P2.y + 0.5);
    }
    ctx.restore();
  }

  // === LIVE BANK-SHOT SHELL FLIGHT (EXACTLY SYNCED TO AUDIO: 14.35 -> 14.85 -> 15.28 -> 15.68s!) ===
  if (t >= 14.35 && t < 15.68) {
    let sx, sy, tx, ty;
    if (t < 14.85) {
      const p = seg(t, 14.35, 14.85);
      const tp = Math.max(0, p - 0.22);
      sx = lerp(BANK_P0.x, BANK_P1.x, p); sy = lerp(BANK_P0.y, BANK_P1.y, p);
      tx = lerp(BANK_P0.x, BANK_P1.x, tp); ty = lerp(BANK_P0.y, BANK_P1.y, tp);
    } else if (t < 15.28) {
      const p = seg(t, 14.85, 15.28);
      const tp = Math.max(0, p - 0.26);
      sx = lerp(BANK_P1.x, BANK_P2.x, p); sy = lerp(BANK_P1.y, BANK_P2.y, p);
      tx = lerp(BANK_P1.x, BANK_P2.x, tp); ty = lerp(BANK_P1.y, BANK_P2.y, tp);
    } else {
      const p = seg(t, 15.28, 15.68);
      const tp = Math.max(0, p - 0.30);
      sx = lerp(BANK_P2.x, BANK_P3.x, p); sy = lerp(BANK_P2.y, BANK_P3.y, p);
      tx = lerp(BANK_P2.x, BANK_P3.x, tp); ty = lerp(BANK_P2.y, BANK_P3.y, tp);
    }
    drawShell(sx, sy, tx, ty, COL.coral, true);
  }

  // Bounce sparks on exact audio ping moments!
  drawBounceSpark(BANK_P1.x, BANK_P1.y, COL.coral, seg(t, 14.85, 15.35));
  drawBounceSpark(BANK_P2.x, BANK_P2.y, COL.coral, seg(t, 15.28, 15.78));

  // Draw All 4 Sculpted Tanks!
  drawSculptedTank(vX, vY, -0.4, -2.1, COL.emerald, 'Vektor-X', vAlive, seg(t, 10.65, 11.45));
  drawSculptedTank(oX, oY,  0.2, -0.3, COL.amber,   'Orion-Pro', oAlive, seg(t, 12.60, 13.40));
  drawSculptedTank(kX, kY, -1.6, kAim, COL.cobalt,  'Kestrel-4', kAlive, seg(t, 15.68, 16.65));
  drawSculptedTank(aX, aY,  0.15, aAim, COL.coral,  'Alpha-7', true, 0);

  // Dramatic "+34 ELO · BANK SHOT KO" Floating Badge cleanly right of L-pillar!
  if (t >= 15.70) {
    const kp = uiSpring(seg(t, 15.70, 16.15));
    ctx.save();
    ctx.translate(BANK_P3.x + 34, BANK_P3.y - 68 - (1 - kp) * 20);
    ctx.scale(kp, kp);
    roundRect(-126, -24, 252, 48, 24);
    ctx.fillStyle = COL.ink; ctx.fill();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★ BANK SHOT KO · +34', 0, 1);
    ctx.restore();
  }

  ctx.restore(); // arena clip
  ctx.restore(); // camera zoom

  // Sleek Macro Slow-Mo HUD Pill (top-left of screen during 2.05x highlight!)
  if (zoomP > 0.25) {
    ctx.save();
    ctx.globalAlpha = clamp((zoomP - 0.25) / 0.5, 0, 1);
    roundRect(84, 48, 410, 52, 26);
    ctx.fillStyle = 'rgba(20,22,26,0.92)'; ctx.fill();
    ctx.fillStyle = COL.coral;
    ctx.beginPath(); ctx.arc(112, 74, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('0.35× SLOW-MO · 2-WALL BANK SHOT', 130, 75);
    ctx.restore();
  }
}

// =========================================================================
// ACT 4 (19.00 - 28.00 s): 10,000-Match Benchmark Dashboard -> 4x0.50s Sprint -> -15 dB End Card
// =========================================================================
function drawAct4(t) {
  if (t < 23.00) {
    // 19.00-23.00s: Bright Warm Ivory BotArena Benchmark Product Dashboard!
    ctx.fillStyle = COL.paper;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = grainPat;
    ctx.fillRect(0, 0, W, H);

    const enterP = uiDecel(seg(t, 19.00, 19.55));
    ctx.save();
    ctx.globalAlpha = enterP;

    // Header
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.coral;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('BOTARENA BENCHMARK · SEASON 04 · 10,000 SANDBOX MATCHES', 100, 78);
    ctx.fillStyle = COL.ink;
    ctx.font = '800 54px "Inter Tight", sans-serif';
    ctx.fillText('Measured by wins, not multiple-choice.', 100, 138);

    // Left Card: 10,000-Match Elo Ladder with 95% Confidence Whiskers!
    const lx = 100, ly = 204, lw = 1040, lh = 640;
    ctx.shadowColor = 'rgba(20,22,26,0.08)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    roundRect(lx, ly, lw, lh, 24);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = COL.rule; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.fillStyle = COL.mute;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText('GLOBAL ELO RATING (±95% CI) · IRON GRID ARENA', lx + 38, ly + 48);

    const RANKED = [MODELS[0], MODELS[1], MODELS[2], MODELS[3]];
    RANKED.forEach((m, i) => {
      const bp = uiDecel(seg(t, 19.30 + i * 0.14, 20.15 + i * 0.14));
      const ry = ly + 114 + i * 124;

      ctx.fillStyle = i === 0 ? COL.ink : COL.mute;
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(`0${i + 1}`, lx + 38, ry + 18);

      ctx.fillStyle = COL.ink;
      ctx.font = i === 0 ? '800 32px "Inter Tight", sans-serif' : '700 28px "Inter Tight", sans-serif';
      ctx.fillText(m.id, lx + 92, ry + 18);

      ctx.textAlign = 'right';
      ctx.fillStyle = COL.mute;
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.fillText(`WIN ${m.win}  ·  ${m.ms}`, lx + lw - 42, ry + 18);
      ctx.textAlign = 'left';

      // Bar background track
      const bx = lx + 92, bw = lw - 240;
      roundRect(bx, ry + 48, bw, 32, 10);
      ctx.fillStyle = '#F2EFE7'; ctx.fill();

      // Animated Elo Bar (scale 1600..1900)
      const norm = clamp((m.elo1 - 1600) / 300, 0.15, 0.96);
      const fillW = bw * norm * bp;
      roundRect(bx, ry + 48, fillW, 32, 10);
      ctx.fillStyle = m.col; ctx.fill();

      // 95% Confidence Interval Whisker right at bar tip!
      if (bp > 0.85) {
        const wx = bx + fillW;
        ctx.strokeStyle = COL.ink; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(wx - 14, ry + 64); ctx.lineTo(wx + 14, ry + 64);
        ctx.moveTo(wx - 14, ry + 56); ctx.lineTo(wx - 14, ry + 72);
        ctx.moveTo(wx + 14, ry + 56); ctx.lineTo(wx + 14, ry + 72);
        ctx.stroke();
      }

      // Live Elo numeric score
      ctx.fillStyle = COL.ink;
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.round(lerp(1600, m.elo1, bp))}`, bx + bw + 24, ry + 65);
    });

    // Right Card: Tactical Sub-Metrics for #1 Winner (Alpha-7)
    const rx = 1180, ry = 204, rw = 640, rh = 640;
    roundRect(rx, ry, rw, rh, 24);
    ctx.fillStyle = '#14161A'; ctx.fill();

    ctx.fillStyle = COL.coral;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText('#1 LEADER PROFILE · ALPHA-7', rx + 38, ry + 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 italic 44px "Instrument Serif", Georgia, serif';
    ctx.fillText('Spatial reasoning in code.', rx + 38, ry + 106);

    const METRICS = [
      { k: 'Bank-Shot Accuracy', v: '91.4%', f: 0.914, col: COL.coral },
      { k: 'Projectile Dodge Rate', v: '87.2%', f: 0.872, col: COL.emeraldBright },
      { k: 'Sandbox Compile Pass', v: '99.8%', f: 0.998, col: '#60A5FA' },
      { k: 'Avg Decision Tick', v: '0.9 ms', f: 0.94, col: '#FBBF24' },
    ];
    METRICS.forEach((mt, i) => {
      const mp = uiDecel(seg(t, 19.65 + i * 0.14, 20.45 + i * 0.14));
      const my = ry + 186 + i * 106;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '500 19px "Inter", sans-serif';
      ctx.fillText(mt.k, rx + 38, my);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.fillText(mt.v, rx + rw - 38, my);
      ctx.textAlign = 'left';

      roundRect(rx + 38, my + 24, rw - 76, 14, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
      roundRect(rx + 38, my + 24, (rw - 76) * mt.f * mp, 14, 7);
      ctx.fillStyle = mt.col; ctx.fill();
    });

    // 3 Staggered Verification Chips cleanly along bottom (0.15s stagger from 21.10s!)
    const CHIPS = ['Deterministic Seed Replay', 'Sandboxed TS & Python Bots', 'Open Live Elo API'];
    CHIPS.forEach((lbl, i) => {
      const cp = uiSpring(seg(t, 21.10 + i * 0.15, 21.55 + i * 0.15));
      if (cp <= 0.01) return;
      const cx = 100 + i * 360, cy = 892;
      ctx.save();
      ctx.translate(cx, cy + (1 - cp) * 22);
      ctx.globalAlpha = clamp(cp * 1.4, 0, 1);
      roundRect(0, 0, 336, 56, 28);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = COL.emerald; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = COL.emerald;
      ctx.font = '700 18px "Inter", sans-serif';
      ctx.fillText('✓', 24, 29);
      ctx.fillStyle = COL.ink;
      ctx.font = '600 18px "Inter", sans-serif';
      ctx.fillText(lbl, 52, 29);
      ctx.restore();
    });
    ctx.restore();
  } else if (t < 25.00) {
    // 23.00-25.00s: 4 x 0.50s High-Contrast Kinetic Sprint!
    const CUTS = [
      { bg: COL.obsidian, fg: '#FFFFFF', acc: COL.coral,         big: '10,000',     sub: 'HEAD-TO-HEAD MATCHES' },
      { bg: COL.paper,    fg: COL.ink,   acc: COL.emerald,       big: 'ZERO LEAK',  sub: 'LIVE UNSEEN ARENAS' },
      { bg: COL.cobalt,   fg: '#FFFFFF', acc: '#93C5FD',         big: 'PURE CODE',  sub: 'SANDBOXED TS & PYTHON' },
      { bg: COL.coral,    fg: '#FFFFFF', acc: '#FEF08A',         big: 'PLAY LIVE.', sub: 'SUBMIT YOUR MODEL' },
    ];
    const idx = Math.min(3, Math.floor((t - 23.00) / 0.50));
    const loc = ((t - 23.00) - idx * 0.50) / 0.50;
    const c = CUTS[idx];
    const sc = lerp(1.09, 1.0, uiDecel(clamp(loc / 0.35, 0, 1)));
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.fg;
    ctx.font = '800 214px "Inter Tight", sans-serif';
    ctx.fillText(c.big, 0, -26);
    ctx.fillStyle = c.acc;
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText(c.sub, 0, 118);
    ctx.restore();
  } else {
    // 25.00-28.00s: SUDDEN -15 dB DRUM-DROP OBSIDIAN END CARD!
    ctx.fillStyle = COL.obsidian;
    ctx.fillRect(0, 0, W, H);
    const p = uiDecel(seg(t, 25.00, 25.65));
    const breathe = 1 + 0.012 * seg(t, 25.00, 28.00);

    const g = ctx.createRadialGradient(W / 2, H / 2, 16, W / 2, H / 2, 540);
    g.addColorStop(0, 'rgba(232, 84, 62, 0.12)');
    g.addColorStop(1, 'rgba(13, 16, 21, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(breathe, breathe);

    // Mini geometric ricochet emblem above title
    ctx.globalAlpha = clamp(p * 1.3, 0, 1);
    roundRect(-36, -182, 72, 72, 18);
    ctx.fillStyle = '#181E2A'; ctx.fill();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-18, -132); ctx.lineTo(6, -166); ctx.lineTo(22, -146); ctx.lineTo(6, -126); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -126, 4.5, 0, Math.PI * 2); ctx.fillStyle = COL.coral; ctx.fill();

    // Framing coral bars expanding cleanly
    const barW = lerp(16, 360, p);
    ctx.fillStyle = COL.coral;
    ctx.fillRect(-barW / 2, -88, barW, 3);
    ctx.fillRect(-barW / 2, 108, barW, 3);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 116px "Inter Tight", sans-serif';
    ctx.fillText('BOTARENA', 0, -6);

    ctx.fillStyle = 'rgba(243,240,232,0.76)';
    ctx.font = '400 italic 36px "Instrument Serif", Georgia, serif';
    ctx.fillText('Where AI models compete in live code.', 0, 62);

    ctx.fillStyle = COL.coral;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('botarena.eval', 0, 162);
    ctx.restore();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (t < 5.50)       drawAct1(t);
  else if (t < 9.00)  drawAct2CodeSandbox(t);
  else if (t < 19.00) drawAct3Arena(t);
  else                drawAct4(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
