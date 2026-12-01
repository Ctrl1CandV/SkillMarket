// 23-style-industrial-hardware soundtrack: 24.0s @ 110.0 BPM (Syncopated Analog Hardware Electro-Funk!)
// Completely distinct from 120 BPM House, 132 BPM Swiss Marimba, and 96 BPM Ambient Glass!
import { install, NOTE, kick, clap, hat, subBass, pluck, tick, uiClick, chime, swipe } from '../../../../../video-craft/kit/sound.js';

function score(m, _events, dur) {
  const MU = m.music, SF = m.sfx;
  MU.gain.value = 0.82;
  SF.gain.value = 1.65;
  const B = 60 / 110; // 0.545454s per beat! 16th note = B / 4 = 0.13636s

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.02);
  m.master.gain.setValueAtTime(1, dur - 0.55);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Syncopated 16-step hardware drum & analog synth bass sequencer (bars 0..9 -> 0..21.27s, DEAD STOP at 21.27s!)
  const kickSteps = new Set([0, 3, 6, 10, 12]);
  const clapSteps = new Set([4, 12]);
  const bassNotes = ['A1', null, 'A1', 'C2', null, 'D2', 'E2', null, 'G1', null, 'A1', null, 'C2', 'D2', 'E2', 'G2'];
  const leadNotes = ['A4', 'C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5'];

  const totalSteps = Math.floor(21.20 / (B / 4));
  for (let s = 0; s < totalSteps; s++) {
    const t = s * (B / 4);
    const step16 = s % 16;
    const isIntro = t < 5.45;
    const isMacroKnob = t >= 12.0 && t < 18.55;
    // Filter brightness dynamically sweeps UP during the Act 3 rotary encoder macro turn (12.8..17.6s)!
    const knobSweep = isMacroKnob ? Math.min(1, Math.max(0, (t - 12.8) / 4.6)) : (t >= 18.55 ? 0.95 : 0.45);
    const synthBright = 900 + knobSweep * 4200;

    if (!isIntro) {
      if (kickSteps.has(step16)) {
        kick(m, MU, t, { gain: 0.46, f0: 148, f1: 44, dur: 0.28 });
      }
      if (clapSteps.has(step16)) {
        clap(m, MU, t, { gain: 0.16, pan: step16 === 4 ? -0.08 : 0.08 });
      }
      hat(m, MU, t, { gain: step16 % 2 === 0 ? 0.036 : 0.018, dur: step16 % 4 === 2 ? 0.06 : 0.025 });
    } else if (step16 % 4 === 0) {
      // Intro CAD blueprint clock pulse
      tick(m, MU, t, { freq: 1900, gain: 0.055, dur: 0.025 });
    }

    // Punchy syncopated analog bassline
    const bn = bassNotes[step16];
    if (bn && (!isIntro || step16 % 4 === 0)) {
      subBass(m, MU, t, NOTE(bn), { dur: 0.14, gain: isIntro ? 0.14 : 0.24, drive: 0.30 + knobSweep * 0.35 });
    }

    // Analog sawtooth/triangle funk lead synced to OLED oscilloscope & rotary filter sweep!
    if (!isIntro && (step16 % 2 === 0 || step16 === 15)) {
      const ln = leadNotes[(s >> 1) % leadNotes.length];
      pluck(m, MU, t, NOTE(ln), {
        dur: 0.12, gain: 0.056, bright: synthBright, type: 'sawtooth',
        pan: ((step16 % 4) - 1.5) * 0.14,
      });
    }
  }

  // Exact mechanical hardware Foley!
  // 3.20s: Blueprint-to-Aluminum scan peel
  swipe(m, SF, 3.20, { dur: 0.95, f0: 320, f1: 2400, gain: 0.055 });
  // 12.80..17.20s: Tactile rotary encoder detent clicks!
  for (let d = 0; d < 10; d++) {
    uiClick(m, SF, 12.80 + d * 0.44, { freq: 1450 + d * 140, gain: 0.065 });
  }
  // 18.80..20.20s: 3 patch cable jack plug-in snaps!
  for (let j = 0; j < 3; j++) {
    uiClick(m, SF, 18.80 + j * 0.45, { freq: 1200 + j * 300, gain: 0.085 });
    chime(m, SF, 18.84 + j * 0.45, NOTE(['A5', 'C6', 'E6'][j]), { gain: 0.036, dur: 0.45 });
  }

  // 21.27-24.00s: CRISP INDUSTRIAL HARDWARE POWER-LOCK CHORD + CLEAN SILENCE TAIL!
  uiClick(m, SF, 21.27, { freq: 1850, gain: 0.090 });
  chime(m, SF, 21.29, NOTE('A4'), { gain: 0.045, dur: 1.9 });
  chime(m, SF, 21.33, NOTE('E5'), { gain: 0.042, dur: 1.9 });
  chime(m, SF, 21.37, NOTE('A5'), { gain: 0.035, dur: 2.1 });
}

install(score, { reverb: 0.11, irSec: 1.2, irDamp: 0.80, preDelay: 0.010, warmth: 0.22 });
