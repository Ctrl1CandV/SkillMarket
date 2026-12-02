// Dual-skin craft reference: fixed spatial anchor + continuous parameter sweeping across a critical threshold.
// Switch via ?skin=ivory (default) or ?skin=blueprint — zero slide-deck shell, bottom 150px clear for captions.
import { register, lerp, ease, span } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 30, DUR = 7.0;
const SKIN = new URLSearchParams(location.search).get('skin') === 'blueprint' ? 'blueprint' : 'ivory';
const PAL = SKIN === 'blueprint'
  ? { bg: '#EFF5FC', grid: 'rgba(0,95,180,0.12)', ink: '#0E2A47', semA: '#0066CC', semB: '#E54826' }
  : { bg: '#FBF9F4', grid: 'rgba(20,24,32,0.08)', ink: '#141820', semA: '#1D4ED8', semB: '#D9532F' };
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

function seek(t) {
  ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);

  // Fixed spatial reference grid (stays anchored throughout the entire shot)
  ctx.strokeStyle = PAL.grid; ctx.lineWidth = 1.5;
  for (let x = 120; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 80); ctx.lineTo(x, H - 180); ctx.stroke(); }
  for (let y = 120; y < H - 160; y += 80) { ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(W - 80, y); ctx.stroke(); }

  // Fixed critical threshold line at x = 960
  const cx = 960, cy = 490;
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, 130); ctx.lineTo(cx, 850); ctx.stroke();
  ctx.setLineDash([]);

  // Continuous single control parameter p in [0.2 .. 1.6], crossing critical threshold p = 1.0
  const param = lerp(0.2, 1.6, span(t, 0.6, 6.0, ease.inOut));
  const crossed = param >= 1.0;

  ctx.beginPath();
  ctx.arc(cx - 260 + param * 260, cy, 180, 0, Math.PI * 2);
  ctx.fillStyle = crossed ? 'rgba(229,72,38,0.16)' : 'rgba(29,78,216,0.14)';
  ctx.fill();
  ctx.strokeStyle = crossed ? PAL.semB : PAL.semA;
  ctx.lineWidth = 5; ctx.stroke();

  // Live quantitative indicator (bottom 150px stays completely clear for burned-in captions)
  ctx.fillStyle = crossed ? PAL.semB : PAL.semA;
  ctx.font = '700 32px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`p = ${param.toFixed(2)}  ${crossed ? '→ THRESHOLD CROSSED' : '→ CONTINUOUS SWEEP'}`, 140, 140);
}

register({ width: W, height: H, fps: FPS, duration: DUR, seek });
seek(0);
