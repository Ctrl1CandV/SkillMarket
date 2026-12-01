// 12-lesson-anchor-morph soundtrack: calm precision felt piano + subtle harmonic swell + crisp geometric node cues.
import { install, NOTE, piano, warmPad, subBass, glass, chime, thud, swipe, tick } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.62;
  SF.gain.value = 1.8;

  // Clean fade in/out
  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.25);
  m.master.gain.setValueAtTime(1, dur - 0.9);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Harmonic progression tracks the 4 geometric states:
  // 0.0-4.5s: Cmaj9 (calm open clarity)
  // 4.5-7.4s: Am(add9) -> F#dim tension (singular collapse det=0)
  // 7.4-12.0s: Fmaj9 -> Cmaj9 luminous resolution (orientation flip + takeaway)
  warmPad(m, MU, 0.0, 4.6, ['C3', 'G3', 'B3', 'D4'].map(NOTE), { gain: 0.026, attack: 0.5, release: 0.9, cutoff: 1100 });
  warmPad(m, MU, 4.4, 7.5, ['A2', 'E3', 'B3', 'C4'].map(NOTE), { gain: 0.030, attack: 0.4, release: 0.8, cutoff: 820 });
  warmPad(m, MU, 7.3, 11.8, ['F2', 'C3', 'G3', 'A3', 'E4'].map(NOTE), { gain: 0.028, attack: 0.5, release: 1.4, cutoff: 1350 });

  subBass(m, MU, 0.05, NOTE('C2'), { dur: 2.2, gain: 0.07 });
  subBass(m, MU, 3.40, NOTE('G1'), { dur: 1.4, gain: 0.08 });
  subBass(m, MU, 6.30, NOTE('A1'), { dur: 1.6, gain: 0.10 });
  subBass(m, MU, 9.40, NOTE('F1'), { dur: 2.4, gain: 0.08 });

  // Felt piano pulse markers
  const notes = [
    [0.10, 'E4', 0.045, -0.12], [0.85, 'G4', 0.038, 0.10],
    [1.40, 'B4', 0.045, -0.15], [2.40, 'D5', 0.042, 0.12], [3.40, 'E5', 0.055, 0.0],
    [4.50, 'C5', 0.042, -0.10], [5.40, 'B4', 0.038, 0.08], [6.30, 'A4', 0.052, 0.0],
    [7.40, 'G4', 0.042, -0.12], [8.40, 'B4', 0.044, 0.10], [9.40, 'E5', 0.056, 0.0],
    [10.20, 'G5', 0.040, 0.14],
  ];
  for (const [t, n, g, pan] of notes) piano(m, MU, t, NOTE(n), { dur: 2.6, gain: g, bright: 0.72, pan });

  // Millisecond-synced geometric transition cues
  // 1.4s morph1 starts -> 3.4s lands at det=+2.50
  swipe(m, SF, 1.40, { dur: 0.55, f0: 360, f1: 1200, gain: 0.035 });
  chime(m, SF, 3.40, NOTE('G5'), { gain: 0.055, dur: 1.5 });
  tick(m, SF, 3.40, { freq: 2400, gain: 0.03, dur: 0.03 });

  // 4.5s morph2 starts -> 6.3s collapses to det=0.00 (singular thud!)
  swipe(m, SF, 4.50, { dur: 0.50, f0: 1100, f1: 280, gain: 0.04 });
  thud(m, SF, 6.30, { freq: 82, gain: 0.22, dur: 0.30 });
  tick(m, SF, 6.30, { freq: 1600, gain: 0.04, dur: 0.04 });

  // 7.4s morph3 starts -> 9.4s flips to det=-2.50 (crystalline glass!)
  swipe(m, SF, 7.40, { dur: 0.60, f0: 340, f1: 1600, gain: 0.04 });
  glass(m, SF, 9.40, NOTE('D6'), { gain: 0.055, dur: 2.0 });
  chime(m, SF, 9.52, NOTE('A5'), { gain: 0.04, dur: 1.8 });
}

install(score, { reverb: 0.24, irSec: 2.2, irDamp: 0.78, preDelay: 0.014, warmth: 0.08 });
