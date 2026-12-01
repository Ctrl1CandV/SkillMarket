// 22-style-glass-botanical soundtrack: 24.0s @ 96.0 BPM (lush airy daylight ambient-acoustic!)
// Zero house kicks, zero claps, zero frantic 16th hats — pure electric piano, crystalline glass bells, soft breathy pads!
import { install, NOTE, epiano, warmPad, glass, chime, bass, swipe, uiClick } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.84;
  SF.gain.value = 1.45;
  const B = 60 / 96; // 0.625s per unhurried beat!

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.08);
  m.master.gain.setValueAtTime(1, dur - 1.10);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.03);

  // Lush open major-9th / Lydian chord progression (Ab-maj9 -> F-min9 -> Db-maj9 -> Eb-add9)
  const prog = [
    [0.0,   'Ab1', ['Ab2', 'Eb3', 'G3',  'Bb3', 'C4']],
    [5.0,   'F1',  ['F2',  'C3',  'G3',  'Ab3', 'Eb4']],
    [10.0,  'Db1', ['Db2', 'Ab2', 'Eb3', 'F3',  'C4']],
    [15.0,  'Eb1', ['Eb2', 'Bb2', 'F3',  'G3',  'D4']],
    [19.5,  'Ab1', ['Ab2', 'Eb3', 'Bb3', 'C4',  'G4']],
  ];

  for (let i = 0; i < prog.length; i++) {
    const [t0, bNote, notes] = prog[i];
    const t1 = Math.min(dur - 0.1, (prog[i + 1] ? prog[i + 1][0] : dur) + 0.6);
    const isTail = i === prog.length - 1;
    // Silky airy daylight pad
    warmPad(m, MU, t0, t1, notes.slice(0, 4).map(NOTE), {
      gain: isTail ? 0.024 : 0.044, attack: 0.75, release: 1.4, cutoff: isTail ? 1100 : 1650,
    });
    // Deep warm organic bass swell on bar starts (no club kick!)
    if (!isTail) {
      bass(m, MU, t0, NOTE(bNote), { dur: 1.8, gain: 0.16 });
      if (t0 + 2.5 < t1 - 0.5) bass(m, MU, t0 + 2.5, NOTE(bNote) * 1.5, { dur: 1.4, gain: 0.10 });
    }
    // Gentle unhurried electric-piano arpeggiated voicing (96 BPM floating melody!)
    if (!isTail) {
      notes.forEach((n, k) => {
        const nt = t0 + k * B * 0.75;
        if (nt < t1 - 0.5) {
          epiano(m, MU, nt, NOTE(n), { gain: 0.064, dur: 2.2, pan: (k - 2) * 0.14 });
        }
      });
      // Delicate high glass sparkle on beat 4
      glass(m, MU, t0 + B * 3.5, NOTE(notes[4]) * 2, { gain: 0.018, dur: 1.9, pan: i % 2 ? 0.25 : -0.25 });
    }
  }

  // Soft liquid-glass tactile interaction sounds
  chime(m, SF, 0.35, NOTE('Eb5'), { gain: 0.032, dur: 1.6 });
  swipe(m, SF, 4.95, { dur: 0.55, f0: 280, f1: 1100, gain: 0.032 }); // space windows unfold
  // 7.60s: Quiet Mode toggle -> serene glass bell + soft exhale sweep
  uiClick(m, SF, 7.60, { freq: 1350, gain: 0.055 });
  chime(m, SF, 7.68, NOTE('Ab5'), { gain: 0.044, dur: 1.5 });
  // 12.20..16.50s: Liquid atmosphere slider gliding across 3 serene presets!
  swipe(m, SF, 11.45, { dur: 0.48, f0: 320, f1: 1250, gain: 0.030 });
  chime(m, SF, 13.10, NOTE('C6'), { gain: 0.036, dur: 1.4 });
  chime(m, SF, 15.10, NOTE('Eb6'), { gain: 0.038, dur: 1.5 });
  // 19.50s: Serene daylight pearl convergence
  glass(m, SF, 19.55, NOTE('Ab5'), { gain: 0.038, dur: 2.8 });
  chime(m, SF, 19.85, NOTE('Eb6'), { gain: 0.028, dur: 2.6 });
}

// Lush cathedral-air reverb (0.32!) — opposite of Swiss dry clicks!
install(score, { reverb: 0.32, irSec: 2.6, irDamp: 0.65, preDelay: 0.018, warmth: 0.20 });
