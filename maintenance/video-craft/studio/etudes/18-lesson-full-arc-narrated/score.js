// 18-lesson-full-arc-narrated soundtrack:
// Clean VoxCPM Chinese narration on voice bus + gentle warm felt-piano bed (auto-ducked -9 dB under voice)
// + subtle optical chime/glass cues synced to exact physics milestones!
import { install, voice, NOTE, epiano, warmPad, chime, glass, swipe, thud } from '../../../../../video-craft/kit/sound.js';

function score(m, events, dur) {
  const MU = m.music, SF = m.sfx, VO = m.voice;
  VO.gain.value = 1.35;
  MU.gain.value = 0.24; // restrained under narration!
  SF.gain.value = 1.15;

  m.master.gain.setValueAtTime(0.0001, 0);
  m.master.gain.linearRampToValueAtTime(1, 0.04);
  m.master.gain.setValueAtTime(1, dur - 0.65);
  m.master.gain.linearRampToValueAtTime(0.0001, dur - 0.02);

  // Place all voice cues from scene metadata events (kind === 'cue') + duck music softly underneath
  const cues = events.filter((e) => e.kind === 'cue');
  for (const c of cues) {
    voice(m, c.t0, c.id);
    // Smooth -7 dB music ducking during speech, gentle swell in breathing pauses
    MU.gain.setValueAtTime(0.26, Math.max(0, c.t0 - 0.14));
    MU.gain.linearRampToValueAtTime(0.11, c.t0 + 0.06);
    MU.gain.setValueAtTime(0.11, Math.max(c.t0 + 0.08, c.t1 - 0.05));
    MU.gain.linearRampToValueAtTime(0.26, Math.min(dur - 0.1, c.t1 + 0.28));
  }

  // Gentle restrained felt-piano & ambient pad harmonic arc (D-major / B-minor warm clarity)
  const chords = [
    [0.0,  ['D3', 'A3', 'F#4']],
    [4.5,  ['G2', 'D3', 'B3', 'F#4']],
    [9.5,  ['A2', 'E3', 'C#4', 'G4']],
    [14.5, ['B2', 'F#3', 'D4', 'A4']],
    [19.5, ['G2', 'D3', 'A3', 'B3']],
    [24.0, ['D3', 'A3', 'F#4', 'A4']],
  ];
  for (let i = 0; i < chords.length; i++) {
    const [t0, notes] = chords[i];
    if (t0 >= dur - 0.5) break;
    const t1 = Math.min(dur - 0.15, (chords[i + 1] ? chords[i + 1][0] : dur) + 0.3);
    warmPad(m, MU, t0, t1, notes.map(NOTE), { gain: 0.052, attack: 0.45, release: 0.9, cutoff: 1050 });
    notes.forEach((n, k) => {
      const nt = t0 + k * 0.42;
      if (nt < dur - 0.8) epiano(m, MU, nt, NOTE(n), { gain: 0.048, dur: 1.8, pan: (k - 1) * 0.15 });
    });
  }

  // Physics milestone SFX synced to scene events!
  for (const e of events) {
    if (e.kind === 'chime') chime(m, SF, e.t, NOTE(e.note || 'A5'), { gain: e.gain ?? 0.036, dur: 1.0 });
    else if (e.kind === 'glass') glass(m, SF, e.t, NOTE(e.note || 'D6'), { gain: e.gain ?? 0.034, dur: 1.5 });
    else if (e.kind === 'swipe') swipe(m, SF, e.t, { dur: 0.32, f0: 420, f1: 1850, gain: 0.038 });
    else if (e.kind === 'thud') thud(m, SF, e.t, { gain: 0.095, f0: 110, f1: 48, dur: 0.28 });
  }
}

install(score, { reverb: 0.14, irSec: 1.6, irDamp: 0.78, preDelay: 0.012, warmth: 0.10 });
