// 17-promo-mobile-app-story — 24.0s @ 60fps (120.0 BPM):
// Mobile App showcase ("Nori" offline voice companion) unifying real interactive smartphone UI + breathing acoustic brand motif:
//   Act 1 (0.0-4.0s):   Breathing acoustic rings -> continuous morph into real titanium smartphone recording live voice
//   Act 2 (4.0-10.5s):  2.15x macro zoom into live phone UI -> voice collapses into 3 staggered cards -> tap expand + check off
//   Act 3 (10.5-16.5s): Smooth horizontal swipe to Weekly Insights bar chart + live readout + Dynamic Island notification
//   Act 4 (16.5-24.0s): 3 real cards detach & fan out into acoustic motif -> 3-beat contrast cuts -> -14 dB drum-drop end card
import { register, bezier, lerp, clamp, rng, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 24.0;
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
  paper: '#F4F1EA',
  ink: '#141518',
  mute: '#767168',
  coral: '#E8563A',
  coralSoft: 'rgba(232, 86, 58, 0.13)',
  forest: '#1A4D3E',
  emerald: '#10B981',
  obsidian: '#101215',
  card: '#FFFFFF',
  border: '#E5E1D8',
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

function drawAcousticRings(cx, cy, t, alpha = 1, maxR = 460, dark = false) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 6; i++) {
    const phase = (i / 6 + t * 0.18) % 1;
    const r = 70 + phase * maxR;
    const a = Math.sin(phase * Math.PI) * (dark ? 0.28 : 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(232, 86, 58, ${a})`
      : (dark ? `rgba(255, 255, 255, ${a * 0.7})` : `rgba(26, 77, 62, ${a * 0.9})`);
    ctx.lineWidth = 2.2 - phase * 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTouchRipple(x, y, p) {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, lerp(10, 44, uiDecel(p)), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(232, 86, 58, ${(1 - p) * 0.28})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(232, 86, 58, ${(1 - p) * 0.75})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 9 * (1 - p * 0.35), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(232, 86, 58, ${(1 - p) * 0.9})`;
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// REUSABLE REAL SMARTPHONE CHASSIS + LIVE INTERACTIVE APP SCREEN
// Phone local coordinate space: centered at (0, 0), width 410, height 846
// Screen area: x=-189..189 (w=378), y=-407..407 (h=814), corner radius 46
// =========================================================================
const PW = 410, PH = 846, SW = 378, SH = 814;

function drawPhoneWithUI(t, opts = {}) {
  const {
    cx = W / 2, cy = H / 2,
    scale = 1,
    morphP = 1, // 0 = circle motif, 1 = full smartphone
    pageSwipe = 0, // 0 = Today/Voice screen, 1 = Weekly Insights screen
    cardsExtracted = 0, // 0 = inside phone, 1 = detached outward
    endMini = false,
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const curW = lerp(144, PW, morphP);
  const curH = lerp(144, PH, morphP);
  const curR = lerp(72, 58, morphP);

  // Realistic soft ambient shadow under phone
  ctx.shadowColor = endMini ? 'rgba(0,0,0,0.55)' : 'rgba(20,21,24,0.22)';
  ctx.shadowBlur = 48 * morphP + 16;
  ctx.shadowOffsetY = 24 * morphP;

  // Outer titanium body with metallic edge bevel
  const bodyGrad = ctx.createLinearGradient(-curW / 2, -curH / 2, curW / 2, curH / 2);
  bodyGrad.addColorStop(0, '#32363E');
  bodyGrad.addColorStop(0.5, '#1B1E23');
  bodyGrad.addColorStop(1, '#2B2F37');
  roundRect(-curW / 2, -curH / 2, curW, curH, curR);
  ctx.fillStyle = morphP < 0.15 ? COL.coral : bodyGrad;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

  // Fine titanium rim highlight
  if (morphP > 0.2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Side hardware buttons (left volume, right power)
    ctx.fillStyle = '#3A3F48';
    roundRect(-curW / 2 - 4, -210, 4, 52, 2); ctx.fill();
    roundRect(-curW / 2 - 4, -142, 4, 52, 2); ctx.fill();
    roundRect(curW / 2, -168, 4, 78, 2); ctx.fill();
  }

  // Screen interior (clipped to exact rounded OLED display)
  const scW = curW - 32 * morphP;
  const scH = curH - 32 * morphP;
  const scR = Math.max(12, curR - 12);

  if (morphP > 0.25) {
    ctx.save();
    roundRect(-scW / 2, -scH / 2, scW, scH, scR);
    ctx.fillStyle = '#FAF8F4';
    ctx.fill();
    ctx.clip();

    const uiAlpha = clamp((morphP - 0.35) / 0.55, 0, 1);
    ctx.globalAlpha = uiAlpha;

    // Status Bar
    ctx.fillStyle = COL.ink;
    ctx.font = '600 14px "Inter", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('9:41', -SW / 2 + 28, -SH / 2 + 26);
    // Battery & offline icon
    ctx.textAlign = 'right';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COL.forest;
    ctx.fillText('OFFLINE ●', SW / 2 - 26, -SH / 2 + 26);

    // === HORIZONTAL PAGE CONTAINER (Page 0: Today/Voice, Page 1: Weekly Insights) ===
    const panX = -pageSwipe * SW;
    ctx.save();
    ctx.translate(panX, 0);

    // --- PAGE 0: TODAY + LIVE VOICE CAPTURE -> 3 STRUCTURED CARDS ---
    drawPhonePageToday(t, cardsExtracted, endMini);

    // --- PAGE 1: WEEKLY INSIGHTS ANALYTICS ---
    ctx.save();
    ctx.translate(SW, 0);
    drawPhonePageInsights(t);
    ctx.restore();

    ctx.restore(); // panX

    // Dynamic Island (expands into sleek notification pill at t=15.05..16.45s!)
    const notifP = uiSpring(seg(t, 15.05, 15.50)) * (1 - uiStd(seg(t, 16.25, 16.55)));
    const diW = lerp(112, 314, clamp(notifP, 0, 1));
    const diH = lerp(30, 52, clamp(notifP, 0, 1));
    roundRect(-diW / 2, -SH / 2 + 12, diW, diH, diH / 2);
    ctx.fillStyle = '#0D0F12';
    ctx.fill();
    if (notifP > 0.35) {
      ctx.save();
      ctx.globalAlpha = clamp((notifP - 0.35) / 0.45, 0, 1);
      ctx.fillStyle = COL.emerald;
      ctx.beginPath(); ctx.arc(-diW / 2 + 24, -SH / 2 + 12 + diH / 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 14px "Inter", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('Deep Focus · 2h Ready', -diW / 2 + 40, -SH / 2 + 12 + diH / 2 + 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('NOW', diW / 2 - 20, -SH / 2 + 12 + diH / 2 + 0.5);
      ctx.restore();
    }

    // Bottom Home Indicator
    roundRect(-64, SH / 2 - 14, 128, 5, 2.5);
    ctx.fillStyle = 'rgba(20,21,24,0.22)';
    ctx.fill();

    ctx.restore(); // screen clip
  }

  ctx.restore();
}

function drawPhonePageToday(t, cardsExtracted, endMini) {
  // App Header inside phone
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.mute;
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('TUESDAY · DEC 1', -SW / 2 + 26, -SH / 2 + 74);
  ctx.fillStyle = COL.ink;
  ctx.font = '800 32px "Inter Tight", sans-serif';
  ctx.fillText('Today', -SW / 2 + 26, -SH / 2 + 108);

  // Subtle top-right Nori badge
  roundRect(SW / 2 - 86, -SH / 2 + 88, 60, 28, 14);
  ctx.fillStyle = COL.coralSoft; ctx.fill();
  ctx.fillStyle = COL.coral;
  ctx.font = '600 13px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Nori', SW / 2 - 56, -SH / 2 + 102.5);

  // Phase A (1.8..4.55s): Active Voice Recording Card + Live 28-bar Waveform + Live Transcript
  const collapseP = endMini ? 1 : uiStd(seg(t, 4.45, 4.78));
  if (collapseP < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - collapseP;
    const vy = -SH / 2 + 150;
    const vh = lerp(290, 64, collapseP);
    roundRect(-SW / 2 + 22, vy, SW - 44, vh, 24);
    ctx.fillStyle = '#14171D'; ctx.fill();

    // Live pulsing red recording dot + timer
    ctx.beginPath(); ctx.arc(-SW / 2 + 48, vy + 32, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = COL.coral; ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const recSec = clamp(t - 1.85, 0, 2.6).toFixed(1);
    ctx.fillText(`LISTENING · 00:0${recSec}s`, -SW / 2 + 64, vy + 33);

    // 28 reactive waveform bars
    const bars = 28;
    for (let i = 0; i < bars; i++) {
      const bx = -SW / 2 + 44 + i * 10.6;
      const env = Math.sin((i / (bars - 1)) * Math.PI);
      const h = 10 + env * 58 * (0.35 + 0.65 * Math.abs(Math.sin(t * 9.5 + i * 0.62)));
      roundRect(bx, vy + 110 - h / 2, 5.5, h, 3);
      ctx.fillStyle = i % 3 === 0 ? COL.coral : '#F4F1EA';
      ctx.fill();
    }

    // Live spoken transcript streaming word-by-word (clean word-boundary wrap)
    const phrase = 'Move design review to 3 PM, ping Kai on icons, block 2h focus.';
    const nChars = Math.floor(clamp(seg(t, 2.05, 4.15), 0, 1) * phrase.length);
    const shown = phrase.slice(0, nChars);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '400 italic 19px "Instrument Serif", Georgia, serif';
    const split = 28;
    ctx.fillText(`"${shown.slice(0, split).trimEnd()}`, -SW / 2 + 42, vy + 194);
    if (shown.length > split) {
      ctx.fillText(`${shown.slice(split).trimStart()}"`, -SW / 2 + 42, vy + 224);
    }
    ctx.restore();
  }

  // Phase B (t >= 4.55s or endMini): 3 Structured Interactive Task Cards (0.15s stagger!)
  if (t >= 4.55 || endMini) {
    const expandP = endMini ? 0 : uiDecel(seg(t, 6.40, 6.80));
    const checkP  = endMini ? 1 : uiDecel(seg(t, 8.20, 8.55));
    const CARDS = [
      { tag: '03:00 PM', title: 'Design Review',   sub: 'Synced offline · 3 guests', acc: COL.coral,   extra: expandP },
      { tag: 'REMINDER', title: 'Ping Kai · Icons',sub: 'Shared folder ready',       acc: COL.forest,  checked: checkP },
      { tag: '2H BLOCK', title: 'Deep Focus',      sub: 'Do Not Disturb active',     acc: '#2563EB',   extra: 0 },
    ];

    let curY = -SH / 2 + 152;
    CARDS.forEach((c, i) => {
      const enterP = endMini ? 1 : uiSpring(seg(t, 4.60 + i * 0.15, 5.08 + i * 0.15));
      if (enterP <= 0.01) return;
      const ch = 104 + (c.extra || 0) * 56;
      const fadeOut = 1 - cardsExtracted;
      if (fadeOut > 0.02) {
        ctx.save();
        ctx.globalAlpha = clamp(enterP * 1.4, 0, 1) * fadeOut;
        const y = curY + (1 - enterP) * 28;

        ctx.shadowColor = 'rgba(20,21,24,0.06)';
        ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
        roundRect(-SW / 2 + 22, y, SW - 44, ch, 20);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = c.extra > 0.3 ? COL.coral : COL.border;
        ctx.lineWidth = c.extra > 0.3 ? 1.8 : 1.2;
        ctx.stroke();

        // Left vertical accent pill
        roundRect(-SW / 2 + 34, y + 18, 5, ch - 36, 3);
        ctx.fillStyle = c.checked > 0.4 ? COL.emerald : c.acc;
        ctx.fill();

        // Card Text
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = c.checked > 0.4 ? COL.emerald : c.acc;
        ctx.fillText(c.tag, -SW / 2 + 52, y + 30);

        ctx.font = '700 21px "Inter Tight", sans-serif';
        ctx.fillStyle = c.checked > 0.4 ? '#9CA3AF' : COL.ink;
        ctx.fillText(c.title, -SW / 2 + 52, y + 58);

        // Animated strikethrough when checked!
        if (c.checked > 0.05) {
          const tw = ctx.measureText(c.title).width;
          ctx.fillStyle = '#9CA3AF';
          ctx.fillRect(-SW / 2 + 52, y + 58, tw * c.checked, 2);
        }

        ctx.font = '400 13px "Inter", sans-serif';
        ctx.fillStyle = COL.mute;
        ctx.fillText(c.sub, -SW / 2 + 52, y + 84);

        // Right Checkbox Circle
        const bx = SW / 2 - 54, by = y + 52;
        ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2);
        if (c.checked > 0.3) {
          ctx.fillStyle = COL.emerald; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '700 14px "Inter", sans-serif';
          ctx.textAlign = 'center'; ctx.fillText('✓', bx, by + 1);
        } else {
          ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 2; ctx.stroke();
        }

        // Expanded detail strip inside Card 0!
        if (c.extra > 0.15) {
          ctx.save();
          ctx.globalAlpha *= clamp((c.extra - 0.15) / 0.55, 0, 1);
          roundRect(-SW / 2 + 50, y + 106, SW - 96, 36, 10);
          ctx.fillStyle = 'rgba(16,185,129,0.12)'; ctx.fill();
          ctx.fillStyle = COL.forest;
          ctx.font = '600 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText('✓ Calendar synced · 0ms offline', -SW / 2 + 64, y + 125);
          ctx.restore();
        }

        ctx.restore();
      }
      curY += ch + 14;
    });

    // Serene calm emblem inside phone once the 3 cards detach outward in Act 4
    if (cardsExtracted > 0.25 && !endMini) {
      ctx.save();
      ctx.globalAlpha = clamp((cardsExtracted - 0.25) / 0.55, 0, 1);
      ctx.beginPath(); ctx.arc(0, 18, 42, 0, Math.PI * 2);
      ctx.fillStyle = COL.coralSoft; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 18, 16, 0, Math.PI * 2);
      ctx.fillStyle = COL.coral; ctx.fill();
      ctx.fillStyle = COL.ink;
      ctx.font = '400 italic 26px "Instrument Serif", Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('All set for today.', 0, 92);
      ctx.fillStyle = COL.mute;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText('3 CARDS ACTIVE · OFFLINE', 0, 122);
      ctx.restore();
    }

    // Touch ripples inside phone during Act 2 interactions!
    if (!endMini) {
      drawTouchRipple(0, -SH / 2 + 206, seg(t, 6.40, 6.95));
      drawTouchRipple(SW / 2 - 54, -SH / 2 + 378, seg(t, 8.20, 8.75));
    }
  }

  // Bottom Mic Pill Dock inside phone
  roundRect(-78, SH / 2 - 92, 156, 52, 26);
  ctx.fillStyle = COL.ink; ctx.fill();
  ctx.beginPath(); ctx.arc(-44, SH / 2 - 66, 7, 0, Math.PI * 2);
  ctx.fillStyle = COL.coral; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 15px "Inter", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Hold to talk', -26, SH / 2 - 65.5);
}

function drawPhonePageInsights(t) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.mute;
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('WEEKLY RHYTHM', -SW / 2 + 26, -SH / 2 + 74);
  ctx.fillStyle = COL.ink;
  ctx.font = '800 32px "Inter Tight", sans-serif';
  ctx.fillText('Insights', -SW / 2 + 26, -SH / 2 + 108);

  // Hero Metric Card inside phone
  const countP = uiDecel(seg(t, 11.40, 13.20));
  const hrs = (countP * 18.4).toFixed(1);
  roundRect(-SW / 2 + 22, -SH / 2 + 148, SW - 44, 156, 22);
  ctx.fillStyle = '#14171D'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('DEEP FOCUS THIS WEEK', -SW / 2 + 44, -SH / 2 + 180);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px "Inter Tight", sans-serif';
  ctx.fillText(`${hrs} hrs`, -SW / 2 + 44, -SH / 2 + 236);
  roundRect(SW / 2 - 118, -SH / 2 + 216, 74, 30, 15);
  ctx.fillStyle = 'rgba(16,185,129,0.22)'; ctx.fill();
  ctx.fillStyle = '#34D399';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('+24%', SW / 2 - 81, -SH / 2 + 231.5);

  // 7-Day Bar Chart Card
  roundRect(-SW / 2 + 22, -SH / 2 + 324, SW - 44, 304, 22);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.strokeStyle = COL.border; ctx.lineWidth = 1.2; ctx.stroke();

  const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const VALS = [0.52, 0.78, 0.65, 0.94, 0.84, 0.42, 0.58];
  const baseY = -SH / 2 + 572;
  DAYS.forEach((d, i) => {
    const bp = uiSpring(seg(t, 11.90 + i * 0.09, 12.55 + i * 0.09));
    const bx = -SW / 2 + 52 + i * 42;
    const bh = VALS[i] * 176 * clamp(bp, 0, 1.08);
    roundRect(bx, baseY - bh, 24, bh, 8);
    ctx.fillStyle = i === 3 ? COL.coral : (i === 4 ? COL.forest : '#D6D1C4');
    ctx.fill();
    ctx.fillStyle = i === 3 ? COL.ink : COL.mute;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(d, bx + 12, baseY + 24);
  });

  // Bottom Privacy Pill
  roundRect(-SW / 2 + 22, -SH / 2 + 650, SW - 44, 72, 18);
  ctx.fillStyle = 'rgba(26, 77, 62, 0.10)'; ctx.fill();
  ctx.fillStyle = COL.forest;
  ctx.font = '600 15px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('● 100% On-Device Speech', -SW / 2 + 44, -SH / 2 + 686);
}

// Detached floating 2.5D cards fanning around the phone in Act 4 (16.5-19.5s)
function drawFloatingDetachedCards(t, fanP) {
  if (fanP <= 0.01) return;
  const CARDS = [
    { x: -490, y: -190, rot: -0.07, tag: '03:00 PM', title: 'Design Review',   acc: COL.coral },
    { x:  490, y: -110, rot:  0.06, tag: 'COMPLETED',title: 'Ping Kai · Icons',acc: COL.emerald },
    { x: -450, y:  180, rot:  0.05, tag: '2H BLOCK', title: 'Deep Focus',      acc: '#2563EB' },
  ];
  CARDS.forEach((c, i) => {
    const p = uiSpring(clamp((fanP - i * 0.08) / 0.72, 0, 1));
    if (p <= 0.01) return;
    const px = W / 2 + c.x * p;
    const py = H / 2 + c.y * p;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(c.rot * p);
    ctx.scale(lerp(0.55, 1.0, p), lerp(0.55, 1.0, p));
    ctx.globalAlpha = clamp(p * 1.4, 0, 1);

    ctx.shadowColor = 'rgba(20,21,24,0.16)';
    ctx.shadowBlur = 32; ctx.shadowOffsetY = 14;
    roundRect(-185, -62, 370, 124, 22);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = COL.border; ctx.lineWidth = 1.5; ctx.stroke();

    roundRect(-165, -40, 6, 80, 3);
    ctx.fillStyle = c.acc; ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = c.acc;
    ctx.fillText(c.tag, -142, -20);
    ctx.font = '700 28px "Inter Tight", sans-serif';
    ctx.fillStyle = COL.ink;
    ctx.fillText(c.title, -142, 18);
    ctx.restore();
  });
}

// =========================================================================
// MASTER TIMELINE RENDERER (0.00 - 24.00 s)
// =========================================================================
function render(t) {
  ctx.clearRect(0, 0, W, H);

  if (t < 19.50) {
    // Warm editorial studio backdrop
    ctx.fillStyle = COL.paper;
    ctx.fillRect(0, 0, W, H);

    // Subtle backdrop dim during 2.15x macro zoom (4.0..10.5s) to heighten phone UI pop!
    const zoomIn  = uiDecel(seg(t, 4.00, 4.85));
    const zoomOut = uiDecel(seg(t, 10.45, 11.20));
    const zoomAmt = clamp(zoomIn - zoomOut, 0, 1);

    if (zoomAmt > 0.01) {
      ctx.fillStyle = `rgba(20, 21, 24, ${0.14 * zoomAmt})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Act 1 opening acoustic motif (fades out during zoom, returns at 16.5s!)
    const introRingA = 1 - seg(t, 1.85, 2.60);
    const outroRingA = uiDecel(seg(t, 16.55, 17.40));
    drawAcousticRings(W / 2, H / 2, t, Math.max(introRingA, outroRingA), 500, false);

    // Act 1 opening typography (0.00..1.55s)
    if (t < 1.65) {
      const a = uiDecel(seg(t, 0.0, 0.45)) * (1 - seg(t, 1.35, 1.65));
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = COL.ink;
      ctx.font = '400 italic 86px "Instrument Serif", Georgia, serif';
      ctx.fillText('Speak once.', W / 2, H / 2 - 196);
      ctx.font = '800 58px "Inter Tight", sans-serif';
      ctx.fillText('Your day falls into place.', W / 2, H / 2 + 196);
      ctx.restore();
    }

    // Continuous morph: acoustic dot -> smartphone (1.50..2.20s)
    const morphP = uiSpring(seg(t, 1.50, 2.25));

    // Phone position & scale across Acts 1-4:
    //   Act 1 (0..4.0):   centered, scale 1.0
    //   Act 2 (4.0..10.5): 2.12x macro zoom focused right on the 3 interactive task cards!
    //   Act 3 (10.5..16.5): shifts smoothly left (x=660) at scale 1.05, page swipes to Insights, right side shows clean callout!
    //   Act 4 (16.5..19.5): returns to center (x=960) at scale 0.92 while 3 cards fan out!
    const toInsights = uiDecel(seg(t, 10.55, 11.35));
    const backCenter = uiDecel(seg(t, 16.50, 17.30));
    const inAct3 = clamp(toInsights - backCenter, 0, 1);
    const pageSwipe = uiStd(seg(t, 10.60, 11.05)) * (1 - uiStd(seg(t, 16.45, 16.85)));
    const fanP = uiDecel(seg(t, 16.55, 17.45));

    const phoneX = lerp(W / 2, 650, inAct3);
    // During 2.12x macro zoom, shift phone down slightly so upper-mid cards sit dead center of 1080p viewport!
    const phoneY = lerp(H / 2, H / 2 + 128, zoomAmt);
    const phoneScale = lerp(1.0, 2.12, zoomAmt) * lerp(1.0, 1.06, inAct3) * lerp(1.0, 0.92, fanP);

    // Subtle floating callout beside phone in Act 3 (11.3..16.4s, generous right whitespace!)
    if (inAct3 > 0.02) {
      ctx.save();
      ctx.globalAlpha = inAct3;
      const rx = 1040, ry = 350;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = COL.coral;
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('LOCAL INTELLIGENCE · ZERO CLOUD', rx, ry);
      ctx.fillStyle = COL.ink;
      ctx.font = '400 italic 76px "Instrument Serif", Georgia, serif';
      ctx.fillText('Private by physics.', rx, ry + 78);
      ctx.fillStyle = COL.mute;
      ctx.font = '400 24px "Inter", sans-serif';
      ctx.fillText('Every voice note transcribes and schedules', rx, ry + 154);
      ctx.fillText('directly on your device in under 40 ms.', rx, ry + 190);

      // Metric chips
      const chips = ['40 ms Latency', 'Offline First', 'Zero Trackers'];
      chips.forEach((lbl, i) => {
        const cx = rx + i * 214, cy = ry + 266;
        roundRect(cx, cy, 196, 48, 24);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = COL.border; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = COL.forest;
        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`● ${lbl}`, cx + 98, cy + 24.5);
      });
      ctx.restore();
    }

    // Detached 2.5D cards behind/beside phone in Act 4
    drawFloatingDetachedCards(t, fanP);

    // Draw the real smartphone!
    drawPhoneWithUI(t, {
      cx: phoneX, cy: phoneY,
      scale: phoneScale,
      morphP: clamp(morphP, 0, 1),
      pageSwipe,
      cardsExtracted: fanP,
    });

    // Subtle contextual top-left label during Act 2 macro zoom (outside phone bezel, never overlapping!)
    if (zoomAmt > 0.25) {
      ctx.save();
      ctx.globalAlpha = clamp((zoomAmt - 0.25) / 0.5, 0, 1);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = COL.coral;
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('VOICE → STRUCTURED PLAN', 92, 120);
      ctx.fillStyle = COL.ink;
      ctx.font = '400 italic 54px "Instrument Serif", Georgia, serif';
      ctx.fillText('Tap once.', 92, 180);
      ctx.fillText('Done.', 92, 236);
      ctx.restore();
    }
  } else if (t < 21.00) {
    // 19.50-21.00s: 3 x 0.50s high-contrast kinetic summary cuts!
    const CUTS = [
      { bg: COL.coral,    fg: '#FFFFFF', word: 'CAPTURE.',  sub: 'VOICE IN · 40 MS' },
      { bg: COL.forest,   fg: '#F4F1EA', word: 'ORGANIZE.', sub: 'CARDS · CALENDAR · FOCUS' },
      { bg: COL.obsidian, fg: '#FFFFFF', word: 'STAY CALM.',sub: '100% ON-DEVICE' },
    ];
    const idx = Math.min(2, Math.floor((t - 19.50) / 0.50));
    const loc = ((t - 19.50) - idx * 0.50) / 0.50;
    const c = CUTS[idx];
    const sc = lerp(1.08, 1.0, uiDecel(clamp(loc / 0.35, 0, 1)));
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.fg;
    ctx.font = '800 196px "Inter Tight", sans-serif';
    ctx.fillText(c.word, 0, -24);
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(c.sub, 0, 114);
    ctx.restore();
  } else {
    // 21.00-24.00s: SUDDEN -14 dB DRUM-DROP OBSIDIAN END CARD (mini real phone + brand lockup!)
    ctx.fillStyle = COL.obsidian;
    ctx.fillRect(0, 0, W, H);
    const p = uiDecel(seg(t, 21.00, 21.70));
    drawAcousticRings(660, H / 2, t, 0.55 * p, 340, true);

    // Crisp miniature smartphone on the left carrying the real Nori Today screen
    drawPhoneWithUI(t, {
      cx: 660, cy: H / 2 + (1 - p) * 34,
      scale: 0.72,
      morphP: 1,
      pageSwipe: 0,
      cardsExtracted: 0,
      endMini: true,
    });

    // Clean brand typography lockup on the right
    ctx.save();
    ctx.globalAlpha = clamp(p * 1.3, 0, 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.coral;
    ctx.fillRect(960, 412, 86 * p, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 132px "Inter Tight", sans-serif';
    ctx.fillText('NORI', 960, 494);
    ctx.fillStyle = 'rgba(244,241,234,0.76)';
    ctx.font = '400 italic 42px "Instrument Serif", Georgia, serif';
    ctx.fillText('Offline voice companion.', 960, 580);
    ctx.fillStyle = COL.coral;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('nori.app · iOS', 960, 650);
    ctx.restore();
  }
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
