// 23-style-industrial-hardware — 24.0s @ 60fps (110.0 BPM, 16th = 0.13636s):
// STYLE D: Teenage Engineering / Japanese Industrial Hardware & CAD Blueprint ("T-04 // OP-GRID", t04.audio)
// Brushed anodized aluminum #E2E5E9 + safety signal orange #FF5500 + CAD blue #0077CC + amber dot-matrix OLED!
// Zero warm paper, zero serif italic, zero pastel glass, zero dark obsidian end card!
//   Act 1 (0.00-5.45s):   CAD blueprint wireframe + dimensions -> signal-orange scan peel into sculpted brushed-aluminum hardware
//   Act 2 (5.45-12.00s):  Full hardware top-down shot — 16-step physical LED sequencer synced to 110 BPM + live OLED oscilloscope
//   Act 3 (12.00-18.55s): 2.08x Macro close-up of 4 color-coded rotary encoder knobs clicking through detents & morphing live OLED wave!
//   Act 4 (18.55-24.00s): Modular DSP patch-cable matrix -> 21.27s BRUSHED-ALUMINUM 4-SCREW INDUSTRIAL NAMEPLATE END LOCK!
import { register, bezier, lerp, clamp, rng, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 24.0;
const B = 60 / 110;      // 0.545454s
const STEP16 = B / 4;    // 0.136363s
const F = '../../fonts/';
await loadFonts([
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const mech = bezier(0.16, 0.88, 0.22, 1);
const std  = bezier(0.25, 0, 0.15, 1);

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const COL = {
  alu: '#E2E5E9',
  aluLight: '#ECEFF3',
  aluDark: '#C8CDD4',
  cadBg: '#EEF3F8',
  cadBlue: '#0077CC',
  orange: '#FF5500',
  graphite: '#1B1E23',
  oledBg: '#0E1013',
  amber: '#FFB000',
  cyan: '#00C2FF',
  green: '#16C46A',
  mute: '#626973',
};

// Pre-rendered subtle horizontal brushed-aluminum texture tile!
const brushCanvas = document.createElement('canvas');
brushCanvas.width = 480; brushCanvas.height = 160;
{
  const g = brushCanvas.getContext('2d');
  const rand = rng(2304);
  for (let y = 0; y < 160; y++) {
    const shade = Math.round(220 + (rand() - 0.5) * 16);
    g.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.16)`;
    g.fillRect(0, y, 480, 1);
  }
}
const brushPat = ctx.createPattern(brushCanvas, 'repeat');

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

function drawHexScrew(x, y, r = 10) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#B8BEC6'; ctx.fill();
  ctx.strokeStyle = 'rgba(27,30,35,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Recessed hex socket
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * r * 0.48, py = Math.sin(a) * r * 0.48;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#4B525C'; ctx.fill();
  ctx.restore();
}

// =========================================================================
// REUSABLE T-04 HARDWARE UNIT CHASSIS (drawn either as CAD Wireframe OR Solid Anodized Aluminum!)
// Local coordinates centered at (0, 0): width 1340, height 640
// =========================================================================
const UW = 1340, UH = 640;

function drawHardwareUnit(t, mode = 'solid', knobSweep = 0) {
  const isWire = mode === 'wire';
  const stepIdx = t >= 5.45 && t < 21.27 ? Math.floor((t - 5.45) / STEP16) % 16 : -1;
  const activeStepSet = new Set([0, 2, 3, 4, 6, 8, 10, 12, 14, 15]);

  ctx.save();
  // Chassis Body
  if (!isWire) {
    ctx.shadowColor = 'rgba(20, 26, 36, 0.24)';
    ctx.shadowBlur = 46; ctx.shadowOffsetY = 24;
    // Lower anodized milled aluminum side skirt (8px thickness!)
    roundRect(-UW / 2, -UH / 2 + 10, UW, UH, 28);
    ctx.fillStyle = '#AEB5BF'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    // Top brushed aluminum deck
    const deckG = ctx.createLinearGradient(-UW / 2, -UH / 2, UW / 2, UH / 2);
    deckG.addColorStop(0, '#EDF0F4');
    deckG.addColorStop(0.5, '#E0E4E9');
    deckG.addColorStop(1, '#D4D9E0');
    roundRect(-UW / 2, -UH / 2, UW, UH, 28);
    ctx.fillStyle = deckG; ctx.fill();
    ctx.fillStyle = brushPat; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  } else {
    roundRect(-UW / 2, -UH / 2, UW, UH, 28);
    ctx.fillStyle = 'rgba(0, 119, 204, 0.04)'; ctx.fill();
    ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 2; ctx.stroke();
  }

  // 4 Corner Milled Hex Screws
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    const px = sx * (UW / 2 - 28), py = sy * (UH / 2 - 28);
    if (isWire) {
      ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 1.4; ctx.stroke();
    } else {
      drawHexScrew(px, py, 9);
    }
  });

  // Top-Left Stencil Brand Header + Precision Speaker Grille (8x5 micro-perforations!)
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = isWire ? COL.cadBlue : COL.graphite;
  ctx.font = '800 30px "Inter Tight", sans-serif';
  ctx.fillText('T-04', -UW / 2 + 64, -UH / 2 + 54);
  ctx.fillStyle = isWire ? COL.cadBlue : COL.orange;
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('// OP-GRID DSP SYNTHESIZER · REV 2.4', -UW / 2 + 144, -UH / 2 + 55);

  // Speaker grille dot matrix on far left
  for (let gx = 0; gx < 7; gx++) {
    for (let gy = 0; gy < 7; gy++) {
      const dx = -UW / 2 + 72 + gx * 18, dy = -UH / 2 + 114 + gy * 18;
      ctx.beginPath(); ctx.arc(dx, dy, 3.8, 0, Math.PI * 2);
      if (isWire) {
        ctx.strokeStyle = 'rgba(0,119,204,0.45)'; ctx.lineWidth = 1; ctx.stroke();
      } else {
        ctx.fillStyle = '#333840'; ctx.fill();
      }
    }
  }

  // === RECESSED AMBER-ON-BLACK OLED OSCILLOSCOPE DISPLAY (Top-Center-Left!) ===
  const ox = -UW / 2 + 230, oy = -UH / 2 + 94, ow = 490, oh = 210;
  roundRect(ox, oy, ow, oh, 14);
  if (isWire) {
    ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = COL.cadBlue;
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText('OLED · 320×140 DOT MATRIX', ox + 20, oy + 28);
  } else {
    ctx.fillStyle = COL.oledBg; ctx.fill();
    ctx.strokeStyle = '#9BA3AE'; ctx.lineWidth = 3; ctx.stroke();

    // Subtle OLED pixel scan grid
    ctx.strokeStyle = 'rgba(255, 176, 0, 0.08)'; ctx.lineWidth = 1;
    for (let x = ox + 32; x < ox + ow; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, oy + 12); ctx.lineTo(x, oy + oh - 12); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(ox + 16, oy + oh / 2); ctx.lineTo(ox + ow - 16, oy + oh / 2); ctx.stroke();

    // OLED Telemetry HUD Row
    const cutoffHz = Math.round(lerp(680, 6400, knobSweep));
    const resoPct  = Math.round(lerp(24, 82, knobSweep));
    ctx.fillStyle = COL.amber;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`110.0 BPM  ·  CUT ${cutoffHz} HZ  ·  RES ${resoPct}%`, ox + 20, oy + 26);

    // REAL-TIME REACTIVE HARMONIC OSCILLOSCOPE WAVEFORM (morphs smoothly as knob turns!)
    ctx.save();
    ctx.beginPath();
    const pts = 96;
    for (let i = 0; i <= pts; i++) {
      const u = i / pts;
      const wx = ox + 20 + u * (ow - 40);
      const env = Math.sin(u * Math.PI);
      const ph = u * Math.PI * 6 - t * 14.0;
      const baseWave = Math.sin(ph) * 0.65;
      // Higher harmonics & resonant edge blossom directly with knobSweep!
      const harm2 = Math.sin(ph * 2.0) * (0.15 + 0.32 * knobSweep);
      const harm3 = Math.sin(ph * 3.0 + 0.6) * (0.05 + 0.26 * knobSweep);
      const harm5 = Math.sin(ph * 5.0) * (0.14 * knobSweep);
      const amp = (baseWave + harm2 + harm3 + harm5) * 52 * env;
      const wy = oy + oh * 0.56 + amp;
      if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.strokeStyle = COL.amber;
    ctx.shadowColor = 'rgba(255, 176, 0, 0.75)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    // Compact live 12-bar spectrum meter along OLED bottom
    for (let b = 0; b < 12; b++) {
      const v = 0.25 + 0.75 * Math.abs(Math.sin(t * 11 + b * 0.9 + knobSweep * 3)) * (0.4 + 0.6 * knobSweep);
      ctx.fillStyle = b > 8 ? COL.orange : COL.amber;
      ctx.fillRect(ox + 20 + b * 38, oy + oh - 14 - v * 22, 26, v * 22);
    }
  }

  // === 4 COLOR-CODED KNURLED ROTARY ENCODER KNOBS WITH RADIAL LED RINGS (Top-Right!) ===
  const KNOBS = [
    { lbl: 'CUTOFF', col: COL.orange,  val: lerp(0.22, 0.92, knobSweep) },
    { lbl: 'RESO',   col: COL.cadBlue, val: lerp(0.30, 0.84, knobSweep) },
    { lbl: 'DRIVE',  col: COL.graphite,val: lerp(0.45, 0.72, knobSweep) },
    { lbl: 'SPACE',  col: '#94A3B8',   val: 0.52 },
  ];
  KNOBS.forEach((k, i) => {
    const kx = ox + ow + 108 + i * 134;
    const ky = oy + 108;
    const kr = 40;

    if (isWire) {
      ctx.beginPath(); ctx.arc(kx, ky, kr + 12, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,119,204,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 2; ctx.stroke();
    } else {
      // 11 Discrete Radial LED Detent Segments around knob!
      for (let d = 0; d < 11; d++) {
        const ang = lerp(-Math.PI * 1.25, Math.PI * 0.25, d / 10);
        const lx = kx + Math.cos(ang) * (kr + 14);
        const ly = ky + Math.sin(ang) * (kr + 14);
        const lit = (d / 10) <= k.val + 0.02;
        ctx.beginPath(); ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = lit ? (i === 0 ? COL.orange : (i === 1 ? COL.cyan : COL.amber)) : '#B4BCC6';
        ctx.fill();
      }
      // Sculpted physical rotary cap with shadow
      ctx.save();
      ctx.shadowColor = 'rgba(20,26,36,0.28)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fillStyle = k.col; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();

      // White pointer indicator notch rotating through discrete quantized detents!
      const qVal = Math.round(k.val * 10) / 10;
      const pAng = lerp(-Math.PI * 1.25, Math.PI * 0.25, qVal);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(kx + Math.cos(pAng) * 14, ky + Math.sin(pAng) * 14);
      ctx.lineTo(kx + Math.cos(pAng) * (kr - 7), ky + Math.sin(pAng) * (kr - 7));
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = isWire ? COL.cadBlue : COL.graphite;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(k.lbl, kx, ky + kr + 36);
  });

  // === 16-STEP PHYSICAL MECHANICAL KEYCAP SEQUENCER (Bottom Deck!) ===
  const keyW = 68, keyH = 112, keyGap = 10;
  const totalKW = 16 * keyW + 15 * keyGap;
  const startKX = -totalKW / 2;
  const keyY = 66;

  // Recessed dark well behind keys
  roundRect(startKX - 14, keyY - 14, totalKW + 28, keyH + 86, 16);
  if (isWire) {
    ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 1.6; ctx.stroke();
  } else {
    ctx.fillStyle = '#C9CFD7'; ctx.fill();
  }

  for (let i = 0; i < 16; i++) {
    const kx = startKX + i * (keyW + keyGap);
    const isNow = i === stepIdx;
    const isProg = activeStepSet.has(i);
    const pressY = isNow ? 4 : 0;

    if (isWire) {
      roundRect(kx, keyY, keyW, keyH, 9);
      ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 1.5; ctx.stroke();
    } else {
      // Keycap skirt + physical travel
      roundRect(kx, keyY + 5, keyW, keyH, 9);
      ctx.fillStyle = '#8F97A3'; ctx.fill();
      roundRect(kx, keyY + pressY, keyW, keyH, 9);
      ctx.fillStyle = isNow ? COL.orange : (i % 4 === 0 ? '#FFFFFF' : '#F3F5F8');
      ctx.fill();
      ctx.strokeStyle = isNow ? '#FFFFFF' : 'rgba(27,30,35,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();

      // Step number stamped on keycap
      ctx.fillStyle = isNow ? '#FFFFFF' : COL.mute;
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1).padStart(2, '0'), kx + keyW / 2, keyY + pressY + 26);

      // Step LED indicator dot below each keycap!
      const ledY = keyY + keyH + 34;
      ctx.beginPath(); ctx.arc(kx + keyW / 2, ledY, 6, 0, Math.PI * 2);
      if (isNow) {
        ctx.fillStyle = COL.orange;
        ctx.shadowColor = COL.orange; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
      } else if (isProg) {
        ctx.fillStyle = '#FFB000'; ctx.fill();
      } else {
        ctx.fillStyle = '#9EA6B2'; ctx.fill();
      }
    }
  }

  ctx.restore();
}

// =========================================================================
// ACT 1 (0.00 - 5.45 s): CAD Blueprint Wireframe -> Signal-Orange Scan Peel into Brushed Aluminum!
// =========================================================================
function drawAct1BlueprintPeel(t) {
  const peelP = std(seg(t, 3.20, 4.45));
  const scanX = lerp(160, W - 160, peelP);

  // Right side: CAD Engineering Blueprint paper
  ctx.fillStyle = COL.cadBg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0, 119, 204, 0.10)'; ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
  for (let gy = 40; gy < H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

  // CAD Dimension Brackets around unit
  ctx.strokeStyle = COL.cadBlue; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(290, 166); ctx.lineTo(1630, 166);
  ctx.moveTo(290, 152); ctx.lineTo(290, 180);
  ctx.moveTo(1630, 152); ctx.lineTo(1630, 180);
  ctx.stroke();
  ctx.fillStyle = COL.cadBg; ctx.fillRect(W / 2 - 140, 148, 280, 34);
  ctx.fillStyle = COL.cadBlue;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('142.0 MM · CNC ALUMINUM', W / 2, 166);

  // Wireframe hardware drawing
  ctx.save();
  ctx.translate(W / 2, H / 2 + 24);
  drawHardwareUnit(t, 'wire', 0);
  ctx.restore();

  // Left of scanline: Solid Brushed-Aluminum Workbench + Sculpted Hardware Unit!
  if (peelP > 0.005) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, scanX, H); ctx.clip();
    ctx.fillStyle = COL.alu;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = brushPat;
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2 + 24);
    drawHardwareUnit(t, 'solid', 0);
    ctx.restore();

    // Crisp Signal-Orange Scanline Peel Bar!
    if (peelP < 0.99) {
      ctx.fillStyle = COL.orange;
      ctx.fillRect(scanX - 3, 0, 6, H);
      roundRect(scanX + 14, 110, 214, 38, 8);
      ctx.fillStyle = COL.orange; ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('RENDERING CHASSIS', scanX + 121, 130);
    }
  }

  // Industrial Top-Left Spec Stamp
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = peelP > 0.15 ? COL.graphite : COL.cadBlue;
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText('SPEC SHEET // T-04 POCKET DSP · 48 KHZ · 110 BPM', 84, 68);
}

// =========================================================================
// ACT 2 & 3 (5.45 - 18.55 s): Live 16-Step Hardware Sequencer -> 2.08x Macro Rotary Knobs + Live OLED!
// =========================================================================
function drawAct2And3Hardware(t) {
  ctx.fillStyle = COL.alu;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brushPat;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural ruler ticks along workbench top & bottom
  ctx.fillStyle = 'rgba(27,30,35,0.22)';
  for (let x = 60; x < W - 60; x += 30) {
    ctx.fillRect(x, 0, 1.5, x % 150 === 0 ? 16 : 8);
    ctx.fillRect(x, H - (x % 150 === 0 ? 16 : 8), 1.5, x % 150 === 0 ? 16 : 8);
  }

  // Smooth 1.58x Macro Zoom framing the full OLED + all 4 Rotary Knobs cleanly during 12.00..18.55s!
  const zoomP = mech(seg(t, 12.00, 12.85));
  const knobSweep = std(seg(t, 12.80, 17.40));
  const camScale = lerp(1.0, 1.58, zoomP);
  // Exact center of OLED (520..1010) + 4 colored rotary knobs (..1578) -> world x = 1049 = W/2 + 89!
  const targetX = W / 2 + 89;
  const targetY = H / 2 - 72;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camScale, camScale);
  ctx.translate(-lerp(W / 2, targetX, zoomP), -lerp(H / 2, targetY, zoomP));

  ctx.translate(W / 2, H / 2 + 24);
  drawHardwareUnit(t, 'solid', knobSweep);
  ctx.restore();

  // Crisp Technical HUD Overlay Banner top-left
  roundRect(76, 46, 446, 50, 10);
  ctx.fillStyle = COL.graphite; ctx.fill();
  ctx.fillStyle = COL.orange;
  ctx.beginPath(); ctx.arc(104, 71, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(
    zoomP > 0.4 ? 'MACRO // TACTILE ENCODER DETENTS · LIVE DSP' : 'LIVE 16-STEP SEQUENCER · 110.0 BPM SYNC',
    124, 72
  );
}

// =========================================================================
// ACT 4A (18.55 - 21.27 s): Modular DSP Patch-Cable Matrix View!
// =========================================================================
function drawAct4PatchMatrix(t) {
  ctx.fillStyle = COL.alu;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brushPat;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.orange;
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText('MODULAR DSP SIGNAL FLOW // ZERO-LATENCY ROUTING', 110, 88);
  ctx.fillStyle = COL.graphite;
  ctx.font = '800 58px "Inter Tight", sans-serif';
  ctx.fillText('Patch anything in seconds.', 110, 154);

  const NODES = [
    { id: 'OSC-01', sub: 'Analog Saw + Sub', x: 240, y: 540, col: COL.orange },
    { id: 'FLT-24', sub: '24 dB Ladder LPF', x: 720, y: 420, col: COL.cadBlue },
    { id: 'DLY-ST', sub: 'Tape Ping-Pong',   x: 1200,y: 620, col: COL.amber },
    { id: 'OUT-LR', sub: '48 kHz / 32-bit',  x: 1660,y: 500, col: COL.green },
  ];

  // Draw 4 Industrial Aluminum Module Blocks
  NODES.forEach((n) => {
    ctx.save();
    ctx.shadowColor = 'rgba(20,26,36,0.16)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
    roundRect(n.x - 135, n.y - 105, 270, 210, 18);
    ctx.fillStyle = '#F2F4F7'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    // Clip colored top accent stripe neatly inside the rounded card corners
    ctx.save();
    roundRect(n.x - 135, n.y - 105, 270, 210, 18);
    ctx.clip();
    ctx.fillStyle = n.col;
    ctx.fillRect(n.x - 135, n.y - 105, 270, 12);
    ctx.restore();

    roundRect(n.x - 135, n.y - 105, 270, 210, 18);
    ctx.strokeStyle = COL.graphite; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = COL.graphite;
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n.id, n.x, n.y - 24);
    ctx.fillStyle = COL.mute;
    ctx.font = '500 17px "Inter", sans-serif';
    ctx.fillText(n.sub, n.x, n.y + 18);

    // Physical 3.5mm Metallic Jack Sockets (left IN, right OUT)
    [n.x - 80, n.x + 80].forEach((jx) => {
      ctx.beginPath(); ctx.arc(jx, n.y + 68, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#B8BEC6'; ctx.fill();
      ctx.beginPath(); ctx.arc(jx, n.y + 68, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = COL.graphite; ctx.fill();
    });
    ctx.restore();
  });

  // Curved Physical Patch Cables snapping in sequentially (18.80, 19.25, 19.70s!) with glowing signal pulses!
  const CABLES = [
    { a: NODES[0], b: NODES[1], t0: 18.80, col: COL.orange },
    { a: NODES[1], b: NODES[2], t0: 19.25, col: COL.cadBlue },
    { a: NODES[2], b: NODES[3], t0: 19.70, col: COL.graphite },
  ];
  CABLES.forEach((cb) => {
    const p = mech(seg(t, cb.t0, cb.t0 + 0.38));
    if (p <= 0.01) return;
    const x0 = cb.a.x + 80, y0 = cb.a.y + 68;
    const x1 = cb.b.x - 80, y1 = cb.b.y + 68;
    const cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + 170;

    ctx.save();
    ctx.strokeStyle = cb.col;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 40;
    const maxK = Math.floor(steps * p);
    for (let k = 0; k <= maxK; k++) {
      const u = k / steps;
      const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
      const py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Travelling amber DSP signal bead along patched cable!
    if (p >= 0.95) {
      const u = ((t - cb.t0) * 1.4) % 1;
      const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
      const py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = COL.amber; ctx.fill();
    }
    ctx.restore();
  });
}

// =========================================================================
// ACT 4B (21.27 - 24.00 s): BRUSHED ANODIZED-ALUMINUM 4-SCREW INDUSTRIAL NAMEPLATE END CARD!
// =========================================================================
function drawAct4NameplateEnd(t) {
  ctx.fillStyle = COL.alu;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = brushPat;
  ctx.fillRect(0, 0, W, H);

  const p = mech(seg(t, 21.27, 21.85));

  // Recessed Milled Aluminum Nameplate Plaque centered on brushed chassis!
  const pw = 940, ph = 420;
  const px = W / 2 - pw / 2, py = H / 2 - ph / 2;

  ctx.save();
  ctx.globalAlpha = clamp(p * 1.4, 0, 1);
  ctx.shadowColor = 'rgba(20,26,36,0.20)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  roundRect(px, py, pw, ph, 24);
  ctx.fillStyle = '#ECEFF3'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = COL.graphite; ctx.lineWidth = 3; ctx.stroke();

  // 4 Corner Milled Hex Screws on Nameplate
  drawHexScrew(px + 34, py + 34, 10);
  drawHexScrew(px + pw - 34, py + 34, 10);
  drawHexScrew(px + 34, py + ph - 34, 10);
  drawHexScrew(px + pw - 34, py + ph - 34, 10);

  // Safety-Orange Spec Stripe across top
  ctx.fillStyle = COL.orange;
  ctx.fillRect(px + 72, py + 58, (pw - 144) * p, 6);

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.graphite;
  ctx.font = '800 144px "Inter Tight", sans-serif';
  ctx.fillText('T-04', W / 2, H / 2 - 22);

  ctx.fillStyle = COL.mute;
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('POCKET DSP SYNTHESIZER // CNC ALUMINUM', W / 2, H / 2 + 78);

  roundRect(W / 2 - 146, H / 2 + 122, 292, 44, 10);
  ctx.fillStyle = COL.orange; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('t04.audio · REV 2.4', W / 2, H / 2 + 145);
  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (t < 5.45)       drawAct1BlueprintPeel(t);
  else if (t < 18.55) drawAct2And3Hardware(t);
  else if (t < 21.27) drawAct4PatchMatrix(t);
  else                drawAct4NameplateEnd(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
