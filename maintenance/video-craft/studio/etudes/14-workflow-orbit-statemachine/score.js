// 14-workflow-orbit-statemachine soundtrack:
// 0.0-2.4s Foley mechanical keyboard typing -> 2.45s click+riser -> 3.00s heavy Drop into 16th-note Linear synth arp
// -> 6.80s crisp action check chimes -> 10.00s sudden arp drop into spacious glass pad!
import { install, NOTE, uiClick, tick, riser, impact, kick, hat, subBass, pluck, warmPad, chime, glass, pop, swipe } from '../../../../../video-craft/kit/sound.js';
import { rng } from '../../../../../video-craft/kit/kit.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx, r = rng(104);
  MU.gain.value = 0.72;
  SF.gain.value = 1.9;

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.03);
  m.master.gain.setValueAtTime(1, dur - 0.6);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // 0.0-2.4s: Minimal dark room pad + authentic high-speed mechanical keyboard typing Foley!
  warmPad(m, MU, 0.0, 2.95, ['A2', 'E3', 'B3'].map(NOTE), { gain: 0.018, attack: 0.25, release: 0.4, cutoff: 650 });
  for (let i = 0; i < 36; i++) {
    const kt = 0.22 + i * 0.032 + (r() - 0.5) * 0.008;
    if (kt > 1.55) break;
    uiClick(m, SF, kt, { freq: 1750 + r() * 900, gain: 0.042 + r() * 0.022, crisp: 0.85, pan: (r() - 0.5) * 0.35 });
    tick(m, SF, kt + 0.003, { freq: 650 + r() * 300, gain: 0.018, dur: 0.016 });
  }
  // 2.38s Run button click -> collapse whoosh & riser into 3.00s Drop!
  uiClick(m, SF, 2.38, { freq: 1200, gain: 0.11, crisp: 0.9 });
  riser(m, SF, 2.42, 0.56, { gain: 0.065, f0: 320, f1: 4200, tone0: 140, tone1: 560 });

  // 3.00s: HEAVY BASS DROP -> Precision 16th-note Linear synth arp (3.00 -> 9.85s)!
  impact(m, SF, 3.00, { gain: 0.42 });
  subBass(m, MU, 3.00, NOTE('A1'), { dur: 1.6, gain: 0.22, drive: 0.25 });
  subBass(m, MU, 4.76, NOTE('F1'), { dur: 1.6, gain: 0.22, drive: 0.25 });
  subBass(m, MU, 6.80, NOTE('G1'), { dur: 1.4, gain: 0.20, drive: 0.20 });
  subBass(m, MU, 8.25, NOTE('C2'), { dur: 1.4, gain: 0.22, drive: 0.20 });

  const arpNotes = ['A4', 'E5', 'B4', 'C5', 'E5', 'G5', 'B4', 'E5'];
  for (let k = 0; ; k++) {
    const t = 3.00 + k * 0.125; // exact 16th notes @ 120 BPM!
    if (t >= 9.85) break;
    const bright = t < 6.8 ? 2800 : 4200;
    const g = (t < 6.8 ? 0.036 : 0.028) * (k % 4 === 0 ? 1.25 : 0.85);
    pluck(m, MU, t, NOTE(arpNotes[k % arpNotes.length]), { dur: 0.16, gain: g, bright, pan: Math.sin(k * 0.7) * 0.28 });
    if (k % 4 === 0) kick(m, MU, t, { gain: t < 6.8 ? 0.28 : 0.34, f0: 130, f1: 46, dur: 0.28 });
    if (k % 2 === 1) hat(m, MU, t, { gain: 0.018, dur: 0.03 });
  }

  // State machine step cues (3.88, 4.76, 5.64s)
  for (let s = 1; s <= 3; s++) {
    const st = 3.00 + s * 0.88;
    swipe(m, SF, st - 0.04, { dur: 0.18, f0: 600, f1: 1800, gain: 0.035 });
    uiClick(m, SF, st + 0.28, { freq: 1800 + s * 250, gain: 0.07 });
  }

  // Act 3 bright UI flip (6.80s) + 4 countable action check ticks + reaction pop (8.78s)
  swipe(m, SF, 6.78, { dur: 0.22, f0: 500, f1: 2600, gain: 0.05 });
  ['E5', 'G5', 'A5', 'B5'].forEach((n, i) => chime(m, SF, 6.90 + i * 0.26, NOTE(n), { gain: 0.038, dur: 0.65 }));
  pop(m, SF, 8.78, { f0: 420, f1: 1180, gain: 0.09, dur: 0.10 });
  chime(m, SF, 8.80, NOTE('E6'), { gain: 0.055, dur: 1.1 });

  // 10.00-12.00s: Sudden arp drop into spacious resolution!
  warmPad(m, MU, 10.00, 11.95, ['A2', 'E3', 'B3', 'E4'].map(NOTE), { gain: 0.020, attack: 0.18, release: 1.3, cutoff: 1250 });
  glass(m, SF, 10.02, NOTE('A5'), { gain: 0.038, dur: 1.9 });
}

install(score, { reverb: 0.22, irSec: 2.0, irDamp: 0.75, preDelay: 0.012, warmth: 0.10 });
