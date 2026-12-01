// 20-arena-ai-bot-benchmark soundtrack: 28.0s @ 120.0 BPM (56 beats / 14 bars)
// Tactical Tech-House + Crisp Arena Foley:
//   Act 1 (0.0-5.5s):   Warm crisp editorial pulse + marker strikeout swipe + 4 model roster ticks
//   Act 2 (5.5-9.0s):   Mechanical code typing Foley + sandbox compile chime + riser into Arena Drop!
//   Act 3 (9.0-19.0s):  Full energetic arena groove -> 13.5-15.6s tactical slow-mo filter dip + dual ricochet pings -> 15.65s BANK SHOT KO impact & Elo overtake chime!
//   Act 4 (19.0-25.0s): Clean confident dashboard groove -> 23.0-25.0s 4-beat double-time sprint + fill
//   Tail  (25.0-28.0s): SUDDEN -15 dB drum-drop spacious obsidian end card + crystal harmonic bell
import { install, NOTE, kick, clap, hat, subBass, warmPad, pluck, sidechain, uiClick, glass, chime, swipe, thud, riser } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.80;
  SF.gain.value = 1.70;
  const B = 0.50; // exact 120.0 BPM

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.025);
  m.master.gain.setValueAtTime(1, dur - 0.65);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  const kickTimes = [];

  // Beats 0..49 (0.00..24.50s) — DEAD STOP at 25.00s!
  for (let i = 0; i < 50; i++) {
    const t = i * B;
    const inAct1   = t < 5.50;
    const inCode   = t >= 5.50 && t < 9.00;
    const inArena  = t >= 9.00 && t < 13.50;
    const inSlowMo = t >= 13.50 && t < 16.00; // dramatic slow-mo ricochet tension!
    const inPostKO = t >= 16.00 && t < 19.00;
    const inDash   = t >= 19.00 && t < 23.00;
    const inSprint = t >= 23.00 && t < 24.50;

    if (inAct1) {
      kick(m, MU, t, { gain: i < 2 ? 0.28 : 0.36, f0: 136, f1: 46, dur: 0.28 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.10, pan: i % 4 === 1 ? -0.05 : 0.05 });
      hat(m, MU, t + B * 0.5, { gain: 0.032, dur: 0.04 });
    } else if (inCode) {
      // Minimal focused pulse under typing Foley -> builds into 9.0s Arena drop!
      if (i % 2 === 0 || t >= 8.0) {
        kick(m, MU, t, { gain: t >= 8.0 ? 0.38 : 0.24, f0: 140, f1: 50, dur: 0.24 });
        kickTimes.push(t);
      }
      if (t >= 8.0) kick(m, MU, t + 0.25, { gain: 0.24, f0: 155, f1: 56, dur: 0.16 });
    } else if (inArena || inPostKO) {
      // High-energy live tactical arena groove!
      kick(m, MU, t, { gain: 0.48, f0: 152, f1: 44, dur: 0.34 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.16, pan: i % 4 === 1 ? -0.08 : 0.08 });
      hat(m, MU, t + B * 0.5, { gain: 0.046, dur: 0.05 });
      hat(m, MU, t + B * 0.25, { gain: 0.018, dur: 0.028 });
      hat(m, MU, t + B * 0.75, { gain: 0.022, dur: 0.028 });
    } else if (inSlowMo) {
      // Dramatic half-time deep heartbeat during 2.05x bank-shot calculation & flight!
      if (i % 2 === 0 && t < 15.4) {
        kick(m, MU, t, { gain: 0.26, f0: 95, f1: 40, dur: 0.36 });
        kickTimes.push(t);
      }
    } else if (inDash) {
      // Clean confident product dashboard groove
      kick(m, MU, t, { gain: 0.40, f0: 142, f1: 45, dur: 0.32 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.13, pan: 0 });
      hat(m, MU, t + B * 0.5, { gain: 0.038, dur: 0.045 });
    } else if (inSprint) {
      // Final 4-card kinetic sprint: double-time 16th hi-hats!
      kick(m, MU, t, { gain: 0.52, f0: 160, f1: 43, dur: 0.34 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.19, pan: i % 4 === 1 ? -0.10 : 0.10 });
      for (let s = 0; s < 4; s++) {
        hat(m, MU, t + s * 0.125, { gain: s === 2 ? 0.052 : 0.024, dur: s === 2 ? 0.05 : 0.028 });
      }
    }
  }

  // 24.50..24.94s: Tight 16th-note tension fill before dead drop at 25.00s!
  for (let k = 0; k < 4; k++) {
    const ft = 24.50 + k * 0.115;
    kick(m, MU, ft, { gain: 0.36 + k * 0.04, f0: 155 + k * 24, f1: 55 + k * 8, dur: 0.14 });
    clap(m, MU, ft, { gain: 0.11 + k * 0.03, pan: k % 2 ? 0.14 : -0.14 });
  }

  sidechain(MU, kickTimes, { depth: -7.0, attack: 0.008, release: 0.23 });

  // Harmonic progression (E-minor / C-major bright tactical energy, 12 bars 0..24s + 1s build)
  const bars = [
    [0.0,  'E1', ['E2', 'B2', 'G3', 'D4'],  1200, 0.036],
    [2.0,  'C2', ['C3', 'G3', 'B3', 'E4'],  1350, 0.038],
    [4.0,  'D2', ['D3', 'A3', 'C4', 'F#4'], 1550, 0.042],
    [6.0,  'E1', ['E2', 'B2', 'G3', 'D4'],  1300, 0.034],
    [8.0,  'B1', ['B2', 'F#3','A3', 'D4'],  1900, 0.044],
    [10.0, 'E1', ['E2', 'B2', 'G3', 'D4'],  2400, 0.048],
    [12.0, 'C2', ['C3', 'G3', 'B3', 'E4'],  2500, 0.048],
    [14.0, 'A1', ['A2', 'E3', 'G3', 'C4'],  1000, 0.034], // slow-mo muffled focus!
    [16.0, 'E1', ['E2', 'B2', 'G3', 'D4'],  2600, 0.050],
    [18.0, 'D2', ['D3', 'A3', 'C4', 'F#4'], 2400, 0.048],
    [20.0, 'C2', ['C3', 'G3', 'B3', 'E4'],  2100, 0.045],
    [22.0, 'D2', ['D3', 'A3', 'D4', 'F#4'], 2800, 0.052],
  ];
  for (const [t0, bNote, pNotes, cut, pg] of bars) {
    warmPad(m, MU, t0, t0 + 2.15, pNotes.map(NOTE), { gain: pg, attack: 0.12, release: 0.32, cutoff: cut });
    const isSlow = t0 === 14.0;
    const isCode = t0 === 6.0;
    for (let j = 0; j < 4; j++) {
      if ((isSlow || isCode) && j % 2 === 1) continue;
      subBass(m, MU, t0 + j * B, NOTE(bNote), { dur: isSlow ? 0.55 : 0.32, gain: isSlow ? 0.14 : 0.20, drive: isSlow ? 0.10 : 0.24 });
    }
    const arp = pNotes.concat([pNotes[2], pNotes[1]]);
    const step = (isSlow || isCode) ? 0.50 : 0.25;
    const nSteps = Math.round(2.0 / step);
    for (let k = 0; k < nSteps; k++) {
      pluck(m, MU, t0 + k * step, NOTE(arp[k % arp.length]) * 2, {
        dur: isSlow ? 0.34 : 0.19,
        gain: isSlow ? 0.022 : (t0 >= 22 ? 0.046 : 0.036),
        bright: isSlow ? 1400 : 3400,
        pan: (k % 2 ? 0.22 : -0.22),
      });
    }
  }
  // 24.0..24.98s pre-drop tonic tension
  warmPad(m, MU, 24.0, 24.98, ['B2', 'F#3', 'D4', 'A4'].map(NOTE), { gain: 0.050, attack: 0.08, release: 0.15, cutoff: 3000 });
  subBass(m, MU, 24.0, NOTE('B1'), { dur: 0.45, gain: 0.22, drive: 0.28 });

  // Risers into Arena Drop (9.0s) & Sprint (23.0s)
  riser(m, SF, 7.65, 1.32, { gain: 0.058, f0: 280, f1: 2600 });
  riser(m, SF, 21.95, 1.02, { gain: 0.048, f0: 340, f1: 2400 });

  // === PRECISION ARENA & UI FOLEY SFX ===
  // 1.05s: Coral marker strikes out saturated "MMLU 91.2%"
  swipe(m, SF, 1.02, { dur: 0.26, f0: 450, f1: 1950, gain: 0.058 });
  // 2.50s: Statement flip -> 3.50..5.00s: 4 model roster flashes (0.50s each)
  for (let i = 0; i < 4; i++) uiClick(m, SF, 3.50 + i * 0.50, { freq: 1350 + i * 210, gain: 0.056 });

  // 5.65..7.55s: High-speed bot strategy coding mechanical clicks
  for (let k = 0; k < 18; k++) uiClick(m, SF, 5.65 + k * 0.095, { freq: 1750 + (k % 4) * 240, gain: 0.032 });
  // 7.80s: Sandbox verified + 8.35s click "Deploy to Arena"
  chime(m, SF, 7.82, NOTE('E5'), { gain: 0.042, dur: 0.55 });
  uiClick(m, SF, 8.35, { freq: 2200, gain: 0.080 });

  // 9.00..13.40s: Live arena shots & early KOs!
  uiClick(m, SF, 9.60, { freq: 1200, gain: 0.055 });  // shot 1
  thud(m, SF, 10.65, { gain: 0.16, f0: 130, f1: 42, dur: 0.26 }); // Vektor-X eliminated!
  chime(m, SF, 10.70, NOTE('B5'), { gain: 0.036, dur: 0.45 });
  uiClick(m, SF, 11.70, { freq: 1320, gain: 0.055 }); // shot 2
  thud(m, SF, 12.60, { gain: 0.16, f0: 125, f1: 40, dur: 0.26 }); // Orion-Pro eliminated!

  // 13.50..16.50s: THE 2.05x MACRO SLOW-MO DOUBLE-WALL BANK SHOT!
  swipe(m, SF, 13.48, { dur: 0.35, f0: 800, f1: 360, gain: 0.052 }); // slow-mo zoom in
  uiClick(m, SF, 14.35, { freq: 1680, gain: 0.085 }); // Alpha-7 fires bank shot!
  chime(m, SF, 14.85, NOTE('E6'), { gain: 0.052, dur: 0.42 }); // WALL BOUNCE #1 metallic ping!
  chime(m, SF, 15.28, NOTE('G6'), { gain: 0.058, dur: 0.45 }); // WALL BOUNCE #2 metallic ping!
  // 15.68s: DIRECT BANK SHOT KO IMPACT + LEADERBOARD OVERTAKE!
  thud(m, SF, 15.68, { gain: 0.28, f0: 150, f1: 36, dur: 0.48 });
  chime(m, SF, 15.76, NOTE('B5'), { gain: 0.052, dur: 0.80 });
  chime(m, SF, 15.90, NOTE('E6'), { gain: 0.055, dur: 0.95 });

  // 19.00s: Transition to 10,000-Match Benchmark Dashboard + 3 staggered chips (21.10, 21.25, 21.40s)
  swipe(m, SF, 18.96, { dur: 0.26, f0: 460, f1: 2100, gain: 0.050 });
  ['E5', 'G#5', 'B5'].forEach((n, i) => chime(m, SF, 21.10 + i * 0.15, NOTE(n), { gain: 0.044, dur: 0.85 }));

  // 23.00..24.50s: 4 kinetic sprint word punches
  for (let i = 0; i < 4; i++) uiClick(m, SF, 23.00 + i * 0.50, { freq: 1550 + i * 240, gain: 0.072 });

  // 25.00..28.00s: SUDDEN -15 dB DRUM-DROP OBSIDIAN END CARD!
  warmPad(m, MU, 25.00, 27.95, ['E3', 'B3', 'G#4', 'B4'].map(NOTE), { gain: 0.017, attack: 0.18, release: 1.9, cutoff: 1350 });
  glass(m, SF, 25.02, NOTE('E6'), { gain: 0.034, dur: 2.5 });
  chime(m, SF, 25.02, NOTE('B5'), { gain: 0.022, dur: 2.2 });
}

install(score, { reverb: 0.22, irSec: 2.1, irDamp: 0.72, preDelay: 0.014, warmth: 0.14 });
