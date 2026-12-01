// 13-promo-sizzle-popout soundtrack: 120.0 BPM Synth-House constant drive (0-10s) -> -12 dB drum-drop end card (10-12s).
import { install, NOTE, kick, clap, hat, subBass, warmPad, pluck, sidechain, uiClick, glass, chime, swipe } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.78;
  SF.gain.value = 1.6;
  const B = 0.50; // exact 120.0 BPM!

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.03);
  m.master.gain.setValueAtTime(1, dur - 0.55);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Four-on-the-floor kick + clap + 16th hi-hat from 0.00 to 9.75s (STOPS SHARP BEFORE 10.00s!)
  const kickTimes = [];
  for (let i = 0; i < 20; i++) { // beats 0..19 (0.00..9.50s)
    const t = i * B;
    kick(m, MU, t, { gain: i < 4 ? 0.36 : 0.44, f0: 140, f1: 45, dur: 0.34 });
    kickTimes.push(t);
    if (i % 2 === 1) clap(m, MU, t, { gain: i < 4 ? 0.11 : 0.15, pan: (i % 4 === 1 ? -0.06 : 0.06) });
    hat(m, MU, t + B * 0.5, { gain: 0.042, dur: 0.05 });
    if (i >= 4) {
      hat(m, MU, t + B * 0.25, { gain: 0.016, dur: 0.03 });
      hat(m, MU, t + B * 0.75, { gain: 0.020, dur: 0.03 });
    }
  }
  sidechain(MU, kickTimes, { depth: -7.5, attack: 0.008, release: 0.24 });

  // Driving bass & harmonic pads (bars of 2.0s)
  const bars = [
    [0.0, 'D2', ['D3', 'A3', 'F4']],
    [2.0, 'Bb1', ['Bb2', 'F3', 'D4']],
    [4.0, 'G1', ['G2', 'D3', 'F3', 'A3']],
    [6.0, 'A1', ['A2', 'E3', 'G3', 'C4']],
    [8.0, 'D2', ['D3', 'A3', 'C4', 'E4']],
  ];
  for (const [t0, bNote, pNotes] of bars) {
    warmPad(m, MU, t0, t0 + 2.1, pNotes.map(NOTE), { gain: 0.042, attack: 0.14, release: 0.35, cutoff: t0 >= 4 ? 1900 : 1200 });
    for (let j = 0; j < 4; j++) {
      subBass(m, MU, t0 + j * B, NOTE(bNote), { dur: 0.32, gain: 0.18, drive: 0.22 });
    }
    // 8th/16th bright synth pluck arp
    const arp = pNotes.concat([pNotes[1]]);
    for (let k = 0; k < 8; k++) {
      const pt = t0 + k * 0.25;
      pluck(m, MU, pt, NOTE(arp[k % arp.length]) * 2, {
        dur: 0.22, gain: t0 < 2 ? 0.048 : 0.036, bright: 3200, pan: (k % 2 ? 0.22 : -0.22),
      });
    }
  }

  // Exact tactile UI SFX synced to visual events
  // 2.0-3.5s: 4 list jumps (1 per beat)
  for (let i = 0; i < 4; i++) uiClick(m, SF, 2.0 + i * 0.50, { freq: 1400 + i * 180, gain: 0.055 });
  // 4.00s: emerald brand card impact
  swipe(m, SF, 3.96, { dur: 0.22, f0: 500, f1: 2200, gain: 0.05 });
  // 5.45s: click Optical Precision -> popout open
  uiClick(m, SF, 5.45, { freq: 1850, gain: 0.08 });
  swipe(m, SF, 5.48, { dur: 0.32, f0: 420, f1: 1600, gain: 0.04 });
  // 5.95-7.65s: 5 slider stop ticks
  for (let s = 0; s < 5; s++) uiClick(m, SF, 5.95 + s * 0.42, { freq: 1200 + s * 280, gain: 0.05 });
  // 8.25s: click lightning -> 3 staggered check chimes (8.35, 8.50, 8.65s)
  uiClick(m, SF, 8.25, { freq: 2400, gain: 0.08 });
  ['D5', 'F#5', 'A5'].forEach((n, i) => chime(m, SF, 8.35 + i * 0.15, NOTE(n), { gain: 0.045, dur: 0.9 }));

  // 10.00-12.00s: SUDDEN DRUM DROP (-12 dB airy spacious tail!)
  warmPad(m, MU, 10.00, 11.95, ['D3', 'A3', 'F#4', 'A4'].map(NOTE), { gain: 0.018, attack: 0.20, release: 1.4, cutoff: 1400 });
  glass(m, SF, 10.02, NOTE('D6'), { gain: 0.032, dur: 1.9 });
}

install(score, { reverb: 0.20, irSec: 1.9, irDamp: 0.72, preDelay: 0.012, warmth: 0.14 });
