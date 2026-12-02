// Dual-skin craft reference: identical 6s macro-evidence + high-key end-card timing in two distinct material skins.
// Switch via ?skin=swiss (default) or ?skin=industrial — borrow the camera/timing mechanics, never copy product or palette.
import { register, lerp, ease, span, uiMotion, macroFocus, frameTime } from '../../../kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 6.0;
const SKIN = new URLSearchParams(location.search).get('skin') === 'industrial' ? 'industrial' : 'swiss';
const SKINS = {
  swiss:      { bg: '#FFFFFF', panel: '#FFFFFF', ink: '#0A0A0A', accent: '#0044FF', hi: '#FFD600', rule: '#0A0A0A', radius: 0 },
  industrial: { bg: '#E2E5E9', panel: '#EEF1F4', ink: '#1B1E23', accent: '#FF5500', hi: '#0077CC', rule: '#8E96A2', radius: 18 },
};
const S = SKINS[SKIN];
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (r <= 0) { ctx.rect(x, y, w, h); return; }
  ctx.roundRect(x, y, w, h, r);
}

function drawWorkspace(t) {
  const ft = frameTime(t, FPS);
  const val = lerp(24, 96, span(t, 1.4, 3.5, uiMotion.std));
  const valInt = Math.round(lerp(24, 96, span(ft, 1.4, 3.5, uiMotion.std)));

  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, W, H);

  // Macro 1.85x focus onto the focal control + reactive readout during 0.9..4.1s
  const zoomP = span(t, 0.9, 1.5, ease.inOut);
  ctx.save();
  macroFocus(ctx, W, H, 1140, 560, 1.85, zoomP);

  rrect(220, 180, 1480, 720, S.radius);
  ctx.fillStyle = S.panel; ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = SKIN === 'swiss' ? 3 : 2; ctx.stroke();

  // Context column (recedes naturally as camera dives right)
  ctx.fillStyle = S.ink;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(SKIN === 'swiss' ? 'SPECIMEN 01' : 'CHASSIS // 02', 280, 290);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 1 ? S.hi : 'rgba(10,10,10,0.08)';
    ctx.fillRect(280, 350 + i * 95, 420, 62);
  }

  // Focal interactive control + live reactive bars
  rrect(790, 280, 780, 540, S.radius);
  ctx.fillStyle = SKIN === 'swiss' ? '#F6F7FA' : '#181C22';
  ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = SKIN === 'swiss' ? S.ink : '#FFB000';
  ctx.font = '700 64px ui-monospace, monospace';
  ctx.fillText(`${valInt}%`, 840, 390);

  for (let b = 0; b < 8; b++) {
    const bh = 40 + ((b + 1) / 8) * (val * 2.1);
    ctx.fillStyle = b >= 6 ? S.accent : (SKIN === 'swiss' ? S.ink : '#FFB000');
    ctx.fillRect(840 + b * 84, 650 - bh, 56, bh);
  }

  const sx = 840, sw = 660, sy = 735;
  ctx.fillStyle = 'rgba(128,128,128,0.35)';
  ctx.fillRect(sx, sy - 6, sw, 12);
  const tx = sx + sw * ((val - 24) / 72);
  ctx.fillStyle = S.accent;
  ctx.fillRect(sx, sy - 6, tx - sx, 12);
  ctx.beginPath(); ctx.arc(tx, sy, 18, 0, Math.PI * 2);
  ctx.fillStyle = S.accent; ctx.fill();
  ctx.restore();
}

function drawHighKeyEnd(t) {
  const p = span(t, 4.2, 4.7, uiMotion.decel);
  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = p;
  rrect(W / 2 - 440, H / 2 - 180, 880, 360, S.radius);
  ctx.fillStyle = S.panel; ctx.fill();
  ctx.strokeStyle = S.rule; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = S.accent;
  ctx.fillRect(W / 2 - 440, H / 2 - 180, 880 * p, 10);
  ctx.fillStyle = S.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 104px system-ui, sans-serif';
  ctx.fillText(SKIN === 'swiss' ? 'WORDMARK' : 'SERIES-B', W / 2, H / 2 - 12);
  ctx.font = '600 22px ui-monospace, monospace';
  ctx.fillText('HIGH-KEY LOCKUP · MATERIAL CONSISTENT', W / 2, H / 2 + 82);
  ctx.restore();
}

function seek(t) {
  if (t < 4.2) drawWorkspace(t);
  else drawHighKeyEnd(t);
}

register({ width: W, height: H, fps: FPS, duration: DUR, seek });
seek(0);
