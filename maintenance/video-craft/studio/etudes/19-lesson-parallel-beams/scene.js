// 19-lesson-parallel-beams — 24.0s @ 60fps: Hardcore CS Lesson ("CPU Instruction Pipeline")
// Combines M16 (counterexample-first serial bottleneck + branch-hazard bubble) + M01 (persistent 4-stage rack)
// + M10 (darkroom DOF assembly state machine) + M11 (parallel luminous sine ribbons) + M08 (frontend HUD/Gantt).
import { register, bezier, lerp, clamp, loadFonts } from '../../../../../video-craft/kit/kit.js';
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

const W = 1920, H = 1080, FPS = 60, DUR = 24.0;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Inter Tight', F + 'inter-tight-latin-700-normal.woff2', { weight: '700' }],
  ['Inter Tight', F + 'inter-tight-latin-800-normal.woff2', { weight: '800' }],
  ['Inter', F + 'inter-latin-500-normal.woff2', { weight: '500' }],
  ['Inter', F + 'inter-latin-600-normal.woff2', { weight: '600' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const ZH = '"Inter Tight", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const ZH_BODY = '"Inter", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const MONO = '"JetBrains Mono", "Consolas", monospace';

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
  bg: '#070A10',
  panel: '#0E141F',
  border: 'rgba(148, 163, 184, 0.16)',
  ink: '#F1F5F9',
  mute: '#8494AB',
  cyan: '#38BDF8',
  emerald: '#34D399',
  amber: '#F59E0B',
  coral: '#F43F5E',
  violet: '#A78BFA',
};

const STAGES = [
  { code: 'IF', zh: '取指', x: 560 },
  { code: 'ID', zh: '译码', x: 840 },
  { code: 'EX', zh: '执行', x: 1120 },
  { code: 'WB', zh: '写回', x: 1400 },
];

const INSTRS = [
  { id: 'I1', asm: 'LOAD  R1, [A]',     col: COL.cyan },
  { id: 'I2', asm: 'ADD   R2, R1, #4',  col: COL.emerald },
  { id: 'I3', asm: 'MUL   R3, R2, R0',  col: COL.violet },
  { id: 'I4', asm: 'STORE [B], R3',     col: COL.amber },
];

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

// Persistent architectural dot grid + header HUD
function drawBaseStage(t, modeLabel, modeCol, cycleVal, utilPct) {
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid dots
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  for (let gx = 60; gx < W; gx += 48) {
    for (let gy = 110; gy < H - 40; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Top Header Bar (Fixed Reference Layer M08)
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = modeCol;
  ctx.font = `600 16px ${MONO}`;
  ctx.fillText(`CPU PIPELINE · ${modeLabel}`, 88, 66);

  // Top-right persistent numeric telemetry (Cycles + Hardware Utilization)
  const rx = W - 88;
  roundRect(rx - 440, 38, 204, 56, 12);
  ctx.fillStyle = COL.panel; ctx.fill();
  ctx.strokeStyle = COL.border; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = COL.mute;
  ctx.font = `500 13px ${MONO}`;
  ctx.fillText('CLOCK CYCLES', rx - 420, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 24px ${MONO}`;
  ctx.fillText(`${String(cycleVal).padStart(2, '0')} 拍`, rx - 420, 80);

  roundRect(rx - 216, 38, 216, 56, 12);
  ctx.fillStyle = COL.panel; ctx.fill();
  ctx.strokeStyle = utilPct >= 80 ? 'rgba(52,211,153,0.45)' : 'rgba(244,63,94,0.42)';
  ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = COL.mute;
  ctx.font = `500 13px ${MONO}`;
  ctx.fillText('HARDWARE ACTIVE', rx - 196, 56);
  ctx.fillStyle = utilPct >= 80 ? COL.emerald : COL.coral;
  ctx.font = `700 24px ${MONO}`;
  ctx.fillText(`${utilPct}%`, rx - 196, 80);
}

// Persistent 4-station horizontal pipeline rack (M01 fixed reference layer!)
function drawPipelineRack(yCenter, activeMap, hazardStage = -1) {
  // Connecting horizontal bus spine
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(STAGES[0].x, yCenter);
  ctx.lineTo(STAGES[3].x, yCenter);
  ctx.stroke();

  STAGES.forEach((st, idx) => {
    const act = activeMap[idx]; // null or { id, col }
    const isHaz = hazardStage === idx;
    const w = 188, h = 128;
    const x = st.x - w / 2, y = yCenter - h / 2;

    ctx.save();
    if (act || isHaz) {
      ctx.shadowColor = isHaz ? 'rgba(244,63,94,0.48)' : `${act.col}66`;
      ctx.shadowBlur = 28;
    }
    roundRect(x, y, w, h, 18);
    ctx.fillStyle = isHaz ? 'rgba(244,63,94,0.18)' : (act ? '#121C2D' : '#0B1019');
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = isHaz ? COL.coral : (act ? act.col : 'rgba(148,163,184,0.18)');
    ctx.lineWidth = (act || isHaz) ? 2.4 : 1.2;
    ctx.stroke();

    // Stage badge top
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 16px ${MONO}`;
    ctx.fillStyle = isHaz ? COL.coral : (act ? act.col : COL.mute);
    ctx.fillText(`${st.code} · ${st.zh}`, st.x, y + 32);

    // Status inside station
    if (isHaz) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 26px ${ZH}`;
      ctx.fillText('BUBBLE', st.x, y + 74);
      ctx.fillStyle = COL.coral;
      ctx.font = `600 13px ${MONO}`;
      ctx.fillText('BRANCH FLUSH', st.x, y + 104);
    } else if (act) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 32px ${MONO}`;
      ctx.fillText(act.id, st.x, y + 74);
      ctx.fillStyle = act.col;
      ctx.font = `600 13px ${MONO}`;
      ctx.fillText('● ACTIVE', st.x, y + 104);
    } else {
      ctx.fillStyle = 'rgba(148,163,184,0.30)';
      ctx.font = `600 22px ${MONO}`;
      ctx.fillText('IDLE', st.x, y + 78);
    }
    ctx.restore();
  });
}

// =========================================================================
// ACT 1 (0.00 - 6.00 s): Counterexample First — Serial Execution (16 Cycles, 75% Idle!)
// =========================================================================
function drawAct1Serial(t) {
  // 16 cycles run from 0.35s to 5.63s (0.33s per cycle)
  const rawC = clamp((t - 0.35) / 0.33, 0, 16);
  const curCycle = Math.min(16, Math.floor(rawC) + (t >= 0.35 ? 1 : 0));
  const cIdx = clamp(Math.floor(rawC), 0, 15);
  const activeInstr = Math.floor(cIdx / 4);
  const activeStage = cIdx % 4;
  const activeMap = [null, null, null, null];
  if (t >= 0.35) activeMap[activeStage] = INSTRS[activeInstr];

  drawBaseStage(t, '反例：传统串行执行', COL.coral, curCycle, 25);

  // Clear thesis headline
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 48px ${ZH}`;
  ctx.fillText('一次只跑 1 条指令：3/4 硬件永远在干等', 88, 158);
  ctx.fillStyle = COL.mute;
  ctx.font = `400 22px ${ZH_BODY}`;
  ctx.fillText('必须等 I1 走完全部 4 个站点，I2 才能进入取指（IF）', 88, 206);

  // Fixed 4-station rack at y=400
  drawPipelineRack(392, activeMap);

  // Subtle single glowing packet crawling slowly inside active station
  if (t >= 0.35) {
    const st = STAGES[activeStage];
    const sub = rawC - Math.floor(rawC);
    const pulse = 1 + 0.14 * Math.sin(sub * Math.PI);
    ctx.save();
    ctx.beginPath(); ctx.arc(st.x, 286, 12 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = INSTRS[activeInstr].col; ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(INSTRS[activeInstr].asm, st.x, 256);
    ctx.restore();
  }

  // Live Serial Gantt Chart (bottom half: 16 painful flat blocks!)
  const gx = 160, gy = 560, gw = 1600, cellW = gw / 16, rowH = 74;
  ctx.fillStyle = COL.mute;
  ctx.font = `500 14px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('SERIAL TIMELINE · 16 CLOCK CYCLES', gx, gy - 24);

  for (let c = 0; c < 16; c++) {
    ctx.fillStyle = c === cIdx && t >= 0.35 ? '#FFFFFF' : 'rgba(148,163,184,0.38)';
    ctx.font = `500 13px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`T${c + 1}`, gx + c * cellW + cellW / 2, gy + 4 * rowH + 22);
    ctx.fillStyle = 'rgba(148,163,184,0.08)';
    ctx.fillRect(gx + c * cellW, gy, 1, 4 * rowH);
  }

  INSTRS.forEach((ins, r) => {
    const y = gy + r * rowH;
    ctx.fillStyle = ins.col;
    ctx.font = `700 18px ${MONO}`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(ins.id, gx - 24, y + rowH / 2);

    for (let s = 0; s < 4; s++) {
      const cyc = r * 4 + s;
      if (cyc < rawC) {
        const fillP = clamp(rawC - cyc, 0, 1);
        roundRect(gx + cyc * cellW + 4, y + 12, (cellW - 8) * fillP, rowH - 24, 8);
        ctx.fillStyle = `${ins.col}44`; ctx.fill();
        ctx.strokeStyle = ins.col; ctx.lineWidth = 1.6; ctx.stroke();
        if (fillP > 0.6) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 14px ${MONO}`;
          ctx.textAlign = 'center';
          ctx.fillText(STAGES[s].code, gx + cyc * cellW + cellW / 2, y + rowH / 2);
        }
      }
    }
  });

  // 5.55s: Coral bottleneck callout pill pops in!
  const warnP = uiSpring(seg(t, 5.45, 5.90));
  if (warnP > 0.01) {
    ctx.save();
    ctx.translate(W / 2, 964);
    ctx.scale(warnP, warnP);
    roundRect(-270, -30, 540, 60, 30);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)'; ctx.fill();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FFE4E6';
    ctx.font = `700 22px ${ZH}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('耗时 16 拍 · 75% 硬件长期空转', 0, 1);
    ctx.restore();
  }
}

// =========================================================================
// ACT 2 (6.00 - 9.00 s): Dark-Room DOF Assembly Code State Machine Transition (M10)
// =========================================================================
function drawAct2CodeAlign(t) {
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);

  // Background DOF-blurred darkroom RISC assembly stream (Linear Code Intelligence style!)
  ctx.save();
  ctx.filter = 'blur(5.5px)';
  ctx.font = `500 26px ${MONO}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const BG_CODE = [
    '0x0040  LOAD   R1, [0x10A0]   ; fetch pixel stride',
    '0x0044  ADD    R2, R1, #4     ; offset kernel index',
    '0x0048  MUL    R3, R2, R0     ; scale matrix weight',
    '0x004C  STORE  [0x10B0], R3   ; commit register bus',
    '0x0050  BNE    R3, ZERO, L1   ; branch predictor check',
    '0x0054  LOAD   R4, [0x10C0]   ; prefetch next lane',
    '0x0058  XOR    R5, R4, R1     ; checksum pipeline',
    '0x005C  RET    R5             ; writeback complete',
  ];
  BG_CODE.forEach((line, i) => {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.22)';
    ctx.fillText(line, 110, 160 + i * 116);
  });
  ctx.restore();

  // Soft center vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 920);
  vg.addColorStop(0, 'rgba(7,10,16,0.35)');
  vg.addColorStop(1, 'rgba(7,10,16,0.92)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Foreground razor-sharp state-machine transition cards!
  const headP = uiDecel(seg(t, 6.00, 6.55));
  ctx.save();
  ctx.globalAlpha = headP;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.cyan;
  ctx.font = `600 18px ${MONO}`;
  ctx.fillText('KEY INSIGHT · 重排时间维度', W / 2, 152);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 58px ${ZH}`;
  ctx.fillText('把串行排队，折成错拍流水线', W / 2, 226);
  ctx.restore();

  // 4 glowing instruction cards enter staggered, then slide left toward input anchor (8.10..8.95s)!
  const slideLeft = uiStd(seg(t, 8.10, 8.95));
  INSTRS.forEach((ins, i) => {
    const enterP = uiSpring(seg(t, 6.65 + i * 0.22, 7.20 + i * 0.22));
    if (enterP <= 0.01) return;
    const cx = lerp(W / 2 + (i - 1.5) * 44, 240, slideLeft);
    const cy = lerp(380 + i * 142, 310 + i * 136, slideLeft);
    const cw = lerp(640, 260, slideLeft);
    const ch = 92;

    ctx.save();
    ctx.globalAlpha = clamp(enterP * 1.4, 0, 1);
    ctx.shadowColor = `${ins.col}44`;
    ctx.shadowBlur = 24;
    roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 18);
    ctx.fillStyle = '#0F1726'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ins.col; ctx.lineWidth = 2; ctx.stroke();

    // Left glowing pill badge
    roundRect(cx - cw / 2 + 16, cy - 24, 62, 48, 12);
    ctx.fillStyle = `${ins.col}26`; ctx.fill();
    ctx.fillStyle = ins.col;
    ctx.font = `700 22px ${MONO}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ins.id, cx - cw / 2 + 47, cy + 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${slideLeft > 0.5 ? 16 : 24}px ${MONO}`;
    ctx.fillText(slideLeft > 0.6 ? ins.asm.split(' ')[0] : ins.asm, cx - cw / 2 + 96, cy + 1);

    // Offset badge on right before sliding left
    if (slideLeft < 0.45) {
      ctx.save();
      ctx.globalAlpha = 1 - slideLeft * 2.2;
      ctx.textAlign = 'right';
      ctx.fillStyle = COL.emerald;
      ctx.font = `600 17px ${MONO}`;
      ctx.fillText(`LAUNCH AT T+${i + 1}`, cx + cw / 2 - 28, cy + 1);
      ctx.restore();
    }
    ctx.restore();
  });
}

// =========================================================================
// ACT 3 (9.00 - 17.50 s): Parallel Luminous Sine Ribbons (M11) + Branch-Hazard Bubble (M16)
// =========================================================================
function drawParallelRibbon(x0, y0, x1, y1, col, progress, phase, t, dim = false) {
  if (progress <= 0.01) return;
  const steps = 80;
  const maxStep = Math.floor(steps * clamp(progress, 0, 1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Outer wide soft aura + crisp luminous core ribbon (Gemini Deep Think signature!)
  [
    { lw: 16, a: dim ? 0.06 : 0.14 },
    { lw: 6,  a: dim ? 0.14 : 0.34 },
    { lw: 2.2,a: dim ? 0.30 : 0.92 },
  ].forEach((pass) => {
    ctx.beginPath();
    for (let k = 0; k <= maxStep; k++) {
      const u = k / steps;
      const x = lerp(x0, x1, u);
      // Graceful converging sine envelope pinned to both left anchor and right register anchor!
      const env = Math.sin(u * Math.PI);
      const wave = Math.sin(u * Math.PI * 3.0 - t * 3.8 + phase) * 52 * env;
      const y = lerp(y0, y1, u) + wave;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.globalAlpha = pass.a;
    ctx.lineWidth = pass.lw;
    ctx.lineCap = 'round';
    ctx.stroke();
  });

  // Bright leading light-packet bead travelling along ribbon!
  const uLead = clamp(progress, 0, 1);
  const lx = lerp(x0, x1, uLead);
  const ly = lerp(y0, y1, uLead) + Math.sin(uLead * Math.PI * 3.0 - t * 3.8 + phase) * 52 * Math.sin(uLead * Math.PI);
  ctx.globalAlpha = dim ? 0.3 : 1;
  ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();
}

function drawAct3Parallel(t) {
  // 7 parallel clock cycles run cleanly from 9.20s to 13.05s (0.55s per cycle)
  // 14.30..15.60s: Branch-Hazard Bubble interlude!
  const rawC = clamp((t - 9.20) / 0.55, 0, 7);
  const cycNow = Math.min(7, Math.floor(rawC) + (t >= 9.20 ? 1 : 0));
  const inHazard = t >= 14.35 && t < 15.55;
  const activeCount = inHazard ? 3 : (cycNow >= 4 && cycNow <= 4 ? 4 : Math.min(4, cycNow <= 4 ? cycNow : 8 - cycNow));
  const utilPct = t >= 13.05 ? (inHazard ? 75 : 100) : Math.round((activeCount / 4) * 100);

  drawBaseStage(t, inHazard ? '工程插曲：分支预测冲刷气泡' : '4 级并行指令流水线', inHazard ? COL.coral : COL.emerald, inHazard ? 8 : cycNow, utilPct);

  // Dynamic headline
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 44px ${ZH}`;
  ctx.fillText(
    inHazard ? '现实代价：遇到条件分支猜错，需冲刷 1 拍气泡' : '每拍发射一条新指令：4 个站点同时满载运转',
    88, 154
  );

  // Left Input Anchor (I1..I4) & Right Output Anchor (Registers R1..R4)
  const leftX = 200, rightX = 1720;
  INSTRS.forEach((ins, i) => {
    const ay = 266 + i * 96;
    // Left instruction node
    roundRect(leftX - 88, ay - 26, 152, 52, 14);
    ctx.fillStyle = '#0F1726'; ctx.fill();
    ctx.strokeStyle = ins.col; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = ins.col;
    ctx.font = `700 18px ${MONO}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${ins.id} · ${ins.asm.split(' ')[0]}`, leftX - 12, ay + 1);

    // Right register destination node
    roundRect(rightX - 64, ay - 26, 138, 52, 14);
    ctx.fillStyle = '#0F1726'; ctx.fill();
    const done = rawC >= i + 4;
    ctx.strokeStyle = done ? ins.col : 'rgba(148,163,184,0.22)'; ctx.lineWidth = done ? 2.2 : 1.2; ctx.stroke();
    ctx.fillStyle = done ? '#FFFFFF' : COL.mute;
    ctx.font = `700 18px ${MONO}`;
    ctx.fillText(done ? `✓ R${i + 1}` : `R${i + 1}`, rightX + 5, ay + 1);

    // Parallel Glowing Sine Ribbon launching staggered by exactly 1 clock cycle!
    const beamP = clamp((rawC - i) / 4.0, 0, 1);
    drawParallelRibbon(leftX + 64, ay, rightX - 64, ay, ins.col, beamP, i * 1.45, t, inHazard && i === 2);
  });

  // Fixed 4-station horizontal pipeline rack overlaid cleanly in the optical flow center!
  const activeMap = [null, null, null, null];
  if (t < 13.40) {
    const c = Math.min(6, Math.floor(rawC));
    INSTRS.forEach((ins, i) => {
      const st = c - i;
      if (st >= 0 && st < 4) activeMap[st] = ins;
    });
  } else {
    // Full steady-state showcase: all 4 lanes active!
    activeMap[0] = INSTRS[3];
    activeMap[1] = INSTRS[2];
    activeMap[2] = inHazard ? null : INSTRS[1];
    activeMap[3] = INSTRS[0];
  }
  drawPipelineRack(410, activeMap, inHazard ? 2 : -1);

  // Compact Staircase Gantt Chart below (7 CYCLES vs 16!)
  const gx = 240, gy = 636, gw = 1440, cellW = gw / 8, rowH = 66;
  ctx.fillStyle = COL.emerald;
  ctx.font = `600 15px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('PIPELINED STAIRCASE · ONLY 7 CYCLES FOR 4 INSTRUCTIONS', gx, gy - 22);

  for (let c = 0; c < 8; c++) {
    ctx.fillStyle = 'rgba(148,163,184,0.45)';
    ctx.font = `500 13px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`T${c + 1}`, gx + c * cellW + cellW / 2, gy + 4 * rowH + 20);
    ctx.fillStyle = 'rgba(148,163,184,0.08)';
    ctx.fillRect(gx + c * cellW, gy, 1, 4 * rowH);
  }

  INSTRS.forEach((ins, r) => {
    const y = gy + r * rowH;
    ctx.fillStyle = ins.col;
    ctx.font = `700 17px ${MONO}`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(ins.id, gx - 22, y + rowH / 2);

    for (let s = 0; s < 4; s++) {
      const cyc = r + s; // STAIRCASE OFFSET!
      if (cyc < rawC) {
        const fillP = clamp(rawC - cyc, 0, 1);
        roundRect(gx + cyc * cellW + 4, y + 10, (cellW - 8) * fillP, rowH - 20, 8);
        ctx.fillStyle = `${ins.col}48`; ctx.fill();
        ctx.strokeStyle = ins.col; ctx.lineWidth = 1.8; ctx.stroke();
        if (fillP > 0.6) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 14px ${MONO}`;
          ctx.textAlign = 'center';
          ctx.fillText(STAGES[s].code, gx + cyc * cellW + cellW / 2, y + rowH / 2);
        }
      }
    }
  });

  // Hazard Stall Badge popping cleanly at T8 during 14.35..15.55s
  if (inHazard) {
    const hp = uiSpring(seg(t, 14.35, 14.70));
    ctx.save();
    ctx.translate(gx + 7 * cellW + cellW / 2, gy + 2 * rowH + rowH / 2);
    ctx.scale(hp, hp);
    roundRect(-cellW / 2 + 4, -rowH / 2 + 10, cellW - 8, rowH - 20, 8);
    ctx.fillStyle = 'rgba(244,63,94,0.34)'; ctx.fill();
    ctx.strokeStyle = COL.coral; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 14px ${MONO}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('STALL +1', 0, 1);
    ctx.restore();
  }

  // Self-heal recovery badge at 15.55..17.50s
  if (t >= 15.55) {
    const rp = uiSpring(seg(t, 15.55, 16.05));
    ctx.save();
    ctx.translate(W / 2, 980);
    ctx.scale(rp, rp);
    roundRect(-295, -28, 590, 56, 28);
    ctx.fillStyle = 'rgba(52,211,153,0.18)'; ctx.fill();
    ctx.strokeStyle = COL.emerald; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.font = `700 21px ${ZH}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✓ 预测器自愈恢复满载 · 16 拍压缩至 7 拍', 0, 1);
    ctx.restore();
  }
}

// =========================================================================
// ACT 4 (17.50 - 24.00 s): Quantitative Proof & Real-World CPU Scale Closer (M16)
// =========================================================================
function drawAct4Summary(t) {
  const p1 = uiDecel(seg(t, 17.50, 18.20));
  const p2 = uiDecel(seg(t, 18.40, 19.20));
  const p3 = uiDecel(seg(t, 19.80, 20.60));
  const calmP = uiDecel(seg(t, 21.50, 22.30));

  drawBaseStage(t, '吞吐对比与现实尺度', COL.emerald, 7, 100);

  // Subtle ambient emerald glow
  const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 760);
  g.addColorStop(0, `rgba(52, 211, 153, ${0.10 + 0.05 * calmP})`);
  g.addColorStop(1, 'rgba(7, 10, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 56px ${ZH}`;
  ctx.fillText('同样的 4 条指令，时间压缩超过一半', 140, 218);

  // Side-by-side Bar Comparison (Serial 16 vs Pipelined 7)
  const bx = 140, maxW = 1280;
  // Bar 1: Serial
  ctx.fillStyle = COL.mute;
  ctx.font = `600 20px ${ZH_BODY}`;
  ctx.fillText('串行执行 · SERIAL', bx, 336);
  roundRect(bx, 366, maxW * p1, 68, 14);
  ctx.fillStyle = 'rgba(244,63,94,0.22)'; ctx.fill();
  ctx.strokeStyle = COL.coral; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FDA4AF';
  ctx.font = `700 28px ${MONO}`;
  ctx.fillText('16 CYCLES', bx + maxW * p1 + 28, 401);

  // Bar 2: Pipelined
  ctx.fillStyle = COL.emerald;
  ctx.font = `600 20px ${ZH_BODY}`;
  ctx.fillText('4 级流水线 · PIPELINED', bx, 492);
  const pipeW = maxW * (7 / 16) * p2;
  roundRect(bx, 522, pipeW, 68, 14);
  const bg = ctx.createLinearGradient(bx, 522, bx + pipeW, 522);
  bg.addColorStop(0, COL.cyan);
  bg.addColorStop(1, COL.emerald);
  ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 30px ${MONO}`;
  ctx.fillText('7 CYCLES  (−56%)', bx + pipeW + 28, 557);

  // General Formula & Real-World CPU Scale Card (M16 closer!)
  if (p3 > 0.01) {
    ctx.save();
    ctx.globalAlpha = p3;
    const cy = 668 + (1 - p3) * 28;
    roundRect(140, cy, 1640, 240, 24);
    ctx.fillStyle = '#0D1524'; ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.34)'; ctx.lineWidth = 1.8; ctx.stroke();

    // Left: General Asymptotic Formula
    ctx.fillStyle = COL.cyan;
    ctx.font = `600 16px ${MONO}`;
    ctx.fillText('ASYMPTOTIC SPEEDUP · 当指令数 N 很大时', 190, cy + 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 46px ${MONO}`;
    ctx.fillText('4N 拍  →  N + 3 拍', 190, cy + 124);
    ctx.fillStyle = COL.mute;
    ctx.font = `400 22px ${ZH_BODY}`;
    ctx.fillText('吞吐量逼近 4 倍，硬件利用率从 25% 跃升至近 100%', 190, cy + 186);

    // Vertical divider
    ctx.fillStyle = COL.border;
    ctx.fillRect(1020, cy + 36, 1.5, 168);

    // Right: Real-World Modern CPU Scale
    ctx.fillStyle = COL.emerald;
    ctx.font = `600 16px ${MONO}`;
    ctx.fillText('REAL-WORLD SCALE · 现代桌面处理器', 1076, cy + 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 58px ${ZH}`;
    ctx.fillText('14 — 19 级流水线', 1076, cy + 124);
    ctx.fillStyle = '#A7F3D0';
    ctx.font = `500 22px ${ZH_BODY}`;
    ctx.fillText('把每条指令切得更细，换取每秒数十亿次并发吐出', 1076, cy + 186);
    ctx.restore();
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  if (t < 6.00)       drawAct1Serial(t);
  else if (t < 9.00)  drawAct2CodeAlign(t);
  else if (t < 17.50) drawAct3Parallel(t);
  else                drawAct4Summary(t);
}

register({
  width: W, height: H, fps: FPS, duration: DUR,
  seek: render,
});
