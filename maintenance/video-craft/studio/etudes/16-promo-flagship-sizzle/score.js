// 16-promo-flagship-sizzle soundtrack: 28.0s @ 120.0 BPM (56 beats / 14 bars)
// 4-Act Synth-House arc:
//   Act 1 (0-6s):   Minimal warm editorial pulse -> riser into Drop 1
//   Act 2 (6-12s):  DROP 1 full four-on-the-floor groove + crisp UI/typing Foley
//   Act 3 (12-20s): Mid-song silky breakdown (filtered bass, lush chords, tactile slider ticks, timeline clicks)
//   Act 4 (20-25s): DROP 2 double-time hi-hat sprint + 24.5-25.0s tight 16th fill
//   Tail  (25-28s): SUDDEN -15 dB drum-drop spacious obsidian reverb pad + crystal bell
import { install, NOTE, kick, clap, hat, subBass, warmPad, pluck, sidechain, uiClick, glass, chime, swipe, riser } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.80;
  SF.gain.value = 1.65;
  const B = 0.50; // exact 120.0 BPM

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.025);
  m.master.gain.setValueAtTime(1, dur - 0.65);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  const kickTimes = [];

  // Beats 0..49 (0.00..24.50s) — DEAD STOP at 25.00s!
  for (let i = 0; i < 50; i++) {
    const t = i * B;
    const inAct1 = t < 6.0;
    const inBuild = t >= 4.5 && t < 6.0;
    const inDrop1 = t >= 6.0 && t < 12.0;
    const inBreak = t >= 12.0 && t < 17.5;
    const inTime  = t >= 17.5 && t < 20.0;
    const inDrop2 = t >= 20.0 && t < 24.5;

    if (inAct1 && !inBuild) {
      // Crisp tight kick on quarter notes, light clap on 2 & 4
      kick(m, MU, t, { gain: i < 1 ? 0.28 : 0.36, f0: 135, f1: 46, dur: 0.30 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.09, pan: i % 4 === 1 ? -0.05 : 0.05 });
      hat(m, MU, t + B * 0.5, { gain: 0.032, dur: 0.04 });
    } else if (inBuild) {
      // Emerald cleanser riser: half-beat pulse building tension
      kick(m, MU, t, { gain: 0.30, f0: 145, f1: 52, dur: 0.24 });
      kick(m, MU, t + B * 0.5, { gain: 0.22, f0: 155, f1: 58, dur: 0.18 });
      kickTimes.push(t);
    } else if (inDrop1) {
      // Full punchy house groove
      kick(m, MU, t, { gain: 0.48, f0: 150, f1: 44, dur: 0.36 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.16, pan: i % 4 === 1 ? -0.08 : 0.08 });
      hat(m, MU, t + B * 0.5, { gain: 0.048, dur: 0.055 });
      hat(m, MU, t + B * 0.25, { gain: 0.018, dur: 0.03 });
      hat(m, MU, t + B * 0.75, { gain: 0.022, dur: 0.03 });
    } else if (inBreak) {
      // Silky breakdown: soft deep muted pulse every 2 beats so macro slider breathes!
      if (i % 2 === 0) {
        kick(m, MU, t, { gain: 0.24, f0: 105, f1: 42, dur: 0.32 });
        kickTimes.push(t);
      }
      hat(m, MU, t + B * 0.5, { gain: 0.020, dur: 0.04 });
    } else if (inTime) {
      // Timeline re-entry: steady kick building back up
      kick(m, MU, t, { gain: 0.38, f0: 138, f1: 45, dur: 0.32 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.12, pan: 0 });
      hat(m, MU, t + B * 0.5, { gain: 0.036, dur: 0.045 });
    } else if (inDrop2) {
      // Second wave high-energy sprint: driving kick + crisp double-time 16th hats!
      kick(m, MU, t, { gain: 0.50, f0: 158, f1: 43, dur: 0.36 });
      kickTimes.push(t);
      if (i % 2 === 1) clap(m, MU, t, { gain: 0.18, pan: i % 4 === 1 ? -0.10 : 0.10 });
      for (let s = 0; s < 4; s++) {
        hat(m, MU, t + s * 0.125, { gain: s === 2 ? 0.052 : (s === 0 ? 0.016 : 0.026), dur: s === 2 ? 0.055 : 0.03 });
      }
    }
  }

  // 24.50..24.94s: Tight 16th-note tension drum fill right before the dead drop at 25.00s!
  for (let k = 0; k < 4; k++) {
    const ft = 24.50 + k * 0.115;
    kick(m, MU, ft, { gain: 0.34 + k * 0.04, f0: 150 + k * 25, f1: 55 + k * 10, dur: 0.14 });
    clap(m, MU, ft, { gain: 0.10 + k * 0.03, pan: (k % 2 ? 0.15 : -0.15) });
  }

  sidechain(MU, kickTimes, { depth: -7.5, attack: 0.008, release: 0.24 });

  // Harmonic progression (12 bars of 2.0s from 0..24s + 1s pre-drop sustain 24..25s)
  const bars = [
    // Act 1 (0..6s)
    [0.0,  'D2',  ['D3', 'A3', 'F4'],          1100, 0.038],
    [2.0,  'Bb1', ['Bb2', 'F3', 'D4'],         1250, 0.040],
    [4.0,  'C2',  ['C3', 'G3', 'E4'],          1600, 0.044],
    // Act 2 Drop 1 (6..12s)
    [6.0,  'D2',  ['D3', 'A3', 'F4', 'C5'],    2300, 0.048],
    [8.0,  'Bb1', ['Bb2', 'F3', 'D4', 'A4'],   2300, 0.048],
    [10.0, 'G1',  ['G2', 'D3', 'Bb3', 'F4'],   2400, 0.048],
    // Act 3 Silky Breakdown (12..20s)
    [12.0, 'A1',  ['A2', 'E3', 'C4', 'G4'],    1150, 0.036],
    [14.0, 'Bb1', ['Bb2', 'F3', 'D4', 'A4'],   1200, 0.038],
    [16.0, 'G1',  ['G2', 'D3', 'Bb3', 'F4'],   1350, 0.038],
    [18.0, 'A1',  ['A2', 'E3', 'C#4', 'G4'],   1800, 0.044],
    // Act 4 Drop 2 (20..24s)
    [20.0, 'D2',  ['D3', 'A3', 'F4', 'A4'],    2700, 0.052],
    [22.0, 'Bb1', ['Bb2', 'F3', 'D4', 'A4'],   2800, 0.054],
  ];

  for (const [t0, bNote, pNotes, cut, pg] of bars) {
    warmPad(m, MU, t0, t0 + 2.15, pNotes.map(NOTE), { gain: pg, attack: 0.14, release: 0.35, cutoff: cut });
    const isBreak = t0 >= 12.0 && t0 < 18.0;
    for (let j = 0; j < 4; j++) {
      if (isBreak && j % 2 === 1) continue;
      subBass(m, MU, t0 + j * B, NOTE(bNote), { dur: isBreak ? 0.55 : 0.34, gain: isBreak ? 0.13 : 0.20, drive: isBreak ? 0.10 : 0.26 });
    }
    const arp = pNotes.concat([pNotes[1]]);
    const step = isBreak ? 0.50 : 0.25;
    const nSteps = Math.round(2.0 / step);
    for (let k = 0; k < nSteps; k++) {
      pluck(m, MU, t0 + k * step, NOTE(arp[k % arp.length]) * 2, {
        dur: isBreak ? 0.34 : 0.20,
        gain: isBreak ? 0.026 : (t0 >= 20 ? 0.046 : 0.036),
        bright: isBreak ? 1800 : 3400,
        pan: (k % 2 ? 0.24 : -0.24),
      });
    }
  }
  // 24.0..25.0s final tonic build bar
  warmPad(m, MU, 24.0, 24.98, ['A2', 'E3', 'C#4', 'A4'].map(NOTE), { gain: 0.050, attack: 0.08, release: 0.15, cutoff: 3000 });
  subBass(m, MU, 24.0, NOTE('A1'), { dur: 0.45, gain: 0.22, drive: 0.30 });

  // Risers into major transitions
  riser(m, SF, 4.65, 1.32, { gain: 0.055, f0: 260, f1: 2400 });
  riser(m, SF, 18.90, 1.08, { gain: 0.050, f0: 320, f1: 2600 });

  // === PRECISION UI & MOTION SFX SYNCED TO VISUAL TIMESTAMPS ===
  // 0.50..2.25s: 8 half-beat anchor flashes subtle paper clicks
  for (let i = 0; i < 8; i++) uiClick(m, SF, 0.50 + i * 0.25, { freq: 1100 + i * 90, gain: 0.034 });
  // 2.50..4.00s: 4 list jumps (1 per beat)
  for (let i = 0; i < 4; i++) uiClick(m, SF, 2.50 + i * 0.50, { freq: 1450 + i * 170, gain: 0.055 });
  // 4.50s: emerald cleanser sweep + 5.25s second line punch
  swipe(m, SF, 4.46, { dur: 0.24, f0: 480, f1: 2100, gain: 0.05 });
  uiClick(m, SF, 5.25, { freq: 1700, gain: 0.05 });

  // 6.00..9.00s: Multiplayer cursor clicks & snap lock
  uiClick(m, SF, 6.45, { freq: 1600, gain: 0.055 }); // Maya selects layer
  chime(m, SF, 7.20, NOTE('A5'), { gain: 0.035, dur: 0.45 }); // smart guide snap!
  uiClick(m, SF, 7.65, { freq: 1950, gain: 0.060 }); // Leo switches palette
  chime(m, SF, 8.40, NOTE('D6'), { gain: 0.038, dur: 0.50 }); // Nadia "Ship it" pin

  // 9.00..12.00s: High-speed token typing ticks + 10.25s Diff flash + telemetry pop
  for (let k = 0; k < 14; k++) uiClick(m, SF, 9.10 + k * 0.075, { freq: 1850 + (k % 3) * 260, gain: 0.030 });
  swipe(m, SF, 10.22, { dur: 0.22, f0: 520, f1: 2600, gain: 0.055 });
  chime(m, SF, 10.55, NOTE('F#5'), { gain: 0.044, dur: 0.70 });

  // 12.00s: Laser scanline sharpness wipe
  swipe(m, SF, 12.00, { dur: 0.48, f0: 360, f1: 3100, gain: 0.060 });

  // 12.50..17.50s: Macro popout stardust slider 5 optical stops + 3 staggered chips
  uiClick(m, SF, 13.15, { freq: 1650, gain: 0.065 });
  for (let s = 0; s < 5; s++) {
    uiClick(m, SF, 13.40 + s * 0.44, { freq: 1150 + s * 260, gain: 0.055 });
  }
  uiClick(m, SF, 15.55, { freq: 2350, gain: 0.075 });
  ['D5', 'F#5', 'A5'].forEach((n, i) => chime(m, SF, 15.70 + i * 0.15, NOTE(n), { gain: 0.045, dur: 0.90 }));

  // 17.50..20.00s: Extruded timeline card pass + 18.50s charcoal v4.0 hero card lock
  swipe(m, SF, 17.48, { dur: 0.25, f0: 500, f1: 1800, gain: 0.042 });
  uiClick(m, SF, 18.50, { freq: 1480, gain: 0.072 });
  chime(m, SF, 18.55, NOTE('A5'), { gain: 0.038, dur: 0.65 });

  // 20.00..22.00s: 4 rapid proof cuts
  for (let i = 0; i < 4; i++) uiClick(m, SF, 20.00 + i * 0.50, { freq: 1600 + i * 240, gain: 0.065 });

  // 25.00..28.00s: SUDDEN -15 dB DRUM-DROP OBSIDIAN END CARD!
  warmPad(m, MU, 25.00, 27.95, ['D3', 'A3', 'F#4', 'A4'].map(NOTE), { gain: 0.017, attack: 0.18, release: 1.9, cutoff: 1350 });
  glass(m, SF, 25.02, NOTE('D6'), { gain: 0.034, dur: 2.5 });
  chime(m, SF, 25.02, NOTE('A5'), { gain: 0.022, dur: 2.2 });
}

install(score, { reverb: 0.22, irSec: 2.1, irDamp: 0.72, preDelay: 0.014, warmth: 0.15 });
