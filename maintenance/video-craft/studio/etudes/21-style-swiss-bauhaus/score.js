// 21-style-swiss-bauhaus soundtrack: 24.0s @ 132.0 BPM (dry, crisp Swiss minimal percussion + marimba/woodblock clicks!)
// Completely distinct from 120 BPM dreamy synth-house: brisk, dry, playful geometric staccato!
import { install, NOTE, kick, hat, tick, pluck, bass, uiClick, chime, swipe } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.82;
  SF.gain.value = 1.65;
  const B = 60 / 132; // 0.454545s per beat!

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.02);
  m.master.gain.setValueAtTime(1, dur - 0.55);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Crisp dry syncopated minimal-percussion pattern from beat 0 to beat 46 (0.00..20.91s) -> DEAD STOP at 21.27s!
  const mel = ['C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'F5', 'A5', 'G5', 'D5'];
  const bas = ['C2', 'C2', 'G1', 'A1', 'F1', 'F1', 'G1', 'G1'];

  for (let i = 0; i < 47; i++) {
    const t = i * B;
    const bar = Math.floor(i / 4);
    const beatInBar = i % 4;
    const isIntro = i < 12;
    const isSprint = i >= 38;

    // Punchy dry short kick (tight, zero boomy tail!)
    if (beatInBar === 0 || (!isIntro && beatInBar === 2) || (isSprint && beatInBar === 3)) {
      kick(m, MU, t, { gain: isSprint ? 0.46 : 0.36, f0: 165, f1: 52, dur: 0.16 });
    }
    // Crisp woodblock / rimshot tick on offbeats!
    if (beatInBar === 1 || beatInBar === 3) {
      tick(m, MU, t, { freq: beatInBar === 1 ? 2400 : 3100, gain: 0.095, dur: 0.026, pan: beatInBar === 1 ? -0.18 : 0.18 });
    }
    // Brisk dry closed hi-hats
    hat(m, MU, t + B * 0.5, { gain: isIntro ? 0.026 : 0.042, dur: 0.032 });
    if (!isIntro) {
      hat(m, MU, t + B * 0.25, { gain: 0.015, dur: 0.022 });
      hat(m, MU, t + B * 0.75, { gain: 0.020, dur: 0.022 });
    }

    // Staccato dry geometric bass notes (tight & bouncy!)
    if (beatInBar === 0 || beatInBar === 2) {
      const bn = bas[bar % bas.length];
      bass(m, MU, t, NOTE(bn), { dur: 0.20, gain: 0.22 });
    }
    // Playful dry marimba/pluck motif (triangle staccato, zero washed-out pads!)
    const note = mel[i % mel.length];
    pluck(m, MU, t, NOTE(note), { dur: 0.14, gain: isIntro ? 0.055 : 0.068, bright: 4200, pan: (i % 2 ? 0.28 : -0.28) });
    if (i >= 12 && i % 2 === 0) {
      pluck(m, MU, t + B * 0.5, NOTE(mel[(i + 3) % mel.length]) * 2, { dur: 0.10, gain: 0.030, bright: 4600, pan: (i % 4 ? -0.25 : 0.25) });
    }
  }

  // Exact tactile Swiss mechanical snaps synced to grid splits & breakpoint morphs!
  // Act 1 grid splits
  for (let s = 0; s < 6; s++) uiClick(m, SF, s * B * 2, { freq: 1600 + s * 220, gain: 0.072 });
  // Act 2 live bento column drags
  swipe(m, SF, 5.45, { dur: 0.22, f0: 600, f1: 2400, gain: 0.055 });
  uiClick(m, SF, 7.27, { freq: 2100, gain: 0.075 });
  uiClick(m, SF, 9.09, { freq: 2450, gain: 0.075 });
  // Act 3 responsive breakpoints (Desktop -> Tablet -> Mobile) + Token Matrix swap
  swipe(m, SF, 11.82, { dur: 0.25, f0: 500, f1: 2200, gain: 0.055 });
  uiClick(m, SF, 13.64, { freq: 1850, gain: 0.080 }); // Tablet snap
  uiClick(m, SF, 15.45, { freq: 2350, gain: 0.080 }); // Mobile snap
  chime(m, SF, 16.36, NOTE('G5'), { gain: 0.045, dur: 0.50 });
  // Act 4 geometric shape relay (4 snaps)
  for (let k = 0; k < 4; k++) uiClick(m, SF, 17.27 + k * B * 2, { freq: 1500 + k * 320, gain: 0.078 });

  // 21.27-24.00s: CRISP HIGH-KEY SWISS LOCK (clean dry major triad chime + silent white space!)
  chime(m, SF, 21.27, NOTE('C5'), { gain: 0.050, dur: 1.8 });
  chime(m, SF, 21.33, NOTE('G5'), { gain: 0.042, dur: 1.7 });
  chime(m, SF, 21.39, NOTE('C6'), { gain: 0.038, dur: 1.9 });
}

// Very tight, dry room reverb (0.07!) — razor-crisp Swiss studio precision, zero dreamy wash!
install(score, { reverb: 0.07, irSec: 0.9, irDamp: 0.85, preDelay: 0.008, warmth: 0.04 });
