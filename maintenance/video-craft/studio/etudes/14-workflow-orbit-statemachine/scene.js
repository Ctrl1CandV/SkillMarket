// 14-workflow-orbit-statemachine — Foley prompt collapse -> Linear-style DOF code state machine
// -> GPT-5.5 countable agent action feed + 2.3x badge popout -> illuminated orbit resolution. 1080p @ 60fps, 12.0s.
import { register, ease, bezier, seg, lerp, clamp, frameTime, spring, loadFonts } from '../../../../../video-craft/kit/kit.js';

const W = 1920, H = 1080, FPS = 60, DUR = 12.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-400-normal.woff2', { weight: '400' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-400-normal.woff2', { weight: '400' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const uiDecel = bezier(0.05, 0.7, 0.1, 1);
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const PROMPT_TEXT = 'Verify checkout webhook & deploy v2.4';
const CODE_LINES = [
  'export async function handleCheckoutWebhook(req: Request) {',
  '  const sig = req.headers.get("x-pulse-signature");',
  '  const payload = await req.text();',
  '  if (!verifyHmacSha256(payload, sig, env.WEBHOOK_SECRET)) {',
  '    throw new SignatureMismatchError("invalid_hmac");',
  '  }',
  '  const report = await runRegressionSuite(["checkout", "ledger"]);',
  '  if (report.failed > 0) return rollbackCanary(report.id);',
  '  await promoteCanary({ version: "v2.4", weight: 100 });',
  '  return Response.json({ status: "deployed", errors: 0 });',
  '}',
];

function drawOrbitField(t, ignite = 0, converge = 0) {
  ctx.fillStyle = '#080B10';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2;

  // Ambient teal glow grows on ignition
  const glowR = lerp(380, 680, ignite);
  const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, glowR);
  rg.addColorStop(0, `rgba(45, 212, 191, ${(0.06 + ignite * 0.20).toFixed(3)})`);
  rg.addColorStop(0.55, `rgba(56, 189, 248, ${(0.02 + ignite * 0.07).toFixed(3)})`);
  rg.addColorStop(1, 'rgba(8, 11, 16, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  // Concentric precision orbital rings
  const radii = [180, 290, 415, 550];
  radii.forEach((r, i) => {
    const rr = lerp(r, 95 + i * 28, converge * 0.65);
    ctx.save();
    ctx.strokeStyle = `rgba(148, 163, 184, ${(0.08 + ignite * 0.16).toFixed(3)})`;
    ctx.lineWidth = i === 1 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rr * 1.18, rr * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing satellite packets travelling along orbit
    const count = i + 2;
    for (let k = 0; k < count; k++) {
      const ang = t * (0.55 + i * 0.18) * (i % 2 ? 1 : -1) + (k * Math.PI * 2) / count;
      const px = cx + Math.cos(ang) * rr * 1.18;
      const py = cy + Math.sin(ang) * rr * 0.72;
      // Trail arc
      ctx.strokeStyle = `rgba(45, 212, 191, ${(0.14 + ignite * 0.52).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const step = (i % 2 ? -0.35 : 0.35);
      ctx.ellipse(cx, cy, rr * 1.18, rr * 0.72, 0, ang, ang + step, i % 2 === 1);
      ctx.stroke();

      ctx.fillStyle = ignite > 0.3 ? '#5EEAD4' : '#94A3B8';
      ctx.beginPath();
      ctx.arc(px, py, 3.5 + ignite * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawPointer(x, y, sc = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 32); ctx.lineTo(8, 24); ctx.lineTo(14, 36);
  ctx.lineTo(19, 33); ctx.lineTo(13, 21); ctx.lineTo(24, 20); ctx.closePath();
  ctx.fillStyle = '#0F172A'; ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
}

// ACT 1: 0.00 - 3.00s (Foley typing -> click Run -> prompt collapses into spinning pill -> orbit ignites!)
function drawAct1(t) {
  const tf = frameTime(t, FPS);
  const ignite = seg(t, 2.45, 0.45, uiDecel);
  drawOrbitField(t, ignite, 0);

  // Prompt collapses smoothly into a 112x112 glowing badge at t=2.45..2.85s (Claude Design move!)
  const colP = seg(t, 2.45, 0.34, uiDecel);
  const cw = lerp(880, 112, colP);
  const ch = lerp(224, 112, colP);
  const cr = lerp(24, 28, colP);
  const cx = W / 2 - cw / 2, cy = H / 2 - ch / 2;

  ctx.save();
  ctx.shadowColor = ignite > 0.1 ? 'rgba(45, 212, 191, 0.35)' : 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = lerp(44, 60, ignite);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, cr); ctx.fill();
  ctx.restore();

  // Inner prompt UI fades out cleanly BEFORE card shrinks (clipped to card!)
  const uiA = 1 - seg(t, 2.40, 0.09, ease.in);
  if (uiA > 0.01) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, cr); ctx.clip();
    ctx.globalAlpha = uiA;
    // File attachment chips
    const chips = ['webhook.ts', 'canary.yaml'];
    chips.forEach((chTxt, i) => {
      const bx = cx + 32 + i * 164, by = cy + 28;
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath(); ctx.roundRect(bx, by, 148, 32, 8); ctx.fill();
      ctx.fillStyle = '#475569'; ctx.font = '500 15px "JetBrains Mono"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(chTxt, bx + 14, by + 16);
    });

    // High-speed mechanical typing (~34 chars/s from 0.25s to 1.45s)
    const chars = clamp(Math.floor((tf - 0.22) * 34), 0, PROMPT_TEXT.length);
    const shown = PROMPT_TEXT.slice(0, chars);
    ctx.fillStyle = '#0F172A';
    ctx.font = '500 32px "Inter"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(shown, cx + 34, cy + 106);

    // Crisp caret
    if (chars < PROMPT_TEXT.length || Math.floor(tf * 3) % 2 === 0) {
      const tw = ctx.measureText(shown).width;
      ctx.fillStyle = '#D96B43';
      ctx.fillRect(cx + 36 + tw, cy + 86, 3, 40);
    }

    // Bottom Run button
    const btnX = cx + cw - 156, btnY = cy + ch - 66;
    const pressed = t >= 2.34 && t <= 2.46 ? 0.94 : 1.0;
    ctx.save();
    ctx.translate(btnX + 62, btnY + 22); ctx.scale(pressed, pressed); ctx.translate(-(btnX + 62), -(btnY + 22));
    ctx.fillStyle = '#D96B43';
    ctx.beginPath(); ctx.roundRect(btnX, btnY, 124, 44, 12); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '600 18px "Inter"'; ctx.textAlign = 'center';
    ctx.fillText('▶ Run', btnX + 62, btnY + 23);
    ctx.restore();

    // Left metadata hint
    ctx.fillStyle = '#94A3B8'; ctx.font = '500 16px "JetBrains Mono"'; ctx.textAlign = 'left';
    ctx.fillText('PulseFlow Engine · Production', cx + 34, cy + ch - 43);

    // Cursor glides to Run button (1.60 -> 2.30s)
    const curU = seg(t, 1.55, 0.72, uiDecel);
    const curX = lerp(W / 2 + 460, btnX + 68, curU);
    const curY = lerp(H / 2 + 210, btnY + 26, curU);
    drawPointer(curX, curY, 1.15);
    ctx.restore();
  }

  // Spinning luminous asterisk inside collapsed badge (2.55 -> 3.00s)
  const spinA = seg(t, 2.55, 0.16, uiDecel);
  if (spinA > 0.01) {
    ctx.save();
    ctx.globalAlpha = spinA;
    ctx.translate(W / 2, H / 2);
    ctx.rotate((t - 2.55) * 6.5);
    ctx.strokeStyle = '#D96B43';
    ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ACT 2: 3.00 - 6.80s (Linear-style DOF Code State Machine — blurred TS source + crisp stepping state cards!)
function drawAct2(t) {
  const lt = t - 3.0; // 0.0 -> 3.8s
  ctx.fillStyle = '#07090D';
  ctx.fillRect(0, 0, W, H);

  // Subtle spotlight radial
  const rg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 760);
  rg.addColorStop(0, 'rgba(45, 212, 191, 0.10)');
  rg.addColorStop(1, 'rgba(7, 9, 13, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  // Blurred real code layer drifting slowly upward in background (DOF darkroom!)
  ctx.save();
  ctx.filter = 'blur(2.4px)';
  ctx.font = '400 22px "JetBrains Mono"';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const scrollY = 140 - lt * 48;
  CODE_LINES.forEach((line, i) => {
    const y = scrollY + i * 74;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(94, 234, 212, 0.24)' : 'rgba(148, 163, 184, 0.22)';
    ctx.fillText(line, 180 + (i % 2) * 140, y);
  });
  ctx.filter = 'none';
  ctx.restore();

  // Top-left crisp telemetry eyebrow
  ctx.fillStyle = '#5EEAD4'; ctx.font = '500 18px "JetBrains Mono"'; ctx.textAlign = 'left';
  ctx.fillText('PULSEFLOW  /  EXECUTION TRACE', 80, 68);

  // 4 logic state cards stepping every 0.88s
  const STEPS = [
    { tag: '01 · INGEST',    title: 'PARSE WEBHOOK',       sub: 'POST /v2/hooks/checkout', status: 'RECEIVED',  col: '#38BDF8', t0: 0.00 },
    { tag: '02 · SECURITY',  title: 'VERIFY HMAC-SHA256',  sub: 'Signature matches secret', status: 'VALID',    col: '#34D399', t0: 0.88 },
    { tag: '03 · QUALITY',   title: 'REGRESSION SUITE',    sub: 'checkout + ledger specs',  status: '14/14 OK', col: '#34D399', t0: 1.76 },
    { tag: '04 · RELEASE',   title: 'CANARY ROLLOUT',      sub: 'Promoting v2.4 traffic',   status: 'LIVE 100%', col: '#5EEAD4', t0: 2.64 },
  ];

  let activeIdx = 0;
  for (let i = 0; i < STEPS.length; i++) if (lt >= STEPS[i].t0) activeIdx = i;

  STEPS.forEach((st, i) => {
    const dt = i - activeIdx;
    const stepLocal = lt - STEPS[activeIdx].t0;
    const shift = seg(stepLocal, 0, 0.26, uiDecel);
    // Smooth vertical scroll from previous index to active index
    const visualOffset = (i - (activeIdx - (1 - shift))) * 230;
    const cy = H / 2 + visualOffset;
    if (cy < -200 || cy > H + 200) return;

    const isAct = i === activeIdx;
    const alpha = isAct ? 1.0 : Math.abs(dt) === 1 ? 0.24 : 0.0;
    if (alpha <= 0.02) return;

    const cw = 680, ch = 166;
    const cx = W / 2 - cw / 2;
    const sc = isAct ? lerp(0.95, 1.0, shift) : 0.88;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2, cy); ctx.scale(sc, sc); ctx.translate(-W / 2, -cy);
    if (!isAct) ctx.filter = 'blur(3.2px)';

    // Card surface
    ctx.fillStyle = 'rgba(17, 24, 39, 0.92)';
    ctx.strokeStyle = isAct ? st.col : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isAct ? 2.2 : 1.2;
    ctx.shadowColor = isAct ? 'rgba(45, 212, 191, 0.22)' : 'transparent';
    ctx.shadowBlur = 36;
    ctx.beginPath(); ctx.roundRect(cx, cy - ch / 2, cw, ch, 18); ctx.fill(); ctx.stroke();
    ctx.shadowColor = 'transparent';

    // Tag + Title + Sub
    ctx.fillStyle = st.col; ctx.font = '500 16px "JetBrains Mono"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(st.tag, cx + 34, cy - 42);
    ctx.fillStyle = '#F8FAFC'; ctx.font = '800 36px "Inter Tight"';
    ctx.fillText(st.title, cx + 34, cy + 4);
    ctx.fillStyle = '#94A3B8'; ctx.font = '400 19px "JetBrains Mono"';
    ctx.fillText(st.sub, cx + 34, cy + 48);

    // Right status pill flips bright after 0.28s inside the step!
    const flipP = isAct ? seg(stepLocal, 0.28, 0.22, uiDecel) : (i < activeIdx ? 1 : 0);
    const px = cx + cw - 184, py = cy - 22;
    ctx.fillStyle = flipP > 0.5 ? st.col : 'rgba(51, 65, 85, 0.7)';
    ctx.beginPath(); ctx.roundRect(px, py, 150, 44, 10); ctx.fill();
    ctx.fillStyle = flipP > 0.5 ? '#061014' : '#CBD5E1';
    ctx.font = '700 16px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(flipP > 0.5 ? st.status : 'RUNNING…', px + 75, cy + 1);

    // On step 4 (Canary Rollout), add live bottom progress sweep
    if (i === 3 && isAct) {
      const barU = seg(stepLocal, 0.05, 0.55, ease.inOut);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(cx + 2, cy + ch / 2 - 6, cw - 4, 4);
      ctx.fillStyle = '#5EEAD4';
      ctx.fillRect(cx + 2, cy + ch / 2 - 6, (cw - 4) * barU, 4);
    }
    ctx.filter = 'none';
    ctx.restore();
  });
}

// ACT 3: 6.80 - 10.00s (Bright White Real UI: Countable Agent Action Feed + 2.3x Confirmation Card Popout!)
function drawAct3(t) {
  const lt = t - 6.8; // 0.0 -> 3.2s
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Smooth 2.2x zoom onto bottom deployment card at lt = 1.45 -> 1.95s
  const zoomP = seg(lt, 1.45, 0.45, uiDecel);
  const zoom = lerp(1.0, 2.25, zoomP);
  const fx = lerp(W / 2, W / 2, zoomP);
  const fy = lerp(H / 2, 742, zoomP);

  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-fx, -fy);

  // Clean application window frame
  const wx = 340, wy = 110, ww = 1240, wh = 840;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
  ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 22); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.stroke();

  // Window topbar with macOS dots
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath(); ctx.roundRect(wx, wy, ww, 58, [22, 22, 0, 0]); ctx.fill();
  ['#FF5F56', '#FFBD2E', '#27C93F'].forEach((c, i) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(wx + 32 + i * 24, wy + 29, 7, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#334155'; ctx.font = '600 18px "Inter"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PulseFlow  ·  Production', wx + ww / 2, wy + 29);

  // Countable Agent Action Feed (staggered 0.28s each — GPT-5.5 / Claude Design move!)
  const ACTIONS = [
    { text: 'Verified HMAC signature on checkout webhook', meta: '12 ms',  diff: null },
    { text: 'Ran 14 regression tests across checkout & ledger', meta: '14/14 pass', diff: null },
    { text: 'Updated scripts/router.ts & canary.yaml', meta: null, diff: ['+42', '-11'] },
    { text: 'Promoted v2.4 canary to 100% production traffic', meta: '0 errors', diff: null },
  ];
  ACTIONS.forEach((act, i) => {
    const a = seg(lt, 0.08 + i * 0.26, 0.20, uiDecel);
    if (a <= 0.01) return;
    const ry = wy + 124 + i * 102 + (1 - a) * 18;
    ctx.save();
    ctx.globalAlpha = a * lerp(1.0, 0.35, zoomP);
    // Green rounded check icon
    ctx.fillStyle = '#10B981';
    ctx.beginPath(); ctx.roundRect(wx + 56, ry - 16, 32, 32, 8); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(wx + 65, ry); ctx.lineTo(wx + 71, ry + 6); ctx.lineTo(wx + 80, ry - 6); ctx.stroke();

    ctx.fillStyle = '#0F172A'; ctx.font = '500 24px "Inter"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(act.text, wx + 108, ry);

    if (act.diff) {
      ctx.font = '600 20px "JetBrains Mono"';
      ctx.fillStyle = '#10B981'; ctx.fillText(act.diff[0], wx + 995, ry);
      ctx.fillStyle = '#EF4444'; ctx.fillText(act.diff[1], wx + 1055, ry);
    } else if (act.meta) {
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath(); ctx.roundRect(wx + 990, ry - 18, 160, 36, 18); ctx.fill();
      ctx.fillStyle = '#475569'; ctx.font = '500 16px "JetBrains Mono"'; ctx.textAlign = 'center';
      ctx.fillText(act.meta, wx + 1070, ry);
    }
    // Thin row separator
    ctx.strokeStyle = '#F1F5F9'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(wx + 56, ry + 50); ctx.lineTo(wx + ww - 56, ry + 50); ctx.stroke();
    ctx.restore();
  });

  // Bottom dark deployment confirmation card (Zoom Hero!)
  const cardA = seg(lt, 1.15, 0.25, uiDecel);
  if (cardA > 0.01) {
    const cx = wx + 220, cy = 626, cw = 800, ch = 228;
    ctx.save();
    ctx.globalAlpha = cardA;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 20); ctx.fill();
    ctx.fillStyle = '#94A3B8'; ctx.font = '500 18px "JetBrains Mono"'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('#prod-releases  ·  just now', cx + 36, cy + 44);
    ctx.fillStyle = '#F8FAFC'; ctx.font = '600 28px "Inter"';
    ctx.fillText('Deployed v2.4 cleanly — 0 errors.', cx + 36, cy + 96);

    // Inline @PulseFlow highlight tag
    ctx.fillStyle = '#94A3B8'; ctx.font = '400 22px "Inter"';
    ctx.fillText('Sent via ', cx + 36, cy + 144);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.beginPath(); ctx.roundRect(cx + 128, cy + 126, 152, 36, 8); ctx.fill();
    ctx.fillStyle = '#38BDF8'; ctx.font = '600 21px "JetBrains Mono"';
    ctx.fillText('@PulseFlow', cx + 140, cy + 145);

    // Spring-popping reaction pill (lt >= 1.98s)
    const reactS = lt >= 1.98 ? spring(lt - 1.98, { stiffness: 380, damping: 18 }) : 0;
    if (reactS > 0.01) {
      ctx.save();
      const rx = cx + 36, ry = cy + 188;
      ctx.translate(rx + 68, ry); ctx.scale(reactS, reactS); ctx.translate(-(rx + 68), -ry);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
      ctx.strokeStyle = '#2DD4BF'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(rx, ry - 18, 146, 36, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5EEAD4'; ctx.font = '700 17px "JetBrains Mono"'; ctx.textAlign = 'center';
      ctx.fillText('✓ LIVE · 100%', rx + 73, ry + 1);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

// ACT 4: 10.00 - 12.00s (Orbit convergence + clean brand lockup)
function drawAct4(t) {
  const lt = t - 10.0; // 0.0 -> 2.0s
  const conv = seg(lt, 0.0, 1.1, ease.out);
  drawOrbitField(t, 0.85, conv);

  const aIn = seg(lt, 0.08, 0.45, uiDecel);
  ctx.save();
  ctx.globalAlpha = aIn;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 84px "Inter Tight"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PulseFlow', W / 2, H / 2 - 18);

  ctx.fillStyle = '#5EEAD4';
  ctx.font = 'italic 400 38px "Instrument Serif"';
  ctx.fillText('Zero-drift deployments.', W / 2, H / 2 + 56);
  ctx.restore();
}

function seek(t) {
  if (t < 3.0) drawAct1(t);
  else if (t < 6.8) drawAct2(t);
  else if (t < 10.0) drawAct3(t);
  else drawAct4(t);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek });
seek(0);
