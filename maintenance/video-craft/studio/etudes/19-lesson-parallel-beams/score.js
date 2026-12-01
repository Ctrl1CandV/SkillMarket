// 19-lesson-parallel-beams soundtrack: 24.0s @ 120.0 BPM
// Precision clockwork minimal-electronic CS score:
//   0-6s:   Slow heavy serial clock ticks (1 every 0.35s) + subdued low pad
//   6-9s:   Darkroom assembly transition shimmer + riser
//   9-17.5s: Tight 16th-note Linear-style precision arp + clean kick pulse; 14.5s hazard low thud!
//   17.5-21.5s: Confident resolution pulse
//   21.5-24.0s: -15 dB spacious crystal harmonic tail
import { install, NOTE, kick, hat, subBass, warmPad, pluck, sidechain, uiClick, glass, chime, swipe, thud, riser } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.76;
  SF.gain.value = 1.65;
  const B = 0.50;

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.03);
  m.master.gain.setValueAtTime(1, dur - 0.60);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Act 1 (0-6s): Deliberate, sluggish serial clock ticks (feeling the bottleneck!)
  warmPad(m, MU, 0.0, 6.2, ['C3', 'G3', 'Bb3'].map(NOTE), { gain: 0.028, attack: 0.25, release: 0.4, cutoff: 950 });
  for (let c = 0; c < 16; c++) {
    const ct = 0.35 + c * 0.33;
    uiClick(m, SF, ct, { freq: c % 4 === 0 ? 920 : 680, gain: c % 4 === 0 ? 0.060 : 0.035 });
  }
  thud(m, SF, 5.55, { gain: 0.14, f0: 95, f1: 38, dur: 0.35 }); // 75% IDLE warning thud

  // Act 2 (6-9s): Darkroom transition into parallel alignment
  warmPad(m, MU, 6.0, 9.1, ['Ab2', 'Eb3', 'G3', 'C4'].map(NOTE), { gain: 0.036, attack: 0.20, release: 0.3, cutoff: 1400 });
  riser(m, SF, 7.60, 1.38, { gain: 0.055, f0: 280, f1: 2400 });
  for (let i = 0; i < 4; i++) chime(m, SF, 7.10 + i * 0.22, NOTE(['C5', 'Eb5', 'G5', 'Bb5'][i]), { gain: 0.030, dur: 0.45 });

  // Act 3 & 4A (9.00-21.40s): Precision parallel 16th-note electronic pulse!
  const kickTimes = [];
  for (let i = 18; i < 43; i++) {
    const t = i * B;
    const isHazard = t >= 14.30 && t < 15.60;
    if (!isHazard) {
      kick(m, MU, t, { gain: t >= 17.5 ? 0.36 : 0.44, f0: 145, f1: 45, dur: 0.30 });
      kickTimes.push(t);
      hat(m, MU, t + B * 0.5, { gain: 0.036, dur: 0.04 });
      hat(m, MU, t + B * 0.25, { gain: 0.015, dur: 0.025 });
      hat(m, MU, t + B * 0.75, { gain: 0.018, dur: 0.025 });
    }
  }
  sidechain(MU, kickTimes, { depth: -6.5, attack: 0.008, release: 0.22 });

  const bars = [
    [9.0,  'C2',  ['C3', 'G3', 'Bb3', 'D4']],
    [11.0, 'Ab1', ['Ab2','Eb3','G3',  'C4']],
    [13.0, 'Bb1', ['Bb2','F3', 'A3',  'D4']],
    [15.0, 'G1',  ['G2', 'D3', 'F3',  'Bb3']],
    [17.0, 'C2',  ['C3', 'G3', 'D4',  'E4']],
    [19.0, 'F1',  ['F2', 'C3', 'G3',  'A3']],
  ];
  for (const [t0, bNote, pNotes] of bars) {
    warmPad(m, MU, t0, t0 + 2.15, pNotes.map(NOTE), { gain: 0.042, attack: 0.12, release: 0.32, cutoff: 2100 });
    for (let j = 0; j < 4; j++) {
      const bt = t0 + j * B;
      if (bt >= 14.35 && bt < 15.50) continue;
      subBass(m, MU, bt, NOTE(bNote), { dur: 0.30, gain: 0.19, drive: 0.22 });
    }
    const arp = pNotes.concat([pNotes[2], pNotes[1]]);
    for (let k = 0; k < 16; k++) {
      const pt = t0 + k * 0.125;
      if (pt >= 14.35 && pt < 15.45) continue;
      pluck(m, MU, pt, NOTE(arp[k % arp.length]) * 2, {
        dur: 0.13, gain: 0.032, bright: 3400, pan: ((k % 4) - 1.5) * 0.16,
      });
    }
  }
  // 21.0..21.45s resolution chord
  subBass(m, MU, 21.0, NOTE('C2'), { dur: 0.35, gain: 0.18, drive: 0.18 });

  // Exact event SFX
  swipe(m, SF, 9.00, { dur: 0.32, f0: 420, f1: 2400, gain: 0.055 });
  // 7 parallel clock chimes (9.20..12.80s)
  for (let c = 0; c < 7; c++) uiClick(m, SF, 9.20 + c * 0.55, { freq: 1450 + c * 150, gain: 0.045 });
  // 14.40s: Branch Hazard stall thud + 15.50s self-heal chime!
  thud(m, SF, 14.40, { gain: 0.22, f0: 115, f1: 36, dur: 0.42 });
  uiClick(m, SF, 14.42, { freq: 520, gain: 0.07 });
  chime(m, SF, 15.50, NOTE('G5'), { gain: 0.048, dur: 0.70 });
  // 17.50s: Final comparison reveal
  swipe(m, SF, 17.48, { dur: 0.30, f0: 460, f1: 2100, gain: 0.05 });
  chime(m, SF, 18.40, NOTE('C6'), { gain: 0.045, dur: 0.85 });

  // 21.50-24.00s: SUDDEN -15 dB SPACIOUS TAIL!
  warmPad(m, MU, 21.50, 23.95, ['C3', 'G3', 'D4', 'E4'].map(NOTE), { gain: 0.016, attack: 0.18, release: 1.7, cutoff: 1200 });
  glass(m, SF, 21.52, NOTE('C6'), { gain: 0.030, dur: 2.2 });
}

install(score, { reverb: 0.24, irSec: 2.1, irDamp: 0.70, preDelay: 0.014, warmth: 0.14 });
