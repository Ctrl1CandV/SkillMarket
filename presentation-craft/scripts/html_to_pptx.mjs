#!/usr/bin/env node
// html_to_pptx.mjs — Flagship HTML/CSS (1280x720) -> Playwright DOM layout/lint -> Editable PPTX compiler.
//
// Usage:
//   Preview + DOM lint only (fast visual check for pilots/objects):
//     node html_to_pptx.mjs slides.html --preview-only --out-dir out/preview [--scale 1|2]
//
//   Compile to natively editable PPTX (+ OOXML CJK/table/OMML/motion polish):
//     node html_to_pptx.mjs slides.html -o out/deck.pptx [--preview-dir out/preview]
//                           [--cjk-font "Microsoft YaHei"] [--embed-svg]
//                           [--motion-out out/motion.json] [--apply-motion]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PX_PER_IN = 96.0;
const STAGE_W = 1280;
const STAGE_H = 720;

function parseArgs(argv) {
  const opts = {
    input: null,
    output: null,
    force: false,
    previewOnly: false,
    outDir: null,
    previewDir: null,
    scale: null,
    bgFormat: 'jpeg',
    cjkFont: 'Microsoft YaHei',
    embedSvg: false,
    motionOut: null,
    applyMotion: false,
    python: process.env.PC_PYTHON || 'python',
  };
  const rest = [...argv];
  while (rest.length) {
    const a = rest.shift();
    if (a === '-h' || a === '--help') {
      console.log(`html_to_pptx.mjs — Compile 1280x720 HTML/CSS slides into natively editable PPTX.

Usage:
  node html_to_pptx.mjs <slides.html> -o <deck.pptx> [options]
  node html_to_pptx.mjs <slides.html> --preview-only --out-dir <dir> [--scale 2]

Options:
  -o, --output <path>       Output .pptx path (refuses to overwrite existing file unless --force)
  --force                   Overwrite existing output .pptx
  --preview-only            Only render Chromium PNG previews and run DOM layout lint
  --out-dir <dir>           Output dir for --preview-only (must be new or empty)
  --preview-dir <dir>       Also save Chromium PNG previews during compilation
  --scale <n>               Device scale factor (preview default 1; compile default 2, max 3)
  --bg-format <jpeg|png>    Scenic backdrop encoding (default: jpeg q=92 for compact files)
  --cjk-font <name>         Default East Asian font written to OOXML <a:ea> (default: Microsoft YaHei)
  --embed-svg               Also attach <asvg:svgBlip> alongside 3x PNG (sanitizes CJK VF automatically)
  --motion-out <path>       Write derived motion.json for data-step elements
  --apply-motion            Automatically inject native click animations for data-step elements
  --python <exe>            Python executable for ooxml_post.py (default: python)`);
      process.exit(0);
    } else if (a === '-o' || a === '--output') opts.output = rest.shift();
    else if (a === '--force') opts.force = true;
    else if (a === '--preview-only') opts.previewOnly = true;
    else if (a === '--out-dir') opts.outDir = rest.shift();
    else if (a === '--preview-dir') opts.previewDir = rest.shift();
    else if (a === '--scale') opts.scale = Math.max(1, Math.min(3, Number(rest.shift()) || 1));
    else if (a === '--bg-format') {
      const fmt = (rest.shift() || 'jpeg').toLowerCase();
      opts.bgFormat = fmt === 'png' ? 'png' : 'jpeg';
    }
    else if (a === '--cjk-font') opts.cjkFont = rest.shift() || 'Microsoft YaHei';
    else if (a === '--embed-svg') opts.embedSvg = true;
    else if (a === '--motion-out') opts.motionOut = rest.shift();
    else if (a === '--apply-motion') opts.applyMotion = true;
    else if (a === '--python') opts.python = rest.shift() || 'python';
    else if (!opts.input && !a.startsWith('-')) opts.input = a;
    else { console.error(`Unknown argument: ${a}`); process.exit(2); }
  }
  return opts;
}

function loadPkg(names) {
  const splitEnv = (v) => (v || '').split(path.delimiter).filter(Boolean);
  const roots = [
    ...splitEnv(process.env.PC_NODE_MODULES),
    ...splitEnv(process.env.FC_NODE_MODULES),
    ...splitEnv(process.env.VC_NODE_MODULES),
    ...splitEnv(process.env.NODE_PATH),
    process.cwd(),
    HERE,
  ].filter(Boolean);
  for (const name of names) {
    for (const base of roots) {
      const resolved = path.resolve(base);
      for (const dir of [resolved, path.join(resolved, 'node_modules'), path.dirname(resolved)]) {
        try {
          const req = createRequire(path.join(dir, 'noop.js'));
          return req(name);
        } catch { /* try next */ }
      }
    }
  }
  return null;
}

async function launchBrowser(pw) {
  const explicit = process.env.PC_CHROME || process.env.FC_CHROME;
  const attempts = explicit
    ? [{ executablePath: explicit }]
    : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let lastErr;
  for (const cfg of attempts) {
    try {
      return await pw.chromium.launch({
        headless: true,
        args: ['--allow-file-access-from-files', '--font-render-hinting=none'],
        ...cfg,
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error('Could not launch Chromium/Chrome/Edge. Set PC_CHROME if needed. ' + String(lastErr && lastErr.message).split('\n')[0]);
}

// Browser-side DOM linter + scene extractor for a single .slide element.
function inspectAndExtractSlide(slideIndex) {
  const slides = [...document.querySelectorAll('.slide, section[data-slide]')];
  const slide = slides[slideIndex];
  if (!slide) return null;
  slide.setAttribute('data-pc-slide-idx', String(slideIndex));
  const sr = slide.getBoundingClientRect();
  const sw = sr.width || 1280;
  const sh = sr.height || 720;

  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const parseRgba = (cssColor) => {
    if (!cssColor || cssColor === 'transparent' || cssColor === 'rgba(0, 0, 0, 0)') return [0, 0, 0, 0];
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = 'rgba(0,0,0,0)';
    cx.fillStyle = cssColor;
    cx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = ([r, g, b]) => [r, g, b].map((v) => clamp255(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const compositeOver = (fg, bg) => {
    const a = fg[3] ?? 1;
    if (a >= 0.995) return [fg[0], fg[1], fg[2]];
    return [
      fg[0] * a + bg[0] * (1 - a),
      fg[1] * a + bg[1] * (1 - a),
      fg[2] * a + bg[2] * (1 - a),
    ];
  };
  const relLum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (c1, c2) => {
    const l1 = relLum(c1), l2 = relLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const isHidden = (el) => {
    for (let e = el; e && e !== slide.parentElement; e = e.parentElement) {
      if (e.nodeType !== 1) continue;
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) <= 0.02) return true;
    }
    return false;
  };
  const inBackdropLayer = (el) => Boolean(el && el.closest && el.closest('[data-layer="backdrop"]'));
  const hasVisiblePseudo = (el) => {
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(el, pseudo);
      if (!ps || !ps.content || ps.content === 'none' || ps.content === 'normal') continue;
      if (ps.display === 'none' || ps.visibility === 'hidden' || parseFloat(ps.opacity) <= 0.02) continue;
      const pw = parseFloat(ps.width) || 0;
      const ph = parseFloat(ps.height) || 0;
      const pbg = parseRgba(ps.backgroundColor);
      const hasVisual = (ps.backgroundImage && ps.backgroundImage !== 'none')
        || pbg[3] > 0.02
        || (parseFloat(ps.borderTopWidth) > 0.2 && parseRgba(ps.borderTopColor)[3] > 0.02)
        || (parseFloat(ps.borderBottomWidth) > 0.2 && parseRgba(ps.borderBottomColor)[3] > 0.02)
        || (parseFloat(ps.borderLeftWidth) > 0.2 && parseRgba(ps.borderLeftColor)[3] > 0.02)
        || (parseFloat(ps.borderRightWidth) > 0.2 && parseRgba(ps.borderRightColor)[3] > 0.02);
      if (hasVisual && (pw > 0.5 || ph > 0.5 || ps.position === 'absolute')) return true;
    }
    return false;
  };
  const parseBoxShadow = (shadowStr) => {
    if (!shadowStr || shadowStr === 'none') return [];
    const parts = [];
    let cur = '';
    let depth = 0;
    for (const ch of shadowStr) {
      if (ch === '(') depth += 1;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    const parsed = [];
    for (const part of parts) {
      const inset = /\binset\b/i.test(part);
      let rest = part.replace(/\binset\b/gi, '').trim();
      let colorToken = 'rgba(0,0,0,0.25)';
      const fnMatch = rest.match(/(rgba?|hsla?|color)\([^)]*\)/i);
      if (fnMatch) {
        colorToken = fnMatch[0];
        rest = rest.replace(fnMatch[0], ' ').trim();
      } else {
        const hexMatch = rest.match(/#[0-9a-fA-F]{3,8}\b/);
        if (hexMatch) {
          colorToken = hexMatch[0];
          rest = rest.replace(hexMatch[0], ' ').trim();
        }
      }
      const nums = (rest.match(/-?\d*\.?\d+px|-?\d+\b/g) || []).map((t) => parseFloat(t));
      if (nums.length < 2) continue;
      const rgba = parseRgba(colorToken);
      if (rgba[3] <= 0.01) continue;
      parsed.push({
        inset,
        ox: nums[0] || 0,
        oy: nums[1] || 0,
        blur: Math.max(0, nums[2] || 0),
        spread: nums[3] || 0,
        rgba,
      });
    }
    return parsed;
  };
  const extractGradientRgb = (bgImg) => {
    if (!bgImg || bgImg === 'none' || !/gradient\(/i.test(bgImg)) return null;
    const tokens = bgImg.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}\b/g) || [];
    const rgbs = [];
    for (const t of tokens) {
      const c = parseRgba(t);
      if (c[3] > 0.15) rgbs.push(c);
    }
    if (!rgbs.length) return null;
    const n = rgbs.length;
    return [
      rgbs.reduce((s, c) => s + c[0], 0) / n,
      rgbs.reduce((s, c) => s + c[1], 0) / n,
      rgbs.reduce((s, c) => s + c[2], 0) / n,
    ];
  };
  const slideStyle = getComputedStyle(slide);
  const bgRgba = parseRgba(slideStyle.backgroundColor);
  const backdropEl = slide.querySelector('[data-layer="backdrop"]');
  const resolveSlideBackdropInfo = () => {
    let hintRgb = null;
    let hasPhoto = Boolean(slideStyle.backgroundImage && /url\(/i.test(slideStyle.backgroundImage));
    if (bgRgba[3] > 0.5) {
      hintRgb = compositeOver(bgRgba, [255, 255, 255]);
    } else if (backdropEl) {
      const bcs = getComputedStyle(backdropEl);
      const bRgba = parseRgba(bcs.backgroundColor);
      if (bcs.backgroundImage && /url\(/i.test(bcs.backgroundImage)) hasPhoto = true;
      for (const desc of backdropEl.querySelectorAll('*')) {
        const dcs = getComputedStyle(desc);
        if (dcs.backgroundImage && /url\(/i.test(dcs.backgroundImage)) hasPhoto = true;
      }
      if (bRgba[3] > 0.5) {
        hintRgb = compositeOver(bRgba, [255, 255, 255]);
      } else {
        const bGrad = extractGradientRgb(bcs.backgroundImage);
        if (bGrad && !hasPhoto) {
          hintRgb = bGrad;
        } else {
          const baseRect = backdropEl.querySelector('svg rect');
          if (baseRect) {
            const rf = (baseRect.getAttribute('fill') || '').trim();
            if (rf && !rf.startsWith('url(') && rf !== 'none') {
              const rc = parseRgba(rf);
              if (rc[3] > 0.5) hintRgb = rc.slice(0, 3);
            }
          }
        }
      }
    }
    if (!hintRgb && !hasPhoto) {
      const sGrad = extractGradientRgb(slideStyle.backgroundImage);
      if (sGrad) hintRgb = sGrad;
    }
    return { hintRgb, hasPhoto };
  };
  const slideBackdropInfo = resolveSlideBackdropInfo();
  const slideBgRgb = slideBackdropInfo.hintRgb || compositeOver(bgRgba, [255, 255, 255]);
  const slideBgHintHex = slideBackdropInfo.hintRgb ? toHex(slideBackdropInfo.hintRgb) : null;
  const hasBgImage = Boolean(
    (slideStyle.backgroundImage && slideStyle.backgroundImage !== 'none')
    || hasVisiblePseudo(slide)
    || backdropEl,
  );

  const backdropColor = (el, skipSelf = false) => {
    const layers = [];
    for (let e = skipSelf ? el.parentElement : el; e && e !== slide.parentElement; e = e.parentElement) {
      if (e.nodeType !== 1) continue;
      const ecs = getComputedStyle(e);
      const c = parseRgba(ecs.backgroundColor);
      if (c[3] > 0.95) { layers.push(c); break; }
      if (c[3] > 0.01) {
        layers.push(c);
      } else if (ecs.backgroundImage && ecs.backgroundImage !== 'none') {
        const g = extractGradientRgb(ecs.backgroundImage);
        if (g) { layers.push([g[0], g[1], g[2], 1]); break; }
      }
    }
    if (!layers.length) {
      const base = slideBackdropInfo.hintRgb || [255, 255, 255];
      layers.push([base[0], base[1], base[2], 1]);
    } else if (layers[layers.length - 1][3] <= 0.95 && slideBackdropInfo.hintRgb) {
      const base = slideBackdropInfo.hintRgb;
      layers.push([base[0], base[1], base[2], 1]);
    }
    let out = layers.pop().slice(0, 3);
    while (layers.length) {
      const [r, g, b, a] = layers.pop();
      out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
    }
    return out;
  };
  const hasAncestorBgImage = (el) => {
    for (let e = el; e && e !== slide.parentElement; e = e.parentElement) {
      if (e.nodeType !== 1) continue;
      const s = getComputedStyle(e);
      if (s.backgroundImage && /url\(/i.test(s.backgroundImage)) return true;
      if (parseRgba(s.backgroundColor)[3] > 0.92) return false;
      if (s.backgroundImage && /gradient\(/i.test(s.backgroundImage)) return false;
    }
    return Boolean(backdropEl && slideBackdropInfo.hasPhoto && !slideBackdropInfo.hintRgb);
  };
  const CJK_FONT_RE = /Noto (Sans|Serif) (SC|TC|JP|KR)|Source Han|Microsoft YaHei|PingFang|Hiragino|SimHei|SimSun|STSong|STHeiti|STKaiti|KaiTi|FangSong|Sarasa|HarmonyOS|OPPO Sans|MiSans|Alibaba|LXGW|DengXian/i;
  const parseFontList = (fam) => (fam || '').split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  const firstFont = (fam) => {
    const list = parseFontList(fam);
    const generics = {
      'monospace': 'Consolas', 'ui-monospace': 'Consolas',
      'serif': 'Georgia', 'ui-serif': 'Georgia',
      'sans-serif': 'Arial', 'ui-sans-serif': 'Arial', 'system-ui': 'Arial', '-apple-system': 'Arial',
    };
    const named = list.find((f) => !(f.toLowerCase() in generics));
    if (named) return named;
    for (const f of list) {
      if (f.toLowerCase() in generics) return generics[f.toLowerCase()];
    }
    return 'Arial';
  };
  const firstEaFont = (fam) => {
    const list = parseFontList(fam);
    return list.find((f) => CJK_FONT_RE.test(f)) || null;
  };
  const stepOf = (el) => {
    const hit = el.closest('[data-step]');
    if (!hit) return null;
    const n = parseInt(hit.getAttribute('data-step'), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const morphOf = (el) => {
    const raw = (el.getAttribute('data-morph-id') || '').trim();
    if (!raw) return null;
    return raw.startsWith('!!') ? raw : `!!${raw}`;
  };

  // Notes & Transitions
  const notesEls = [...slide.querySelectorAll('aside.notes, [data-notes]')];
  const notes = notesEls.map((n) => (n.textContent || '').trim()).filter(Boolean).join('\n');
  const transitionType = (slide.getAttribute('data-transition') || '').trim().toLowerCase();
  const transition = (transitionType === 'morph' || transitionType === 'fade')
    ? {
      type: transitionType,
      duration_ms: parseInt(slide.getAttribute('data-transition-ms') || '850', 10) || 850,
      option: slide.getAttribute('data-transition-option') || 'byObject',
    }
    : null;

  const latinToEa = {};

  // DOM Lint checks
  const lint = [];
  const CLOSE_PUNCT = /[，。、；：！？）》」』】〉]/;
  const textBoxesForOverlap = [];
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement;
    if (!el || isHidden(el) || inBackdropLayer(el) || el.closest('aside.notes, [data-notes], script, style, svg')) continue;
    const raw = n.textContent || '';
    const trimmed = raw.replace(/\s+/g, '');
    if (!trimmed) continue;
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (!rects.length) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const box = {
      left: Math.min(...rects.map((r) => r.left)) - sr.left,
      top: Math.min(...rects.map((r) => r.top)) - sr.top,
      right: Math.max(...rects.map((r) => r.right)) - sr.left,
      bottom: Math.max(...rects.map((r) => r.bottom)) - sr.top,
    };
    if (box.right > sw + 2 || box.bottom > sh + 2 || box.left < -2 || box.top < -2) {
      lint.push({ code: 'outside_stage', text: trimmed.slice(0, 24), box: [Math.round(box.left), Math.round(box.top), Math.round(box.right), Math.round(box.bottom)] });
    }
    const inFooter = Boolean(el.closest('footer, .footer, .source, .page-num, [data-role="footer"]'));
    if (fs < 14 && !inFooter && trimmed.length >= 4) {
      lint.push({ code: 'tiny_text', size_px: +fs.toFixed(1), text: trimmed.slice(0, 24) });
    }
    const bg = backdropColor(el);
    const fg = compositeOver(parseRgba(cs.color), bg);
    const ratio = contrast(fg, bg);
    const large = fs >= 24 || (fs >= 18.6 && parseFloat(cs.fontWeight) >= 700);
    if (!hasAncestorBgImage(el) && ratio < (large ? 3.0 : 4.5) && trimmed.length >= 2) {
      lint.push({ code: 'low_contrast', ratio: +ratio.toFixed(2), size_px: +fs.toFixed(1), text: trimmed.slice(0, 24) });
    }
    for (let i = 0; i < raw.length; i++) {
      if (!CLOSE_PUNCT.test(raw[i])) continue;
      range.setStart(n, i); range.setEnd(n, i + 1);
      const here = range.getClientRects()[0];
      if (!here) continue;
      let prev = null;
      for (let j = i - 1; j >= 0; j--) {
        if (/\S/.test(raw[j])) {
          range.setStart(n, j); range.setEnd(n, j + 1);
          prev = range.getClientRects()[0];
          break;
        }
      }
      if (prev && here.top > prev.top + prev.height * 0.5) {
        lint.push({ code: 'line_start_punct', text: raw.slice(Math.max(0, i - 6), i + 4) });
      }
    }
    textBoxesForOverlap.push({ el, box, rects, text: trimmed.slice(0, 18) });
  }
  for (let i = 0; i < textBoxesForOverlap.length; i++) {
    for (let j = i + 1; j < textBoxesForOverlap.length; j++) {
      const a = textBoxesForOverlap[i], b = textBoxesForOverlap[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const hit = a.rects.some((ra) => b.rects.some((rb) => {
        const ow = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const oh = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        const areaA = (ra.right - ra.left) * (ra.bottom - ra.top);
        const areaB = (rb.right - rb.left) * (rb.bottom - rb.top);
        return ow > 2 && oh > 2 && ow * oh > 0.25 * Math.min(areaA, areaB);
      }));
      if (hit) lint.push({ code: 'text_overlap', a: a.text, b: b.text });
    }
  }
  for (const el of slide.querySelectorAll('*')) {
    if (isHidden(el) || inBackdropLayer(el) || el.closest('aside.notes, [data-notes], svg, script, style')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'inline') continue;
    if (/hidden|clip/.test(cs.overflowY) && el.clientHeight > 8 && el.scrollHeight > el.clientHeight + 4) {
      lint.push({ code: 'box_overflow_y', tag: el.tagName.toLowerCase(), needs: el.scrollHeight, box: el.clientHeight, text: (el.innerText || '').trim().slice(0, 24) });
    }
  }
  if (slide.scrollHeight > sh + 3 || slide.scrollWidth > sw + 3) {
    lint.push({ code: 'slide_overflow', scroll: [slide.scrollWidth, slide.scrollHeight], stage: [sw, sh] });
  }
  const slideText = slide.innerText || '';
  const cjkChars = (slideText.match(/[\u4e00-\u9fff]/g) || []).length;
  if (cjkChars > slideText.length * 0.15) {
    const seenEyebrows = new Set();
    for (const item of textBoxesForOverlap) {
      const s = item.el.textContent.replace(/\s+/g, ' ').trim();
      if (!s || s.length > 44 || /[^\x20-\x7e·•—–:/|]/.test(s) || item.el.closest('code, pre, [lang^="en"]')) continue;
      const cs = getComputedStyle(item.el);
      const caps = cs.textTransform === 'uppercase' ? s.toUpperCase() : s;
      const words = caps.match(/[A-Za-z]{4,}/g) || [];
      if (caps === caps.toUpperCase() && words.length >= 2 && !seenEyebrows.has(caps)) {
        seenEyebrows.add(caps);
        lint.push({ code: 'english_eyebrow', text: caps.slice(0, 32) });
      }
    }
  }

  // Scene extraction in visual paint order.
  const INLINE_TAGS = new Set(['SPAN', 'STRONG', 'B', 'EM', 'I', 'U', 'CODE', 'SUP', 'SUB', 'BR', 'MARK', 'SMALL', 'A', 'ABBR']);
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'ASIDE']);
  const elements = [];
  let svgCounter = 0;
  let rasterCounter = 0;
  let chromeCounter = 0;

  const isInlineOnlyContainer = (el) => {
    const kids = [...el.children].filter((c) => !SKIP_TAGS.has(c.tagName) && !isHidden(c));
    if (!kids.length) return Boolean((el.textContent || '').trim());
    return kids.every((c) => INLINE_TAGS.has(c.tagName)) && Boolean((el.textContent || '').trim());
  };

  const collectRunsFromNodes = (nodeList, blockRoot) => {
    const runs = [];
    const walk = (node) => {
      if (node.nodeType === 3) {
        const val = node.textContent.replace(/\r?\n\s*/g, ' ');
        if (!val) return;
        const parent = node.parentElement;
        const cs = getComputedStyle(parent);
        const effBg = backdropColor(parent);
        const fgRgb = compositeOver(parseRgba(cs.color), effBg);
        const fsPx = parseFloat(cs.fontSize);
        const isSup = parent.tagName === 'SUP' || cs.verticalAlign === 'super';
        const isSub = parent.tagName === 'SUB' || cs.verticalAlign === 'sub';
        let highlightHex = null;
        if (parent !== blockRoot) {
          const hl = parseRgba(cs.backgroundColor);
          if (hl[3] > 0.02) {
            const under = backdropColor(parent, true);
            highlightHex = toHex(compositeOver(hl, under));
          }
        }
        const ff = firstFont(cs.fontFamily);
        const ea = firstEaFont(cs.fontFamily);
        if (ea && !CJK_FONT_RE.test(ff) && !latinToEa[ff]) latinToEa[ff] = ea;
        const lsPx = parseFloat(cs.letterSpacing);
        const charSpacingPt = (Number.isFinite(lsPx) && Math.abs(lsPx) >= 0.25) ? +(lsPx * 0.75).toFixed(2) : null;
        runs.push({
          text: val,
          fontFace: ff,
          eaFont: ea,
          fontSizePt: +(fsPx * 0.75).toFixed(2),
          bold: parseFloat(cs.fontWeight) >= 600,
          italic: cs.fontStyle === 'italic',
          underline: cs.textDecorationLine.includes('underline'),
          color: toHex(fgRgb),
          highlight: highlightHex,
          charSpacingPt,
          sup: isSup,
          sub: isSub,
        });
      } else if (node.nodeType === 1) {
        if (SKIP_TAGS.has(node.tagName) || isHidden(node)) return;
        if (node.tagName === 'BR') {
          runs.push({ breakLine: true });
          return;
        }
        for (const ch of node.childNodes) walk(ch);
      }
    };
    for (const n of nodeList) walk(n);
    while (runs.length && !runs[0].breakLine && !runs[0].text.trim()) runs.shift();
    while (runs.length && !runs[runs.length - 1].breakLine && !runs[runs.length - 1].text.trim()) runs.pop();
    if (runs.length && !runs[0].breakLine) runs[0].text = runs[0].text.replace(/^\s+/, '');
    if (runs.length && !runs[runs.length - 1].breakLine) runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, '');
    return runs;
  };

  const collectRuns = (root) => collectRunsFromNodes([...root.childNodes], root);

  const bulletTypeOf = (el, cs) => {
    if (el.tagName !== 'LI' || cs.listStyleType === 'none') return null;
    const isOrdered = (el.parentElement && el.parentElement.tagName === 'OL')
      || /decimal|roman|alpha|cjk/i.test(cs.listStyleType);
    if (!isOrdered) return { kind: 'bullet' };
    let num = 1;
    if (el.parentElement) {
      const startAttr = parseInt(el.parentElement.getAttribute('start'), 10);
      let cur = Number.isFinite(startAttr) ? startAttr : 1;
      for (const sib of el.parentElement.children) {
        if (sib.tagName !== 'LI') continue;
        const valAttr = parseInt(sib.getAttribute('value'), 10);
        if (Number.isFinite(valAttr)) cur = valAttr;
        if (sib === el) { num = cur; break; }
        cur += 1;
      }
    }
    return { kind: 'number', startAt: num };
  };

  const emitTextElement = (rawBox, runs, cs, bulletKind, step, morphId = null) => {
    if (!runs.length) return;
    const fsPx = parseFloat(cs.fontSize) || 18;
    const lhPx = parseFloat(cs.lineHeight);
    const lineMultiple = Number.isFinite(lhPx) && fsPx > 0 ? +(lhPx / fsPx).toFixed(2) : 1.2;
    const singleLine = rawBox.h < (Number.isFinite(lhPx) ? lhPx * 1.45 : fsPx * 1.8);
    let finalX = rawBox.x;
    let finalW = Math.max(12, rawBox.w);
    let finalH = Math.max(12, rawBox.h);
    const al = cs.textAlign;
    const hasWideTrack = runs.some((r) => (r.charSpacingPt || 0) > 0.5);
    if (singleLine) {
      const extra = Math.max(hasWideTrack ? 32 : 22, Math.round(finalW * (hasWideTrack ? 0.12 : 0.08)));
      if (al === 'right' || al === 'end') {
        finalX = Math.max(0, rawBox.x - extra);
        finalW = rawBox.w + (rawBox.x - finalX);
      } else if (al === 'center') {
        finalX = Math.max(0, rawBox.x - extra / 2);
        finalW = Math.min(sw - finalX, rawBox.w + extra);
      } else {
        finalW = Math.min(sw - rawBox.x, rawBox.w + extra);
      }
      finalH = finalH + 4;
    } else {
      finalW = Math.min(sw - rawBox.x, finalW + 6);
      finalH = finalH + 8;
    }
    elements.push({
      kind: 'text',
      box: { x: finalX, y: rawBox.y, w: finalW, h: finalH },
      runs,
      align: al,
      valign: cs.alignItems === 'center' ? 'middle' : 'top',
      lineMultiple,
      bulletKind,
      step,
      morphId,
    });
  };

  const emitBoxGeometry = (el, r, cs, step, boxMorphId = undefined) => {
    const parentBg = backdropColor(el, true);
    const bg = parseRgba(cs.backgroundColor);
    const bTop = parseFloat(cs.borderTopWidth) || 0;
    const bRight = parseFloat(cs.borderRightWidth) || 0;
    const bBottom = parseFloat(cs.borderBottomWidth) || 0;
    const bLeft = parseFloat(cs.borderLeftWidth) || 0;
    const cTop = parseRgba(cs.borderTopColor);
    const cRight = parseRgba(cs.borderRightColor);
    const cBottom = parseRgba(cs.borderBottomColor);
    const cLeft = parseRgba(cs.borderLeftColor);
    const hasBg = bg[3] > 0.02;
    const hasAnyBorder = (bTop > 0.2 && cTop[3] > 0.02) || (bRight > 0.2 && cRight[3] > 0.02)
      || (bBottom > 0.2 && cBottom[3] > 0.02) || (bLeft > 0.2 && cLeft[3] > 0.02);
    const hasCardBgImage = Boolean(cs.backgroundImage && cs.backgroundImage !== 'none');
    const usesBackdropFilter = Boolean(
      (cs.backdropFilter && cs.backdropFilter !== 'none')
      || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none'),
    );
    const shadows = parseBoxShadow(cs.boxShadow);
    const outerShadows = shadows.filter((s) => !s.inset);
    const hasInsetShadow = shadows.some((s) => s.inset);
    const hasClip = Boolean(cs.clipPath && cs.clipPath !== 'none');
    const hasPseudoBox = el.tagName !== 'LI' && hasVisiblePseudo(el);
    const explicitRaster = el.getAttribute('data-chrome') === 'raster';

    if (!hasBg && !hasAnyBorder && !hasCardBgImage && !usesBackdropFilter && !shadows.length && !hasClip && !hasPseudoBox && !explicitRaster) return;

    const hexTop = toHex(compositeOver(cTop, parentBg));
    const hexRight = toHex(compositeOver(cRight, parentBg));
    const hexBottom = toHex(compositeOver(cBottom, parentBg));
    const hexLeft = toHex(compositeOver(cLeft, parentBg));
    const uniformBorder = hasAnyBorder
      && Math.abs(bTop - bRight) < 0.2 && Math.abs(bTop - bBottom) < 0.2 && Math.abs(bTop - bLeft) < 0.2
      && hexTop === hexRight && hexTop === hexBottom && hexTop === hexLeft
      && Math.abs(cTop[3] - cRight[3]) < 0.02 && Math.abs(cTop[3] - cBottom[3]) < 0.02 && Math.abs(cTop[3] - cLeft[3]) < 0.02;

    const rTL = parseFloat(cs.borderTopLeftRadius) || 0;
    const rTR = parseFloat(cs.borderTopRightRadius) || 0;
    const rBR = parseFloat(cs.borderBottomRightRadius) || 0;
    const rBL = parseFloat(cs.borderBottomLeftRadius) || 0;
    const maxRad = Math.max(rTL, rTR, rBR, rBL);
    const minRad = Math.min(rTL, rTR, rBR, rBL);
    const unevenRadius = (maxRad - minRad) >= 2;
    const box = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    const morphId = boxMorphId !== undefined ? boxMorphId : morphOf(el);

    const needsRasterChrome = Boolean(
      explicitRaster
      || hasCardBgImage
      || usesBackdropFilter
      || hasInsetShadow
      || outerShadows.length > 1
      || hasClip
      || hasPseudoBox
      || unevenRadius
      || (hasAnyBorder && !uniformBorder && maxRad >= 2),
    );

    if (needsRasterChrome) {
      let padL = 0, padT = 0, padR = 0, padB = 0;
      if (!usesBackdropFilter) {
        padL = padT = padR = padB = 2;
        for (const s of outerShadows) {
          const ext = Math.ceil(s.blur * 1.15 + Math.max(0, s.spread)) + 2;
          padL = Math.max(padL, ext + Math.max(0, -s.ox));
          padR = Math.max(padR, ext + Math.max(0, s.ox));
          padT = Math.max(padT, ext + Math.max(0, -s.oy));
          padB = Math.max(padB, ext + Math.max(0, s.oy));
        }
        padL = Math.min(26, padL);
        padR = Math.min(26, padR);
        padT = Math.min(26, padT);
        padB = Math.min(26, padB);
      }
      const cropX = Math.max(0, Math.floor(box.x - padL));
      const cropY = Math.max(0, Math.floor(box.y - padT));
      const cropR = Math.min(sw, Math.ceil(box.x + box.w + padR));
      const cropB = Math.min(sh, Math.ceil(box.y + box.h + padB));
      const cropW = Math.max(2, cropR - cropX);
      const cropH = Math.max(2, cropB - cropY);
      const cid = `pc-chrome-${slideIndex}-${++chromeCounter}`;
      el.setAttribute('data-pc-chrome-id', cid);
      const hintAttr = (el.getAttribute('data-bg-hint') || '').trim();
      const gradRgb = extractGradientRgb(cs.backgroundImage);
      const hasUrlPhoto = Boolean(cs.backgroundImage && /url\(/i.test(cs.backgroundImage));
      let hintHex = null;
      if (hintAttr) {
        hintHex = toHex(parseRgba(hintAttr));
      } else if (hasBg) {
        hintHex = toHex(compositeOver(bg, parentBg));
      } else if (gradRgb) {
        hintHex = toHex(gradRgb);
      } else if (!hasUrlPhoto && slideBackdropInfo.hintRgb) {
        hintHex = toHex(parentBg);
      }
      elements.push({
        kind: 'chrome',
        captureId: cid,
        box: { x: cropX, y: cropY, w: cropW, h: cropH },
        usesBackdropFilter,
        insetShadowsCss: shadows.filter((s) => s.inset)
          .map((s) => `inset ${s.ox}px ${s.oy}px ${s.blur}px ${s.spread}px rgba(${Math.round(s.rgba[0])},${Math.round(s.rgba[1])},${Math.round(s.rgba[2])},${+s.rgba[3].toFixed(3)})`)
          .join(', ') || 'none',
        bgHintHex: hintHex,
        step,
        morphId,
      });
      return;
    }

    let nativeShadow = null;
    if (outerShadows.length === 1) {
      const s = outerShadows[0];
      const distPx = Math.hypot(s.ox, s.oy);
      const angleDeg = distPx > 0.01 ? ((Math.atan2(s.oy, s.ox) * 180 / Math.PI) + 360) % 360 : 90;
      nativeShadow = {
        color: toHex(s.rgba),
        blurPt: +(s.blur * 0.75).toFixed(2),
        offsetPt: +(distPx * 0.75).toFixed(2),
        angleDeg: Math.round(angleDeg),
        opacity: +Math.max(0.02, Math.min(1, s.rgba[3])).toFixed(3),
      };
    }

    if (hasBg || uniformBorder || nativeShadow) {
      const useAlphaFill = hasBg && bg[3] < 0.985;
      const useAlphaBorder = uniformBorder && cTop[3] < 0.985;
      elements.push({
        kind: 'shape',
        box,
        fill: hasBg ? (useAlphaFill ? toHex(bg) : toHex(compositeOver(bg, parentBg))) : null,
        fillAlpha: hasBg ? (useAlphaFill ? +bg[3].toFixed(3) : 1) : 0,
        borderColor: uniformBorder ? (useAlphaBorder ? toHex(cTop) : hexTop) : null,
        borderAlpha: uniformBorder ? (useAlphaBorder ? +cTop[3].toFixed(3) : 1) : 0,
        borderPt: uniformBorder ? +(bTop * 0.75).toFixed(2) : 0,
        radiusPx: rTL,
        shadow: nativeShadow,
        step,
        morphId,
      });
    }
    if (hasAnyBorder && !uniformBorder) {
      if (bTop > 0.2 && cTop[3] > 0.02) {
        elements.push({ kind: 'shape', box: { x: box.x, y: box.y, w: box.w, h: Math.max(1, bTop) }, fill: hexTop, fillAlpha: 1, borderPt: 0, radiusPx: 0, step });
      }
      if (bBottom > 0.2 && cBottom[3] > 0.02) {
        elements.push({ kind: 'shape', box: { x: box.x, y: box.y + box.h - bBottom, w: box.w, h: Math.max(1, bBottom) }, fill: hexBottom, fillAlpha: 1, borderPt: 0, radiusPx: 0, step });
      }
      if (bLeft > 0.2 && cLeft[3] > 0.02) {
        elements.push({ kind: 'shape', box: { x: box.x, y: box.y, w: Math.max(1, bLeft), h: box.h }, fill: hexLeft, fillAlpha: 1, borderPt: 0, radiusPx: 0, step });
      }
      if (bRight > 0.2 && cRight[3] > 0.02) {
        elements.push({ kind: 'shape', box: { x: box.x + box.w - bRight, y: box.y, w: Math.max(1, bRight), h: box.h }, fill: hexRight, fillAlpha: 1, borderPt: 0, radiusPx: 0, step });
      }
    }
  };

  const walkElement = (el) => {
    if (SKIP_TAGS.has(el.tagName) || el.matches('aside.notes, [data-notes], [data-layer="backdrop"]') || isHidden(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) return;
    const cs = getComputedStyle(el);
    const step = stepOf(el);
    const morphId = morphOf(el);
    const box = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };

    if (el.hasAttribute('data-chart')) {
      emitBoxGeometry(el, r, cs, step, morphId ? `${morphId}__bg` : null);
      let spec = null;
      let parseErr = null;
      try { spec = JSON.parse(el.getAttribute('data-chart')); } catch (err) { parseErr = String(err.message || err); }
      if (parseErr || !spec || typeof spec !== 'object') {
        lint.push({ code: 'invalid_chart_json', error: parseErr || 'data-chart must be a JSON object' });
      }
      elements.push({ kind: 'chart', box, spec, parseErr, step, morphId });
      return;
    }

    if (el.hasAttribute('data-math')) {
      emitBoxGeometry(el, r, cs, step, morphId ? `${morphId}__bg` : null);
      const id = `pc-math-${slideIndex}-${elements.length}`;
      el.setAttribute('data-pc-capture-id', id);
      const effBg = backdropColor(el);
      elements.push({
        kind: 'math',
        captureId: id,
        box,
        latex: el.getAttribute('data-math'),
        fontSizePt: +(parseFloat(cs.fontSize) * 0.75).toFixed(2),
        color: toHex(compositeOver(parseRgba(cs.color), effBg)),
        align: cs.textAlign,
        step,
        morphId,
      });
      return;
    }

    if (el.hasAttribute('data-raster')) {
      const id = `pc-raster-${slideIndex}-${++rasterCounter}`;
      el.setAttribute('data-pc-capture-id', id);
      elements.push({ kind: 'raster', captureId: id, box, step, morphId });
      return;
    }

    if (el.tagName.toLowerCase() === 'svg') {
      const id = `pc-svg-${slideIndex}-${++svgCounter}`;
      el.setAttribute('data-pc-capture-id', id);
      const clone = el.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      if (!clone.getAttribute('viewBox')) {
        clone.setAttribute('viewBox', `0 0 ${Math.round(r.width)} ${Math.round(r.height)}`);
      }
      clone.setAttribute('width', String(Math.round(r.width)));
      clone.setAttribute('height', String(Math.round(r.height)));
      elements.push({ kind: 'svg', captureId: id, box, svgMarkup: clone.outerHTML, step, morphId });
      return;
    }

    if (el.tagName === 'IMG') {
      const id = `pc-img-${slideIndex}-${++rasterCounter}`;
      el.setAttribute('data-pc-capture-id', id);
      elements.push({
        kind: 'image',
        captureId: id,
        src: el.currentSrc || el.getAttribute('src') || '',
        objectFit: cs.objectFit || 'fill',
        box,
        step,
        morphId,
      });
      return;
    }

    if (el.tagName === 'TABLE') {
      const rows = [];
      const rowHeights = [];
      const colLefts = new Set();
      const trEls = [...el.querySelectorAll('tr')].filter((tr) => !isHidden(tr));
      for (const tr of trEls) {
        const trRect = tr.getBoundingClientRect();
        rowHeights.push(trRect.height);
        const cells = [];
        for (const td of [...tr.children].filter((c) => c.tagName === 'TD' || c.tagName === 'TH')) {
          const tdr = td.getBoundingClientRect();
          colLefts.add(Math.round(tdr.left - r.left));
          colLefts.add(Math.round(tdr.right - r.left));
          const tcs = getComputedStyle(td);
          const underTd = backdropColor(td, true);
          const bg = parseRgba(tcs.backgroundColor);
          const trBg = parseRgba(getComputedStyle(tr).backgroundColor);
          let fillHex = null;
          if (bg[3] > 0.01) fillHex = toHex(compositeOver(bg, underTd));
          else if (trBg[3] > 0.01) fillHex = toHex(compositeOver(trBg, backdropColor(tr, true)));
          const padL = parseFloat(tcs.paddingLeft) || 0;
          const padR = parseFloat(tcs.paddingRight) || 0;
          const padT = parseFloat(tcs.paddingTop) || 0;
          const padB = parseFloat(tcs.paddingBottom) || 0;
          const borderOf = (side) => {
            const w = parseFloat(tcs[`border${side}Width`]) || 0;
            const c = parseRgba(tcs[`border${side}Color`]);
            return (w > 0.2 && c[3] > 0.02) ? { pt: +(w * 0.75).toFixed(2), color: toHex(compositeOver(c, underTd)) } : null;
          };
          cells.push({
            colspan: td.colSpan || 1,
            rowspan: td.rowSpan || 1,
            isHeader: td.tagName === 'TH',
            runs: collectRuns(td),
            fill: fillHex,
            align: tcs.textAlign,
            valign: tcs.verticalAlign,
            pad: [padT, padR, padB, padL],
            borders: {
              top: borderOf('Top'),
              right: borderOf('Right'),
              bottom: borderOf('Bottom'),
              left: borderOf('Left'),
            },
          });
        }
        rows.push(cells);
      }
      const xs = [...colLefts].sort((a, b) => a - b);
      const colWidths = [];
      for (let i = 0; i + 1 < xs.length; i++) {
        if (xs[i + 1] - xs[i] > 2) colWidths.push(xs[i + 1] - xs[i]);
      }
      elements.push({ kind: 'table', box, rows, rowHeights, colWidths, step, morphId });
      return;
    }

    // Container fill/borders: disambiguate morphId (__bg) if this same element also emits direct text
    const isLeafText = isInlineOnlyContainer(el);
    emitBoxGeometry(el, r, cs, step, (isLeafText && morphId) ? `${morphId}__bg` : morphId);

    // Leaf text block (only inline children)
    if (isLeafText) {
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const padT = parseFloat(cs.paddingTop) || 0;
      const padB = parseFloat(cs.paddingBottom) || 0;
      const rawBox = {
        x: box.x + padL,
        y: box.y + padT,
        w: Math.max(12, box.w - padL - padR),
        h: Math.max(12, box.h - padT - padB),
      };
      emitTextElement(rawBox, collectRuns(el), cs, bulletTypeOf(el, cs), step, morphId);
      return;
    }

    // Mixed container (e.g. nested <li>Main text<ul><li>Sub</li></ul></li> or <div>Caption<svg/></div>):
    // walk childNodes in DOM order so direct text + inline clusters are NEVER silently dropped!
    let inlineCluster = [];
    let firstClusterEmitted = false;
    const flushCluster = () => {
      if (!inlineCluster.length) return;
      const runs = collectRunsFromNodes(inlineCluster, el);
      if (runs.length) {
        const rects = [];
        for (const nd of inlineCluster) {
          if (nd.nodeType === 3 && !nd.textContent.trim()) continue;
          if (nd.nodeType === 1 && isHidden(nd)) continue;
          range.selectNode(nd);
          for (const rr of range.getClientRects()) {
            if (rr.width > 0.5 && rr.height > 0.5) rects.push(rr);
          }
        }
        if (rects.length) {
          const left = Math.min(...rects.map((q) => q.left)) - sr.left;
          const top = Math.min(...rects.map((q) => q.top)) - sr.top;
          const right = Math.max(...rects.map((q) => q.right)) - sr.left;
          const bottom = Math.max(...rects.map((q) => q.bottom)) - sr.top;
          const bKind = !firstClusterEmitted ? bulletTypeOf(el, cs) : null;
          emitTextElement({ x: left, y: top, w: right - left, h: bottom - top }, runs, cs, bKind, step);
          firstClusterEmitted = true;
        }
      }
      inlineCluster = [];
    };

    for (const child of el.childNodes) {
      if (child.nodeType === 3) {
        if (child.textContent.trim() || inlineCluster.length) inlineCluster.push(child);
      } else if (child.nodeType === 1) {
        if (SKIP_TAGS.has(child.tagName) || isHidden(child)) continue;
        if (INLINE_TAGS.has(child.tagName)) {
          inlineCluster.push(child);
        } else {
          flushCluster();
          walkElement(child);
        }
      }
    }
    flushCluster();
  };

  for (const child of slide.children) walkElement(child);

  // Anti-web-slop & visual fatigue telemetry
  const hasTable = elements.some((e) => e.kind === 'table');
  const fgChars = elements
    .filter((e) => e.kind === 'text')
    .reduce((acc, e) => acc + e.runs.reduce((s, r) => s + (r.text ? r.text.replace(/\s+/g, '').length : 0), 0), 0);
  if (!hasTable && fgChars > 450) {
    lint.push({ code: 'slide_overcrowded', chars: fgChars, limit: 450 });
  }
  const cardContainers = elements.filter((e) => (
    (e.kind === 'chrome' || e.kind === 'shape')
    && e.box.w >= 140 && e.box.h >= 70
    && e.box.w <= sw * 0.85 && e.box.h <= sh * 0.85
  )).length;
  if (cardContainers >= 5) {
    lint.push({ code: 'web_card_clutter', cards: cardContainers, limit: 4 });
  }

  return {
    index: slideIndex + 1,
    stage: { w: sw, h: sh },
    background: toHex(slideBgRgb),
    backgroundHint: slideBgHintHex,
    hasBgImage,
    transition,
    latinToEa,
    notes,
    elements,
    lint,
  };
}

function mapAlign(cssAlign) {
  if (cssAlign === 'center') return 'center';
  if (cssAlign === 'right' || cssAlign === 'end') return 'right';
  if (cssAlign === 'justify') return 'justify';
  return 'left';
}

function mapValign(cssValign) {
  if (cssValign === 'middle') return 'middle';
  if (cssValign === 'bottom') return 'bottom';
  return 'top';
}

function addNativeChart(pptx, slide, el, objectName) {
  const spec = el.spec;
  if (!spec || typeof spec !== 'object' || !Array.isArray(spec.series) || !spec.series.length) {
    throw new Error(`Invalid data-chart spec (${el.parseErr || 'series array is empty or missing'})`);
  }
  const typeMap = {
    line: pptx.ChartType.line,
    bar: pptx.ChartType.bar,
    hbar: pptx.ChartType.bar,
    stackedBar: pptx.ChartType.bar,
    scatter: pptx.ChartType.scatter,
    doughnut: pptx.ChartType.doughnut,
    pie: pptx.ChartType.pie,
  };
  const chartType = typeMap[spec.type] || pptx.ChartType.bar;
  const x = el.box.x / PX_PER_IN;
  const y = el.box.y / PX_PER_IN;
  const w = el.box.w / PX_PER_IN;
  const h = el.box.h / PX_PER_IN;

  let data;
  if (spec.type === 'scatter') {
    const toNum = (v) => (v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'string' && v.trim() === '')) ? NaN : Number(v);
    const rawX = spec.xValues || spec.series[0].x || spec.labels || [];
    const xVals = rawX.map(toNum);
    if (!xVals.length || xVals.some((v) => !Number.isFinite(v))) {
      throw new Error('scatter data-chart requires numeric xValues, series[0].x, or numeric labels');
    }
    data = [{ name: spec.catTitle || 'X', values: xVals }];
    for (const s of spec.series) {
      if (Array.isArray(s.x)) {
        const sx = s.x.map(toNum);
        if (sx.length !== xVals.length || sx.some((v, idx) => !Number.isFinite(v) || Math.abs(v - xVals[idx]) > 1e-9)) {
          throw new Error(
            `scatter data-chart series "${s.name || 'Series'}" has its own x coordinates differing from the shared X axis; `
            + 'PptxGenJS scatter requires a shared X array — align xValues across series or render via Matplotlib / slidekit.py XyChartData.'
          );
        }
      }
      const yVals = (s.values || s.y || []).map(toNum);
      if (yVals.length !== xVals.length || yVals.some((v) => !Number.isFinite(v))) {
        throw new Error(`scatter data-chart series "${s.name || 'Series'}" must have ${xVals.length} numeric y/values entries`);
      }
      data.push({ name: s.name || 'Series', values: yVals });
    }
  } else {
    data = spec.series.map((s) => ({
      name: s.name || 'Series',
      labels: s.labels || spec.labels || [],
      values: s.values || [],
    }));
  }

  const colors = (spec.colors || spec.series.map((s) => s.color).filter(Boolean)).map((c) => c.replace(/^#/, ''));
  const showLegend = spec.showLegend !== undefined
    ? Boolean(spec.showLegend)
    : (spec.series.length > 1 || spec.type === 'pie' || spec.type === 'doughnut');
  const opts = {
    x, y, w, h,
    objectName,
    showLegend,
    legendPos: spec.legendPos || 'b',
    legendFontSize: spec.fontSize || 12,
    catAxisLabelFontSize: spec.fontSize || 12,
    valAxisLabelFontSize: spec.fontSize || 12,
    catAxisLabelColor: (spec.mutedColor || '52606D').replace(/^#/, ''),
    valAxisLabelColor: (spec.mutedColor || '52606D').replace(/^#/, ''),
    showValue: Boolean(spec.showValue),
    dataLabelFontSize: spec.fontSize || 12,
    valGridLine: { color: (spec.gridColor || 'E2E8F0').replace(/^#/, ''), size: 0.5 },
    catGridLine: { style: 'none' },
    lineSmooth: false,
  };
  if (spec.title) {
    opts.showTitle = true;
    opts.title = String(spec.title);
    opts.titleFontSize = spec.titleFontSize || (spec.fontSize || 12) + 2;
    opts.titleColor = (spec.titleColor || '16202A').replace(/^#/, '');
  }
  if (colors.length) opts.chartColors = colors;
  if (spec.type === 'hbar') opts.barDir = 'bar';
  if (spec.type === 'bar') opts.barDir = 'col';
  if (spec.type === 'stackedBar') { opts.barDir = 'bar'; opts.barGrouping = 'stacked'; }
  if (spec.min !== undefined) opts.valAxisMinVal = spec.min;
  if (spec.max !== undefined) opts.valAxisMaxVal = spec.max;
  if (spec.unit !== undefined) opts.valAxisMajorUnit = spec.unit;
  if (spec.valTitle) { opts.showValAxisTitle = true; opts.valAxisTitle = spec.valTitle; opts.valAxisTitleFontSize = spec.fontSize || 12; }
  if (spec.catTitle) { opts.showCatAxisTitle = true; opts.catAxisTitle = spec.catTitle; opts.catAxisTitleFontSize = spec.fontSize || 12; }
  if (spec.type === 'scatter') {
    opts.lineSize = spec.connectLines ? 2 : 0;
    opts.lineDataSymbolSize = 7;
  }
  slide.addChart(chartType, data, opts);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.input) {
    console.error('Usage: node html_to_pptx.mjs <slides.html> (-o <deck.pptx> | --preview-only --out-dir <dir>)');
    process.exit(2);
  }
  const inputPath = path.resolve(opts.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`Input HTML not found: ${inputPath}`);
    process.exit(2);
  }
  if (opts.previewOnly) {
    if (!opts.outDir) { console.error('--out-dir is required with --preview-only'); process.exit(2); }
    const outDir = path.resolve(opts.outDir);
    if (fs.existsSync(outDir) && fs.readdirSync(outDir).length > 0) {
      console.error(`Output directory is not empty: ${outDir}`);
      process.exit(2);
    }
    fs.mkdirSync(outDir, { recursive: true });
  } else {
    if (!opts.output) { console.error('-o/--output is required unless --preview-only is used'); process.exit(2); }
    const outFile = path.resolve(opts.output);
    if (fs.existsSync(outFile) && !opts.force) {
      console.error(`Output already exists (pass --force or choose a new filename): ${outFile}`);
      process.exit(2);
    }
  }

  const pw = loadPkg(['playwright-core', 'playwright']);
  if (!pw) {
    console.error('playwright-core not found. Install it in the task directory (`npm install playwright-core`) or set PC_NODE_MODULES.');
    process.exit(2);
  }
  let PptxGenJS = null;
  if (!opts.previewOnly) {
    PptxGenJS = loadPkg(['pptxgenjs']);
    if (!PptxGenJS) {
      console.error('pptxgenjs not found. Install it in the task directory (`npm install pptxgenjs`) or set PC_NODE_MODULES.');
      process.exit(2);
    }
  }

  const browser = await launchBrowser(pw);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-html2pptx-'));
  try {
    const dpr = opts.scale !== null ? opts.scale : (opts.previewOnly ? 1 : 2);
    const context = await browser.newContext({
      viewport: { width: STAGE_W, height: STAGE_H },
      deviceScaleFactor: dpr,
    });
    const page = await context.newPage();
    await page.goto(pathToFileURL(inputPath).href, { waitUntil: 'networkidle' });
    await page.addStyleTag({
      content: `
        html, body { margin: 0 !important; padding: 0 !important; width: ${STAGE_W}px !important; background: transparent !important; display: block !important; overflow: hidden !important; }
        .slide, section[data-slide] { width: ${STAGE_W}px !important; height: ${STAGE_H}px !important; min-width: ${STAGE_W}px !important; max-width: ${STAGE_W}px !important; flex-shrink: 0 !important; margin: 0 !important; }
      `,
    });
    await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve());
    await page.waitForTimeout(250);

    const slideCount = await page.locator('.slide, section[data-slide]').count();
    if (!slideCount) {
      throw new Error('No <section class="slide"> elements found in HTML');
    }

    const previewDir = opts.previewOnly ? path.resolve(opts.outDir) : (opts.previewDir ? path.resolve(opts.previewDir) : null);
    if (previewDir) fs.mkdirSync(previewDir, { recursive: true });

    const allLint = [];
    const savedPreviews = [];
    const extracted = [];

    const setActiveSlideStyle = async (activeIdx) => {
      await page.evaluate((idx) => {
        let st = document.getElementById('pc-active-slide-style');
        if (!st) {
          st = document.createElement('style');
          st.id = 'pc-active-slide-style';
          document.head.appendChild(st);
        }
        if (idx === null) {
          st.textContent = '';
        } else {
          st.textContent = `
            .slide:not([data-pc-slide-idx="${idx}"]), section[data-slide]:not([data-pc-slide-idx="${idx}"]) { display: none !important; }
          `;
        }
        window.scrollTo(0, 0);
      }, activeIdx);
    };

    const setIsoStyle = async (cssText) => {
      await page.evaluate((css) => {
        let st = document.getElementById('pc-iso-style');
        if (!css) {
          if (st) st.remove();
          return;
        }
        if (!st) {
          st = document.createElement('style');
          st.id = 'pc-iso-style';
          document.head.appendChild(st);
        }
        st.textContent = css;
      }, cssText);
    };

    for (let i = 0; i < slideCount; i++) {
      await page.evaluate((idx) => {
        const sl = document.querySelectorAll('.slide, section[data-slide]')[idx];
        if (sl) sl.setAttribute('data-pc-slide-idx', String(idx));
      }, i);
      await setActiveSlideStyle(i);
      await page.waitForTimeout(50);
      if (previewDir) {
        const fname = `slide-${String(i + 1).padStart(3, '0')}.png`;
        await page.screenshot({ path: path.join(previewDir, fname), clip: { x: 0, y: 0, width: STAGE_W, height: STAGE_H } });
        savedPreviews.push(fname);
      }
      const data = await page.evaluate(inspectAndExtractSlide, i);
      if (data.lint.length) {
        for (const item of data.lint) allLint.push({ slide: i + 1, ...item });
      }
      extracted.push(data);
    }

    if (opts.previewOnly) {
      const summary = {
        input: inputPath,
        slides: slideCount,
        saved: savedPreviews,
        lint_count: allLint.length,
        lint_codes: [...new Set(allLint.map((l) => l.code))].sort(),
        lint: allLint,
      };
      fs.writeFileSync(path.join(previewDir, 'preview.json'), JSON.stringify(summary, null, 2), 'utf8');
      console.log(JSON.stringify(summary, null, 2));
      return;
    }

    const pptx = new PptxGenJS();
    pptx.defineLayout({ name: 'PC_16_9', width: STAGE_W / PX_PER_IN, height: STAGE_H / PX_PER_IN });
    pptx.layout = 'PC_16_9';

    const sidecar = {
      svgs: {}, maths: {}, graphic_frame_names: {},
      latin_to_ea: {}, shape_ea_runs: {}, shape_latin_to_ea: {},
      morph_renames: {}, transitions: {}, bg_hints: {},
      animation_effect: 'fade', animation_duration_ms: 280,
    };
    const counts = {
      shapes: 0, chromes: 0, scenic_backdrops: 0, textboxes: 0,
      tables: 0, svgs: 0, images: 0, charts: 0, maths_omml: 0, maths_raster: 0,
    };
    let nameSeq = 0;
    const tagName = (prefix, step) => {
      nameSeq += 1;
      const base = `${prefix}_${nameSeq}`;
      return step ? `PC_STEP::${step}::${base}` : base;
    };
    const tagChromeName = (bgHintHex, step) => {
      nameSeq += 1;
      const core = `PC_CHROME::${bgHintHex || 'NONE'}::chrome_${nameSeq}`;
      return step ? `PC_STEP::${step}::${core}` : core;
    };
    const recordMorph = (pageNum, objName, morphId) => {
      if (!morphId) return;
      const pKey = String(pageNum);
      if (!sidecar.morph_renames[pKey]) sidecar.morph_renames[pKey] = {};
      sidecar.morph_renames[pKey][objName] = morphId;
    };
    const recordShapeEa = (pageNum, objName, runEas, shapeL2e) => {
      const pKey = String(pageNum);
      if (runEas && runEas.some(Boolean)) {
        if (!sidecar.shape_ea_runs[pKey]) sidecar.shape_ea_runs[pKey] = {};
        sidecar.shape_ea_runs[pKey][objName] = runEas;
      }
      if (shapeL2e && Object.keys(shapeL2e).length) {
        if (!sidecar.shape_latin_to_ea[pKey]) sidecar.shape_latin_to_ea[pKey] = {};
        sidecar.shape_latin_to_ea[pKey][objName] = shapeL2e;
      }
    };

    for (let i = 0; i < extracted.length; i++) {
      const sdata = extracted[i];
      const pageNum = i + 1;
      await setActiveSlideStyle(i);
      await page.waitForTimeout(40);
      Object.assign(sidecar.latin_to_ea, sdata.latinToEa || {});
      if (sdata.transition) sidecar.transitions[String(pageNum)] = sdata.transition;

      const slide = pptx.addSlide();
      slide.background = { color: sdata.background || 'FFFFFF' };
      let gfIndex = 0;

      if (sdata.hasBgImage) {
        const usePng = opts.bgFormat === 'png';
        const bgFile = path.join(tmpDir, `bg-${pageNum}.${usePng ? 'png' : 'jpg'}`);
        await setIsoStyle(`
          [data-pc-slide-idx="${i}"] > :not([data-layer="backdrop"]) { visibility: hidden !important; }
          [data-pc-slide-idx="${i}"] [data-layer="backdrop"] { visibility: visible !important; }
        `);
        try {
          const shotOpts = usePng
            ? { path: bgFile, type: 'png', clip: { x: 0, y: 0, width: STAGE_W, height: STAGE_H } }
            : { path: bgFile, type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: STAGE_W, height: STAGE_H } };
          await page.screenshot(shotOpts);
        } finally {
          await setIsoStyle(null);
        }
        slide.background = { path: bgFile };
        if (sdata.backgroundHint) {
          sidecar.bg_hints[String(pageNum)] = sdata.backgroundHint;
        }
        counts.scenic_backdrops += 1;
      }

      if (sdata.notes) slide.addNotes(sdata.notes);

      const recordGfName = (objName) => {
        const key = String(pageNum);
        if (!sidecar.graphic_frame_names[key]) sidecar.graphic_frame_names[key] = [];
        sidecar.graphic_frame_names[key].push({ gf_index: gfIndex, name: objName });
        gfIndex += 1;
      };

      // Emit surfaces (chrome/shape) before foreground content within each step bucket so soft shadows never occlude text.
      const isSurface = (e) => e.kind === 'chrome' || e.kind === 'shape';
      const orderedElements = sdata.elements
        .map((el, idx) => ({ el, idx }))
        .sort((a, b) => {
          const sa = a.el.step || 0;
          const sb = b.el.step || 0;
          if (sa !== sb) return sa - sb;
          const pa = isSurface(a.el) ? 0 : 1;
          const pb = isSurface(b.el) ? 0 : 1;
          if (pa !== pb) return pa - pb;
          return a.idx - b.idx;
        })
        .map((item) => item.el);

      for (const el of orderedElements) {
        const x = el.box.x / PX_PER_IN;
        const y = el.box.y / PX_PER_IN;
        const w = el.box.w / PX_PER_IN;
        const h = el.box.h / PX_PER_IN;

        if (el.kind === 'chrome') {
          const pngFile = path.join(tmpDir, `${el.captureId}.png`);
          const cid = el.captureId;
          const isoCss = el.usesBackdropFilter
            ? `
              [data-pc-slide-idx="${i}"] > :not([data-layer="backdrop"]) { visibility: hidden !important; }
              [data-pc-slide-idx="${i}"] [data-layer="backdrop"] { visibility: visible !important; }
              [data-pc-chrome-id="${cid}"] {
                visibility: visible !important;
                color: transparent !important;
                -webkit-text-fill-color: transparent !important;
                text-shadow: none !important;
                box-shadow: ${el.insetShadowsCss || 'none'} !important;
              }
              [data-pc-chrome-id="${cid}"]::before, [data-pc-chrome-id="${cid}"]::after { visibility: visible !important; }
              [data-pc-chrome-id="${cid}"] * { visibility: hidden !important; }
            `
            : `
              [data-pc-slide-idx="${i}"] { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
              [data-pc-slide-idx="${i}"]::before, [data-pc-slide-idx="${i}"]::after { display: none !important; }
              [data-pc-slide-idx="${i}"] * { visibility: hidden !important; }
              [data-pc-chrome-id="${cid}"] {
                visibility: visible !important;
                color: transparent !important;
                -webkit-text-fill-color: transparent !important;
                text-shadow: none !important;
              }
              [data-pc-chrome-id="${cid}"]::before, [data-pc-chrome-id="${cid}"]::after { visibility: visible !important; }
              [data-pc-chrome-id="${cid}"] * { visibility: hidden !important; }
            `;
          await setIsoStyle(isoCss);
          try {
            await page.screenshot({
              path: pngFile,
              clip: { x: el.box.x, y: el.box.y, width: el.box.w, height: el.box.h },
              omitBackground: !el.usesBackdropFilter,
            });
          } finally {
            await setIsoStyle(null);
          }
          const objName = tagChromeName(el.bgHintHex, el.step);
          slide.addImage({ path: pngFile, x, y, w, h, objectName: objName });
          recordMorph(pageNum, objName, el.morphId);
          counts.chromes += 1;
        } else if (el.kind === 'shape') {
          const isRound = el.radiusPx >= 2 && Math.min(el.box.w, el.box.h) >= 8;
          const shapeType = isRound ? pptx.ShapeType.roundRect : pptx.ShapeType.rect;
          const objName = tagName('shape', el.step);
          const shapeOpts = { x, y, w, h, objectName: objName };
          if (el.fill) {
            shapeOpts.fill = (el.fillAlpha !== undefined && el.fillAlpha < 0.985)
              ? { color: el.fill, transparency: Math.round((1 - el.fillAlpha) * 100) }
              : { color: el.fill };
          } else {
            shapeOpts.fill = { type: 'none' };
          }
          if (el.borderColor && el.borderPt > 0) {
            shapeOpts.line = (el.borderAlpha !== undefined && el.borderAlpha < 0.985)
              ? { color: el.borderColor, pt: el.borderPt, transparency: Math.round((1 - el.borderAlpha) * 100) }
              : { color: el.borderColor, pt: el.borderPt };
          } else {
            shapeOpts.line = { type: 'none' };
          }
          if (isRound) shapeOpts.rectRadius = Math.min(0.5, el.radiusPx / Math.min(el.box.w, el.box.h));
          if (el.shadow) {
            // Fresh object literal every call to avoid PptxGenJS in-place shadow mutation bug.
            shapeOpts.shadow = {
              type: 'outer',
              color: el.shadow.color,
              blur: el.shadow.blurPt,
              offset: el.shadow.offsetPt,
              angle: el.shadow.angleDeg,
              opacity: el.shadow.opacity,
            };
          }
          slide.addShape(shapeType, shapeOpts);
          recordMorph(pageNum, objName, el.morphId);
          counts.shapes += 1;
        } else if (el.kind === 'text') {
          const textRuns = [];
          const runEas = [];
          const shapeL2e = {};
          for (const r of el.runs) {
            if (r.breakLine) {
              if (textRuns.length) textRuns[textRuns.length - 1].options.breakLine = true;
              else { textRuns.push({ text: '', options: { breakLine: true } }); runEas.push(null); }
              continue;
            }
            const hasCjk = /[\u3000-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(r.text);
            textRuns.push({
              text: r.text,
              options: {
                fontFace: r.fontFace,
                fontSize: r.fontSizePt,
                bold: r.bold,
                italic: r.italic,
                underline: r.underline ? { style: 'sng' } : undefined,
                color: r.color,
                lang: hasCjk ? 'zh-CN' : 'en-US',
                charSpacing: r.charSpacingPt !== null && r.charSpacingPt !== undefined ? r.charSpacingPt : undefined,
                subscript: r.sub || undefined,
                superscript: r.sup || undefined,
                highlight: r.highlight || undefined,
              },
            });
            runEas.push(r.eaFont || null);
            if (r.eaFont && r.fontFace && !shapeL2e[r.fontFace]) shapeL2e[r.fontFace] = r.eaFont;
          }
          if (!textRuns.length) continue;
          const bulletOpt = el.bulletKind && el.bulletKind.kind === 'number'
            ? { type: 'number', numberStartAt: el.bulletKind.startAt || 1, indent: 18 }
            : (el.bulletKind && el.bulletKind.kind === 'bullet' ? { indent: 14 } : undefined);
          const objName = tagName('text', el.step);
          slide.addText(textRuns, {
            x, y, w, h,
            margin: 0,
            align: mapAlign(el.align),
            valign: mapValign(el.valign),
            wrap: true,
            lineSpacingMultiple: el.lineMultiple,
            bullet: bulletOpt,
            objectName: objName,
          });
          recordShapeEa(pageNum, objName, runEas, shapeL2e);
          recordMorph(pageNum, objName, el.morphId);
          counts.textboxes += 1;
        } else if (el.kind === 'table') {
          const tblRunEas = [];
          const tblL2e = {};
          const pptRows = el.rows.map((row) => row.map((cell) => {
            const cellRuns = cell.runs.map((r) => {
              if (r.breakLine) return { text: '\n', options: {} };
              const hasCjk = /[\u3000-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(r.text);
              tblRunEas.push(r.eaFont || null);
              if (r.eaFont && r.fontFace && !tblL2e[r.fontFace]) tblL2e[r.fontFace] = r.eaFont;
              return {
                text: r.text,
                options: {
                  fontFace: r.fontFace,
                  fontSize: r.fontSizePt,
                  bold: r.bold,
                  italic: r.italic,
                  underline: r.underline ? { style: 'sng' } : undefined,
                  color: r.color,
                  lang: hasCjk ? 'zh-CN' : 'en-US',
                  charSpacing: r.charSpacingPt !== null && r.charSpacingPt !== undefined ? r.charSpacingPt : undefined,
                  subscript: r.sub || undefined,
                  superscript: r.sup || undefined,
                  highlight: r.highlight || undefined,
                },
              };
            });
            const b = cell.borders;
            const edge = (side) => side ? { pt: side.pt, color: side.color } : { type: 'none' };
            return {
              text: cellRuns.length ? cellRuns : '',
              options: {
                align: mapAlign(cell.align),
                valign: mapValign(cell.valign),
                colspan: cell.colspan > 1 ? cell.colspan : undefined,
                rowspan: cell.rowspan > 1 ? cell.rowspan : undefined,
                fill: cell.fill ? { color: cell.fill } : undefined,
                border: [edge(b.top), edge(b.right), edge(b.bottom), edge(b.left)],
                margin: cell.pad.map((p) => +(p * 0.75).toFixed(1)),
              },
            };
          }));
          const colW = el.colWidths.length ? el.colWidths.map((v) => v / PX_PER_IN) : undefined;
          const rowH = el.rowHeights.length ? el.rowHeights.map((v) => v / PX_PER_IN) : undefined;
          const objName = tagName('table', el.step);
          slide.addTable(pptRows, {
            x, y, w, h,
            colW,
            rowH,
            autoPage: false,
            border: { type: 'none' },
            objectName: objName,
          });
          recordGfName(objName);
          recordShapeEa(pageNum, objName, tblRunEas, tblL2e);
          recordMorph(pageNum, objName, el.morphId);
          counts.tables += 1;
        } else if (el.kind === 'svg') {
          const pngFile = path.join(tmpDir, `${el.captureId}.png`);
          const cid = el.captureId;
          const cropX = Math.max(0, Math.floor(el.box.x));
          const cropY = Math.max(0, Math.floor(el.box.y));
          const cropW = Math.max(2, Math.min(STAGE_W - cropX, Math.ceil(el.box.w)));
          const cropH = Math.max(2, Math.min(STAGE_H - cropY, Math.ceil(el.box.h)));
          await setIsoStyle(`
            [data-pc-slide-idx="${i}"] { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
            [data-pc-slide-idx="${i}"]::before, [data-pc-slide-idx="${i}"]::after { display: none !important; }
            [data-pc-slide-idx="${i}"] * { visibility: hidden !important; }
            [data-pc-capture-id="${cid}"], [data-pc-capture-id="${cid}"] * { visibility: visible !important; }
          `);
          try {
            await page.screenshot({ path: pngFile, clip: { x: cropX, y: cropY, width: cropW, height: cropH }, omitBackground: true });
          } finally {
            await setIsoStyle(null);
          }
          const objName = tagName('svg', el.step);
          slide.addImage({ path: pngFile, x: cropX / PX_PER_IN, y: cropY / PX_PER_IN, w: cropW / PX_PER_IN, h: cropH / PX_PER_IN, objectName: objName });
          if (opts.embedSvg) {
            const svgFile = path.join(tmpDir, `${el.captureId}.svg`);
            fs.writeFileSync(svgFile, el.svgMarkup, 'utf8');
            sidecar.svgs[objName] = svgFile;
          }
          recordMorph(pageNum, objName, el.morphId);
          counts.svgs += 1;
        } else if (el.kind === 'image' || el.kind === 'raster') {
          const pngFile = path.join(tmpDir, `${el.captureId}.png`);
          const cid = el.captureId;
          const cropX = Math.max(0, Math.floor(el.box.x));
          const cropY = Math.max(0, Math.floor(el.box.y));
          const cropW = Math.max(2, Math.min(STAGE_W - cropX, Math.ceil(el.box.w)));
          const cropH = Math.max(2, Math.min(STAGE_H - cropY, Math.ceil(el.box.h)));
          if (el.kind === 'raster') {
            await setIsoStyle(`
              [data-pc-slide-idx="${i}"] { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
              [data-pc-slide-idx="${i}"]::before, [data-pc-slide-idx="${i}"]::after { display: none !important; }
              [data-pc-slide-idx="${i}"] * { visibility: hidden !important; }
              [data-pc-capture-id="${cid}"], [data-pc-capture-id="${cid}"] * { visibility: visible !important; }
            `);
          }
          try {
            await page.screenshot({ path: pngFile, clip: { x: cropX, y: cropY, width: cropW, height: cropH }, omitBackground: el.kind === 'raster' });
          } finally {
            if (el.kind === 'raster') await setIsoStyle(null);
          }
          const objName = tagName(el.kind, el.step);
          slide.addImage({ path: pngFile, x: cropX / PX_PER_IN, y: cropY / PX_PER_IN, w: cropW / PX_PER_IN, h: cropH / PX_PER_IN, objectName: objName });
          recordMorph(pageNum, objName, el.morphId);
          counts.images += 1;
        } else if (el.kind === 'chart') {
          const objName = tagName('chart', el.step);
          addNativeChart(pptx, slide, el, objName);
          recordGfName(objName);
          recordMorph(pageNum, objName, el.morphId);
          counts.charts += 1;
        } else if (el.kind === 'math') {
          const pyEnv = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
          const mathAlign = mapAlign(el.align);
          const probe = spawnSync(opts.python, ['-B', '-X', 'utf8', path.join(HERE, 'omml.py'), '--size', String(el.fontSizePt), '--color', el.color, '--align', mathAlign, '--', el.latex], { encoding: 'utf8', env: pyEnv });
          let ommlOk = false;
          if (probe.status === 0) {
            try { ommlOk = Boolean(JSON.parse(probe.stdout).ok); } catch {}
          }
          if (ommlOk) {
            const objName = tagName('math', el.step);
            slide.addText(el.latex, {
              x, y, w, h, margin: 0, fontSize: el.fontSizePt, color: el.color,
              align: mathAlign, valign: 'middle', objectName: objName,
            });
            sidecar.maths[objName] = { latex: el.latex, size_pt: el.fontSizePt, color: el.color, align: mathAlign };
            recordMorph(pageNum, objName, el.morphId);
            counts.maths_omml += 1;
          } else {
            const pngFile = path.join(tmpDir, `${el.captureId}.png`);
            await page.locator(`[data-pc-capture-id="${el.captureId}"]`).screenshot({ path: pngFile, omitBackground: true });
            const objName = tagName('math_img', el.step);
            slide.addImage({ path: pngFile, x, y, w, h, objectName: objName });
            recordMorph(pageNum, objName, el.morphId);
            counts.maths_raster += 1;
          }
        }
      }
    }

    const rawPptx = path.join(tmpDir, 'raw.pptx');
    await pptx.writeFile({ fileName: rawPptx });

    const sidecarPath = path.join(tmpDir, 'sidecar.json');
    fs.writeFileSync(sidecarPath, JSON.stringify(sidecar, null, 2), 'utf8');

    const finalOut = path.resolve(opts.output);
    fs.mkdirSync(path.dirname(finalOut), { recursive: true });
    if (fs.existsSync(finalOut) && opts.force) fs.unlinkSync(finalOut);

    const postArgs = [
      '-B',
      '-X', 'utf8',
      path.join(HERE, 'ooxml_post.py'),
      rawPptx,
      '-o', finalOut,
      '--cjk-font', opts.cjkFont,
      '--sidecar', sidecarPath,
    ];
    if (opts.motionOut) postArgs.push('--motion-out', path.resolve(opts.motionOut));
    if (opts.applyMotion) postArgs.push('--apply-motion');

    const pyEnv = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
    const postRes = spawnSync(opts.python, postArgs, { encoding: 'utf8', env: pyEnv });
    if (postRes.status !== 0) {
      throw new Error('OOXML post-processing failed: ' + (postRes.stderr || postRes.stdout));
    }
    const postStats = JSON.parse(postRes.stdout);

    console.log(JSON.stringify({
      output: finalOut,
      slides: slideCount,
      counts,
      ooxml_post: postStats,
      lint_count: allLint.length,
      lint_codes: [...new Set(allLint.map((l) => l.code))].sort(),
      lint: allLint,
      previews: savedPreviews,
      note: 'Compiled to natively editable PPTX. Run audit_pptx.py and render_pptx.py to verify real Office rendering.',
    }, null, 2));
  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err.message || String(err));
  process.exit(1);
});
