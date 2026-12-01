// 17-promo-mobile-app-story soundtrack: 24.0s @ 120.0 BPM
// Warm tactile marimba/pluck groove + Foley taps -> 21.00s sudden -14 dB drum-drop end card
import { install, NOTE, kick, clap, hat, subBass, warmPad, pluck, sidechain, uiClick, glass, chime, swipe } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.78;
  SF.gain.value = 1.65;
  const B = 0.50; // 120.0 BPM

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.03);
  m.master.gain.setValueAtTime(1, dur - 0.60);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // 0.00-1.95s: Warm quiet organic intro pad + breathy acoustic pulse (no drums yet!)
  warmPad(m, MU, 0.0, 2.2, ['F3', 'A3', 'C4', 'E4'].map(NOTE), { gain: 0.032, attack: 0.25, release: 0.5, cutoff: 1100 });
  chime(m, SF, 0.15, NOTE('C5'), { gain: 0.035, dur: 1.2 });

  // 1.50s: Ring morphs into phone -> tactile click + soft whoosh
  uiClick(m, SF, 1.50, { freq: 1500, gain: 0.07 });
  swipe(m, SF, 1.54, { dur: 0.36, f0: 320, f1: 1400, gain: 0.045 });

  // 2.00-20.95s: Tactile groove (beats 4..41) — DEAD STOP at 21.00s!
  const kickTimes = [];
  for (let i = 4; i < 42; i++) {
    const t = i * B;
    const isSprint = t >= 19.50;
    const isCalm = t >= 10.50 && t < 16.50;
    kick(m, MU, t, { gain: isSprint ? 0.48 : (isCalm ? 0.32 : 0.40), f0: 132, f1: 46, dur: 0.32 });
    kickTimes.push(t);
    if (i % 2 === 1) clap(m, MU, t, { gain: isSprint ? 0.16 : (isCalm ? 0.09 : 0.13), pan: i % 4 === 1 ? -0.06 : 0.06 });
    hat(m, MU, t + B * 0.5, { gain: isCalm ? 0.028 : 0.042, dur: 0.045 });
    if (i >= 8 && !isCalm) {
      hat(m, MU, t + B * 0.25, { gain: 0.015, dur: 0.03 });
      hat(m, MU, t + B * 0.75, { gain: 0.018, dur: 0.03 });
    }
  }
  sidechain(MU, kickTimes, { depth: -6.5, attack: 0.008, release: 0.22 });

  // Warm major-7th harmonic progression (bars of 2.0s from 2.0 to 21.0s)
  const bars = [
    [2.0,  'F1', ['F2', 'C3', 'E3', 'A3'],  1400],
    [4.0,  'D2', ['D3', 'A3', 'C4', 'F4'],  1800],
    [6.0,  'Bb1',['Bb2','F3', 'A3', 'D4'],  1950],
    [8.0,  'C2', ['C3', 'G3', 'Bb3','E4'],  2000],
    [10.0, 'F1', ['F2', 'C3', 'E3', 'A3'],  1500],
    [12.0, 'D2', ['D3', 'A3', 'C4', 'F4'],  1550],
    [14.0, 'G1', ['G2', 'D3', 'F3', 'Bb3'], 1650],
    [16.0, 'C2', ['C3', 'G3', 'B3', 'E4'],  2100],
    [18.0, 'Bb1',['Bb2','F3', 'A3', 'D4'],  2400],
  ];
  for (const [t0, bNote, pNotes, cut] of bars) {
    warmPad(m, MU, t0, t0 + 2.15, pNotes.map(NOTE), { gain: 0.040, attack: 0.14, release: 0.35, cutoff: cut });
    for (let j = 0; j < 4; j++) {
      subBass(m, MU, t0 + j * B, NOTE(bNote), { dur: 0.34, gain: 0.17, drive: 0.16 });
    }
    const arp = pNotes.concat([pNotes[2]]);
    for (let k = 0; k < 8; k++) {
      pluck(m, MU, t0 + k * 0.25, NOTE(arp[k % arp.length]) * 2, {
        dur: 0.24, gain: t0 >= 10 && t0 < 16 ? 0.028 : 0.038, bright: 2800, pan: (k % 2 ? 0.20 : -0.20),
      });
    }
  }
  // 20.0..20.96s final sprint chord
  warmPad(m, MU, 20.0, 20.96, ['C3', 'G3', 'B3', 'E4'].map(NOTE), { gain: 0.046, attack: 0.06, release: 0.15, cutoff: 2600 });
  subBass(m, MU, 20.0, NOTE('C2'), { dur: 0.42, gain: 0.20, drive: 0.20 });

  // === TACTILE APP INTERACTION SFX ===
  // 4.50s: Voice pill collapses into 3 staggered task cards (4.60, 4.75, 4.90s)
  uiClick(m, SF, 4.50, { freq: 1800, gain: 0.075 });
  ['F5', 'A5', 'C6'].forEach((n, i) => chime(m, SF, 4.60 + i * 0.15, NOTE(n), { gain: 0.040, dur: 0.55 }));
  // 6.40s: Tap Design Review card -> expand
  uiClick(m, SF, 6.40, { freq: 1650, gain: 0.08 });
  // 8.20s: Tap checkbox on Ping Kai -> crisp completion chime
  uiClick(m, SF, 8.20, { freq: 2200, gain: 0.085 });
  chime(m, SF, 8.28, NOTE('C6'), { gain: 0.048, dur: 0.70 });
  // 10.60s: Horizontal page swipe to Insights
  swipe(m, SF, 10.60, { dur: 0.30, f0: 420, f1: 1850, gain: 0.055 });
  // 12.10..13.00s: Weekly bars springing up subtle ticks
  for (let b = 0; b < 5; b++) uiClick(m, SF, 12.10 + b * 0.12, { freq: 1200 + b * 140, gain: 0.028 });
  // 15.05s: Dynamic Island notification drop-in
  chime(m, SF, 15.05, NOTE('E6'), { gain: 0.045, dur: 0.65 });
  // 16.55s: Cards fan out into motif
  swipe(m, SF, 16.55, { dur: 0.38, f0: 500, f1: 2100, gain: 0.05 });
  // 19.50, 20.00, 20.50s: 3 contrast word punches
  for (let i = 0; i < 3; i++) uiClick(m, SF, 19.50 + i * 0.50, { freq: 1550 + i * 260, gain: 0.075 });

  // 21.00-24.00s: SUDDEN -14 dB DRUM-DROP END CARD!
  warmPad(m, MU, 21.00, 23.95, ['F3', 'C4', 'E4', 'A4'].map(NOTE), { gain: 0.017, attack: 0.16, release: 1.8, cutoff: 1300 });
  glass(m, SF, 21.02, NOTE('F6'), { gain: 0.032, dur: 2.4 });
}

install(score, { reverb: 0.22, irSec: 2.0, irDamp: 0.72, preDelay: 0.012, warmth: 0.18 });
