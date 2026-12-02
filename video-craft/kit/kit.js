// kit.js — deterministic, seekable animation helpers. Every value is a pure function of time.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));

// cubic-bezier easing, same approach as WebKit UnitBezier (Newton + bisection)
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  const solve = (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-6) return t;
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1; t = x;
    while (lo < hi) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) return t;
      if (x > v) lo = t; else hi = t;
      t = (lo + hi) / 2;
      if (hi - lo < 1e-7) break;
    }
    return t;
  };
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : sy(solve(x)));
}

export const ease = {
  linear: (t) => t,
  out: bezier(0.16, 1, 0.3, 1),      // expo-like out: entrances, landings
  outSoft: bezier(0.22, 1, 0.36, 1), // quint out
  in: bezier(0.7, 0, 0.84, 0),       // exits
  inOut: bezier(0.65, 0, 0.35, 1),   // camera moves, travel
  inOutSoft: bezier(0.45, 0, 0.55, 1),
  back: bezier(0.34, 1.56, 0.64, 1), // small overshoot
};

// progress of a segment that starts at t0 and lasts dur seconds
export const seg = (t, t0, dur, e = ease.out) => e(clamp((t - t0) / dur));
// progress across absolute interval [t0, t1] (avoids confusing duration with end time)
export const span = (t, t0, t1, e = ease.out) => e(clamp((t - t0) / Math.max(1e-6, t1 - t0)));
// Material 3 / Carbon UI motion presets for crisp 60fps micro-interactions (70–350 ms)
export const uiMotion = {
  decel: bezier(0.05, 0.7, 0.1, 1.0),
  std:   bezier(0.2, 0.0, 0.0, 1.0),
  snap:  bezier(0.0, 0.0, 0.2, 1.0),
  spring:(s) => spring(s, { stiffness: 320, damping: 24 }),
};
// Smoothly zoom a 2D canvas onto focal point (fx, fy) at magnification `scale` (e.g. 1.8–2.4)
export function macroFocus(ctx, W, H, fx, fy, scale, p) {
  const s = lerp(1, scale, p);
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(s, s);
  ctx.translate(-lerp(W * 0.5, fx, p), -lerp(H * 0.5, fy, p));
}

// keyframe track: keys = [[t, value, easeIntoThisKey?], …]; log = interpolate in log space (zoom, altitude)
export function kf(t, keys, log = false) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i], [t0, v0] = keys[i - 1];
    if (t <= t1) { const p = (e || ease.inOut)(clamp((t - t0) / Math.max(1e-6, t1 - t0))); return log ? Math.exp(lerp(Math.log(v0), Math.log(v1), p)) : lerp(v0, v1, p); }
  }
  return keys[keys.length - 1][1];
}

// damped spring step response (0 → 1), s = seconds since start
export function spring(s, { stiffness = 170, damping = 26, mass = 1 } = {}) {
  if (s <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const z = damping / (2 * Math.sqrt(stiffness * mass));
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * s) * (Math.cos(wd * s) + (z * w0 / wd) * Math.sin(wd * s));
  }
  if (z === 1) return 1 - Math.exp(-w0 * s) * (1 + w0 * s);
  const r1 = -w0 * (z - Math.sqrt(z * z - 1)), r2 = -w0 * (z + Math.sqrt(z * z - 1));
  return 1 + (r2 * Math.exp(r1 * s) - r1 * Math.exp(r2 * s)) / (r1 - r2);
}

// seeded RNG (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// colors
export function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
export const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };

// load fonts before the first frame
// a missing file only warns: CSS font stacks should list system fallbacks (see FONT_STACK)
export async function loadFonts(list) {
  await Promise.all(list.map(async ([family, url, desc]) => {
    try { const f = new FontFace(family, `url(${url})`, desc || {}); await f.load(); document.fonts.add(f); }
    catch { console.warn(`font not loaded: ${family} from ${url} — using fallbacks`); }
  }));
  await document.fonts.ready;
}
export const FONT_STACK = {
  sans: '"Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif',
};

// ---- following a recording (data from kit/songmap.py; load the JSON with an import or inline it)
// value of a sampled curve at t, linear between samples: envAt(map.env.rms, map.env.fps, t)
export function envAt(curve, fps, t) {
  const x = clamp(t * fps, 0, curve.length - 1), i = Math.floor(x), f = x - i;
  return lerp(curve[i], curve[Math.min(i + 1, curve.length - 1)], f);
}
// 1 at the most recent hit, decaying to 0 over `decay` seconds; hits = [t, …] or [[t, strength], …]
export function pulse(hits, t, decay = 0.25, minStrength = 0) {
  let lo = 0, hi = hits.length - 1, last = -1;
  const at = (k) => (Array.isArray(hits[k]) ? hits[k][0] : hits[k]);
  while (lo <= hi) { const m = (lo + hi) >> 1; if (at(m) <= t) { last = m; lo = m + 1; } else hi = m - 1; }
  while (last >= 0 && Array.isArray(hits[last]) && hits[last][1] < minStrength) last--;
  if (last < 0) return 0;
  const s = Array.isArray(hits[last]) ? hits[last][1] : 1;
  return s * Math.exp(-(t - at(last)) / Math.max(1e-3, decay) * 3);
}
// where t sits in the song: beat and bar counts with 0–1 phases, the section, smoothed energies
export function songAt(map, t) {
  const idx = (arr) => { let lo = 0, hi = arr.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
  const phase = (arr, k) => (k < 0 || k >= arr.length - 1 ? 0 : clamp((t - arr[k]) / (arr[k + 1] - arr[k])));
  const b = idx(map.beats), d = idx(map.downbeats);
  const section = map.sections.find((s) => t >= s.t0 && t < s.t1) || map.sections[map.sections.length - 1];
  const e = map.env;
  return {
    beat: b, beatPhase: phase(map.beats, b), bar: d, barPhase: phase(map.downbeats, d),
    section, sectionPhase: clamp((t - section.t0) / (section.t1 - section.t0)),
    energy: envAt(e.rms, e.fps, t), low: envAt(e.low, e.fps, t), high: envAt(e.high, e.fps, t),
    // accents: about one strong hit a bar (songmap keeps the strongest per beat, top 15 % of their neighbourhood)
    kick: map.accents ? pulse(map.accents.low, t, 0.22) : pulse(map.hits.low, t, 0.22, 0.6),
    snap: map.accents ? pulse(map.accents.high, t, 0.12) : pulse(map.hits.high, t, 0.12, 0.6),
    line: map.lyrics ? map.lyrics.lines.find((l) => t >= l.t0 && t < l.t1) || null : null,
  };
}

// start time of the output frame that contains t. Use it for content that must change only on
// whole frames (readouts, counters, typed text) so subframe motion blur (`render.mjs --shutter`)
// never averages two different strings into a ghost; keep positions and colours on the continuous t.
export function frameTime(t, fps = (typeof window !== 'undefined' && window.__video?.fps) || 30) {
  return Math.floor(t * fps + 1e-6) / fps;
}

// register the seek entry point used by the renderer.
// captions: true | { size, bottom, maxChars, style } burns meta.cues into the picture as a bottom caption line
// (lessons and science explainers: Douyin / Bilibili ignore soft subtitle tracks inside the MP4).
export function register({ duration, fps = 30, width, height, seek, meta = {}, captions = false }) {
  window.__video = { duration, fps, width, height, meta };
  const caption = captions ? mountCaptions(meta.cues || [], { width, height, fps, ...(captions === true ? {} : captions) }) : null;
  window.__seek = (t) => {
    caption?.(t);
    const frame = seek(t);
    return frame && typeof frame.then === 'function' ? frame.then(() => true) : true;
  };
}

// ---- burned-in captions
const CAPTION_BREAK = /(?<=[？！?!])\s*|[，。；、：]+|[,.;:](?!\d)\s*/; // keep ？！ (they carry tone), drop the rest; 0.92 / 1,000 / 10:30 stay whole
const capWidth = (s) => [...s].reduce((n, ch) => n + (/[⺀-￿]/.test(ch) ? 1 : 0.55), 0);
const capNorm = (s) => String(s || '').toLowerCase().replace(/[^一-鿿\w]/g, '');

// Split narration cues [{ t0, t1, text, words? }] into one-line captions of at most maxChars (CJK = 1, Latin ≈ 0.55):
// break at punctuation first, drop commas and full stops (they become spaces) but keep ？ and ！, and time each line from the cue's word timings
// (lesson.js buildTimeline keeps them; times relative to the cue) or, without words, by character share.
export function captionChunks(cues, { maxChars = 22 } = {}) {
  const out = [];
  for (const c of cues) {
    if (!c || !c.text || !(c.t1 > c.t0)) continue;
    const lines = [];
    let line = '';
    for (let part of String(c.text).split(CAPTION_BREAK).map((s) => s.trim()).filter(Boolean)) {
      while (capWidth(part) > maxChars) { // a phrase longer than a line: hard split
        let k = 0, w = 0;
        for (const ch of part) { w += capWidth(ch); if (w > maxChars) break; k += ch.length; }
        if (line) { lines.push(line); line = ''; }
        lines.push(part.slice(0, k)); part = part.slice(k);
      }
      if (!part) continue;
      if (line && capWidth(line) + 1 + capWidth(part) > maxChars) { lines.push(line); line = part; }
      else line = line ? `${line} ${part}` : part;
    }
    if (line) lines.push(line);
    // character offset of each line in the normalised cue text → time
    const total = Math.max(1, capNorm(c.text).length);
    const spans = [];
    let acc = 0;
    for (const w of Array.isArray(c.words) ? c.words : []) {
      const n = capNorm(w.w).length;
      if (n) { spans.push({ a: acc, b: acc + n, t: w.t0 }); acc += n; }
    }
    const timeAt = (off) => {
      const hit = spans.length && acc >= total * 0.8 ? spans.find((s) => s.b > off) : null;
      return hit ? c.t0 + hit.t : c.t0 + (c.t1 - c.t0) * (off / total);
    };
    let off = 0, prev = c.t0 - 1;
    const starts = lines.map((l) => {
      const t = off === 0 ? c.t0 : Math.min(Math.max(timeAt(off), prev + 0.4), c.t1 - 0.4); // every line stays up ≥ 0.4 s
      off += capNorm(l).length; prev = t; return t;
    });
    lines.forEach((text, i) => out.push({ t0: +starts[i].toFixed(3), t1: +(i + 1 < lines.length ? starts[i + 1] : c.t1).toFixed(3), text }));
  }
  return out;
}

function mountCaptions(cues, { width = 1920, height = 1080, fps = 30, size, bottom, maxChars, style = {} }) {
  const px = size ?? Math.round(Math.min(width, height) / 22.5); // 48 px at 1080p
  const chunks = captionChunks(cues, { maxChars: maxChars ?? Math.floor((width * 0.8) / px) });
  const el = document.createElement('div');
  el.id = document.getElementById('captions') ? 'vo-captions' : 'captions'; // a page may already show imported SRT in #captions
  Object.assign(el.style, {
    position: 'fixed', left: '50%', bottom: `${bottom ?? Math.round(height * 0.075)}px`, transform: 'translateX(-50%)',
    maxWidth: `${Math.round(width * 0.86)}px`, whiteSpace: 'nowrap', zIndex: 2147483000, pointerEvents: 'none',
    font: `500 ${px}px/1.3 ${FONT_STACK.sans}`, color: '#fff', letterSpacing: '0.02em',
    // a translucent dark plate keeps white text readable on paper-white stages too (a glow alone washed out there)
    padding: '0.12em 0.55em', borderRadius: '0.28em', background: 'rgba(12,16,22,0.62)',
    textShadow: '0 1px 2px rgba(0,0,0,.5)', ...style,
  });
  document.body.appendChild(el);
  return (t) => {
    const ft = frameTime(t, fps);
    const hit = chunks.find((k) => ft >= k.t0 && ft < k.t1);
    el.textContent = hit ? hit.text : '';
    el.style.visibility = hit ? 'visible' : 'hidden';
  };
}
