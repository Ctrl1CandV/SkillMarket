// 15-opener-scale-lock soundtrack: 120 BPM punchy architectural opener -> 6.80s locking impact + spacious glass tail!
import { install, NOTE, kick, clap, hat, subBass, pluck, warmPad, impact, thud, tick, swipe, riser, glass, chime } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.78;
  SF.gain.value = 1.9;
  const B = 0.50; // exact 120 BPM

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.02);
  m.master.gain.setValueAtTime(1, dur - 0.55);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // 0.00s: Massive scale-open thud; 0.50s: razor snap into void!
  thud(m, SF, 0.00, { freq: 72, gain: 0.30, dur: 0.28 });
  tick(m, SF, 0.50, { freq: 3400, gain: 0.08, dur: 0.03 });
  glass(m, SF, 0.50, NOTE('E6'), { gain: 0.035, dur: 0.65 });

  // 1.00-6.50s: Crisp kinetic electronic groove (stops dead before 6.80s lock!)
  for (let i = 2; i < 13; i++) { // 1.00s .. 6.00s
    const t = i * B;
    kick(m, MU, t, { gain: i >= 5 ? 0.42 : 0.30, f0: 145, f1: 44, dur: 0.30 });
    if (i % 2 === 1) clap(m, MU, t, { gain: 0.14 });
    hat(m, MU, t + 0.25, { gain: 0.036, dur: 0.04 });
    subBass(m, MU, t, NOTE(i < 5 ? 'E1' : i < 9 ? 'C1' : 'D1'), { dur: 0.36, gain: 0.18, drive: 0.22 });
  }

  // Multi-cell grid step clicks (1.50s -> 4 cells, 2.00s -> 12 cells)
  swipe(m, SF, 1.00, { dur: 0.24, f0: 500, f1: 1900, gain: 0.05 });
  tick(m, SF, 1.50, { freq: 2400, gain: 0.07, dur: 0.03 });
  tick(m, SF, 2.00, { freq: 2900, gain: 0.08, dur: 0.03 });

  // Syllable scatter & 0.25s paper/crimson flash pops (2.50, 3.50, 3.75, 4.00s)
  swipe(m, SF, 2.52, { dur: 0.32, f0: 420, f1: 2200, gain: 0.055 });
  thud(m, SF, 3.50, { freq: 95, gain: 0.22, dur: 0.18 });
  thud(m, SF, 3.75, { freq: 118, gain: 0.24, dur: 0.18 });
  tick(m, SF, 4.00, { freq: 2600, gain: 0.07, dur: 0.04 });

  // 4.50s: Shape-relay bar sweep + riser building directly into 6.80s LOCK!
  swipe(m, SF, 4.50, { dur: 0.45, f0: 360, f1: 2800, gain: 0.065 });
  riser(m, SF, 5.40, 1.38, { gain: 0.075, f0: 300, f1: 4800, tone0: 110, tone1: 440 });

  // 6.80s: DEFINITIVE LOCK IMPACT -> SUDDEN SPACIOUS SILENCE + CRYSTALLINE RESOLVE!
  impact(m, SF, 6.80, { gain: 0.48 });
  subBass(m, MU, 6.80, NOTE('E1'), { dur: 1.9, gain: 0.16, drive: 0.15 });
  warmPad(m, MU, 6.80, 8.95, ['E3', 'B3', 'E4', 'G#4'].map(NOTE), { gain: 0.022, attack: 0.15, release: 1.5, cutoff: 1450 });
  chime(m, SF, 6.82, NOTE('E5'), { gain: 0.055, dur: 2.0 });
  glass(m, SF, 6.94, NOTE('B5'), { gain: 0.042, dur: 1.9 });
}

install(score, { reverb: 0.24, irSec: 2.2, irDamp: 0.74, preDelay: 0.012, warmth: 0.12 });
