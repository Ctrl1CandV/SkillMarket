// render.mjs — drive a seekable page in headless Chromium.
// usage:
//   node render.mjs <page.html> stills <outdir> <t1> <t2> ... [--scale s] [--jpg] [--crop x,y,w,h] [--brief brief.md]
//     one image per time: PNG at full size by default; --scale 0.5 --jpg gives ~150 KB 960 px previews to read;
//     --crop x,y,w,h (page px) keeps a 1:1 region for checking fine detail without reading the whole frame
//     with three or more full frames it also prints what to look for before the full render; --brief puts the film's idea above it
//   node render.mjs <page.html> sheet <out.jpg> [--every 1] [--cols 8] [--w 220] [--from a] [--to b] [--times a,b,c] [--still 2]
//   node render.mjs <page.html> strip <out.jpg> --at t1,t2 [--offsets -10,-4,-1,0,1,4,10] [--w 200]
//   node render.mjs <page.html> video <out.webm|out.mp4> [--from a] [--to b] [--fps n] [--scale s] [--draft] [--crf n] [--shutter 16 [--angle 180]] [--audio track.webm] [--srt subs.srt] [--mux out-av.mp4]
//     --shutter k adds motion blur from k subframes per frame; read text/readouts at frameTime(t) (kit.js) so they don't ghost
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

import { launch, FFMPEG, fileUrl } from './env.mjs';
import { checkAudioStart } from './media.mjs';
import { tryBrief } from './brief.mjs';

const argv = process.argv.slice(2);
const [pagePath, mode, target, ...rest] = argv;
const hasFlag = (k) => rest.includes('--' + k);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const FLAG_ONLY = new Set(['draft', 'jpg']);
const positional = rest.filter((x, i) => !x.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--') && !FLAG_ONLY.has(rest[i - 1].slice(2))));
const isDraft = hasFlag('draft');
const scale = parseFloat(opt('scale', isDraft ? '0.5' : '1'));

if (mode === 'video' && opt('audio')) checkAudioStart(FFMPEG, opt('audio'), Number(opt('from', '0')));
const browser = await launch();

async function openPage() {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.goto(fileUrl(pagePath));
  await page.waitForFunction(() => window.__video, null, { timeout: 60000 });
  const v = await page.evaluate(() => window.__video);
  await page.setViewportSize({ width: v.width, height: v.height });
  return { page, v };
}

async function shot(page, t, type = 'jpeg', quality = 90) {
  await page.evaluate((t) => window.__seek(t), t);
  return page.screenshot({ type, quality: type === 'jpeg' ? quality : undefined, animations: 'disabled' });
}

// Share of pixels that visibly changed since the previous tile (96 px wide grayscale; grain averages out).
const STILL = 0.002;

async function sheet(images, labels, out, { cols = 8, w = 220, aspect = 1, title = '', markStill = false } = {}) {
  const h = Math.round(w * aspect);
  const p = await browser.newPage({ viewport: { width: cols * (w + 8) + 16, height: 400 } });
  const cells = images.map((b, i) => `<figure><img src="data:image/jpeg;base64,${b.toString('base64')}"><figcaption>${labels[i]}</figcaption></figure>`).join('');
  await p.setContent(`<style>body{margin:0;padding:8px;background:#111;font:12px/1.2 monospace;color:#ccc}
  h1{font:600 14px sans-serif;color:#eee;margin:0 0 6px}
  .g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px}
  figure{margin:0} img{width:${w}px;height:${h}px;display:block;object-fit:cover;border:1px solid #333}
  figure.still img{outline:3px solid #c84;outline-offset:-3px} .still figcaption{color:#e96}
  figcaption{padding-top:2px}</style><h1>${title}</h1><div class="g">${cells}</div>`);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  let changed = [];
  if (markStill) {
    changed = await p.evaluate((still) => {
      const W = 96, out = [];
      let prev = null;
      for (const img of document.images) {
        const H = Math.max(1, Math.round(W * img.naturalHeight / img.naturalWidth));
        const ctx = new OffscreenCanvas(W, H).getContext('2d');
        ctx.drawImage(img, 0, 0, W, H);
        const d = ctx.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
        for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
        let n = 0;
        if (prev) for (let i = 0; i < g.length; i++) if (Math.abs(g[i] - prev[i]) > 6) n++;
        const share = prev ? n / g.length : null;
        if (share !== null && share < still) {
          img.parentElement.classList.add('still');
          img.parentElement.querySelector('figcaption').textContent += ' = same';
        }
        out.push(share);
        prev = g;
      }
      return out;
    }, STILL);
  }
  const H = await p.evaluate(() => document.body.scrollHeight);
  await p.setViewportSize({ width: cols * (w + 8) + 16, height: H });
  await p.screenshot({ path: out, type: 'jpeg', quality: 82, fullPage: true });
  await p.close();
  return changed;
}

// Runs of sampled frames with no visible change, as [start, end] in seconds.
function stillRuns(times, changed, minSeconds) {
  const runs = [];
  let start = null;
  for (let i = 1; i <= times.length; i++) {
    const same = i < times.length && changed[i] !== null && changed[i] < STILL;
    if (same && start === null) start = times[i - 1];
    if (!same && start !== null) {
      // Conservative: from the first to the last identical sample.
      if (times[i - 1] - start >= minSeconds) runs.push([start, times[i - 1]]);
      start = null;
    }
  }
  return runs;
}

const fmt = (t) => t.toFixed(2);
const { page, v } = await openPage();
const aspect = v.height / v.width;

if (mode === 'stills') {
  mkdirSync(target, { recursive: true });
  const jpg = hasFlag('jpg');
  const crop = opt('crop') ? opt('crop').split(',').map(Number) : null;
  if (crop && (crop.length !== 4 || crop.some((n) => !Number.isFinite(n)))) throw new Error('--crop wants x,y,w,h in page pixels');
  const clip = crop ? { x: crop[0], y: crop[1], width: crop[2], height: crop[3] } : undefined;
  for (const s of positional) {
    const t = parseFloat(s);
    await page.evaluate((t) => window.__seek(t), t);
    const name = `${target}/t${fmt(t).padStart(6, '0')}${crop ? '-crop' : ''}.${jpg ? 'jpg' : 'png'}`;
    await page.screenshot({ path: name, type: jpg ? 'jpeg' : 'png', quality: jpg ? 85 : undefined, clip, animations: 'disabled' });
  }
  console.log('stills', positional.length, '→', target);
  if (!crop && positional.length >= 3) {
    const b = tryBrief(opt('brief'));
    console.log(`
== 看这几帧，先写批评，再改，然后才渲染整片 ==
${b ? `一件事：${b.one}
那一个画面：${b.picture}${b.beats ? `\n分段：${b.beats}` : ''}
` : ''}
1. “那一个画面”做出来了吗，是哪一帧？它是不是这几帧里最好看的一帧？
2. 把字盖住：主体认得出吗，像真的吗，要看的变化看得见吗？
3. 逐帧对着“分段”看：这一帧的画面和这一段要说的意思对得上吗？哪一帧是内容在迁就画法，换一种画法会说得更清楚？
4. 这几帧是不是同一个版面只换了字？最平的是哪一帧，它还能怎么拍：换景别、换角度、让主体自己变形？
5. 质感：光从哪里来，表面是什么材料，前后有没有层次？哪一帧像一页会动的幻灯片？
6. 哪一帧最挤、最暗或最花？拿掉什么、放大什么，这一帧会更好看？颜色里谁占面积，谁只点一处？

把回答写成“批评：”一段${opt('brief') ? '加进 ' + opt('brief') : '记进 brief.md'}，挑最弱的一帧重做（不是每帧都调一点；重做可以是拿掉东西），再导出一次放在一起看。新的不如旧的就退回去。`);
  }
} else if (mode === 'sheet') {
  const every = parseFloat(opt('every', '1'));
  const from = parseFloat(opt('from', '0')), to = parseFloat(opt('to', String(v.duration - 1 / v.fps)));
  const times = opt('times') ? opt('times').split(',').map(Number) : [];
  if (!times.length) for (let t = from; t <= to + 1e-6; t += every) times.push(+t.toFixed(4));
  const imgs = [];
  for (const t of times) imgs.push(await shot(page, t, 'jpeg', 80));
  mkdirSync(dirname(resolve(target)), { recursive: true });
  const changed = await sheet(imgs, times.map((t) => 't=' + fmt(t)), target, { cols: +opt('cols', aspect > 1 ? 8 : 5), w: +opt('w', aspect > 1 ? 200 : 340), aspect, title: opt('title', pagePath), markStill: true });
  console.log('sheet', times.length, '→', target);
  // Only evenly spaced samples say how long a hold lasts.
  const runs = opt('times') ? [] : stillRuns(times, changed, +opt('still', '2'));
  if (runs.length) {
    const total = runs.reduce((s, [a, b]) => s + b - a, 0);
    console.log(`still: ${runs.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)} s`).join(', ')} — about ${total.toFixed(0)} of ${(to - from).toFixed(0)} s without visible change (tiles marked "= same"). ` +
      'A hold needs a reason (reading time, a beat before the climax); otherwise add slow motion or shorten it. See review.md.');
  }
} else if (mode === 'strip') {
  const at = opt('at').split(',').map(Number);
  const offs = opt('offsets', '-10,-4,-1,0,1,4,10').split(',').map(Number);
  const imgs = [], labels = [];
  for (const a of at) for (const o of offs) {
    const t = Math.max(0, a + o / v.fps);
    imgs.push(await shot(page, t, 'jpeg', 80)); labels.push(`${fmt(a)} ${o >= 0 ? '+' : ''}${o}f`);
  }
  await sheet(imgs, labels, target, { cols: offs.length, w: +opt('w', aspect > 1 ? 220 : 150), aspect, title: 'cut strips' });
  console.log('strip', imgs.length, '→', target);
} else if (mode === 'video') {
  const fps = parseFloat(opt('fps', isDraft ? '15' : String(v.duration > 0 ? v.fps : 30)));
  const from = parseFloat(opt('from', '0')), to = parseFloat(opt('to', String(v.duration)));
  const n = Math.round((to - from) * fps);
  mkdirSync(dirname(resolve(target)), { recursive: true });
  const outW = Math.round(v.width * scale), outH = Math.round(v.height * scale);
  // --shutter k: capture k subframes per output frame, average the first k·angle/360 (forward-looking, so cuts stay clean)
  const sub = isDraft ? 1 : Math.max(1, Math.round(+opt('shutter', '1')));
  if (isDraft && opt('shutter')) console.error('--shutter is ignored with --draft');
  const open = Math.max(1, Math.min(sub, Math.round(sub * +opt('angle', '180') / 360)));
  const vf = [];
  if (sub > 1) vf.push(`tmix=frames=${open}`, `select='eq(mod(n\\,${sub})\\,${open - 1})'`, `setpts=N/(${fps}*TB)`);
  if (outW % 2 || outH % 2) vf.push('pad=ceil(iw/2)*2:ceil(ih/2)*2');
  const evenPad = vf.length ? ['-vf', vf.join(','), ...(sub > 1 ? ['-r', String(fps)] : [])] : [];
  // .webm → VP9 (works with minimal ffmpeg builds); .mp4 → H.264 (needs libx264)
  const codec = target.endsWith('.mp4')
    ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', opt('crf', isDraft ? '24' : '18'), '-preset', isDraft ? 'ultrafast' : 'medium', '-movflags', '+faststart']
    : ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-b:v', '0', '-crf', opt('crf', isDraft ? '35' : '30'), '-row-mt', '1', '-deadline', 'good', '-cpu-used', isDraft ? '6' : '4', '-g', '60'];
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps * sub), '-i', 'pipe:0', ...evenPad, ...codec, target], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error('ffmpeg ' + c)))));
  const t0 = Date.now();
  const jpegQ = isDraft ? 84 : 94;
  for (let i = 0; i < n * sub; i++) {
    const buf = await shot(page, from + i / (fps * sub), 'jpeg', jpegQ);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (150 * sub) === 0) process.stderr.write(`frame ${i / sub}/${n} (${outW}x${outH}@${fps}fps${sub > 1 ? ` ×${sub} sub` : ''}) ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  }
  ff.stdin.end();
  await done;
  console.log('video', n, `frames (${outW}x${outH}@${fps}fps${sub > 1 ? `, shutter ${open}/${sub}` : ''}) →`, target, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  if (opt('audio')) {
    const muxed = opt('mux', target.replace(/\.(webm|mp4)$/, '-av.$1'));
    mkdirSync(dirname(resolve(muxed)), { recursive: true });
    const audio = opt('audio'), srt = opt('srt');
    const acodec = muxed.endsWith('.mp4')
      ? ['-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart']
      : from === 0 && /\.(webm|opus)$/i.test(audio) ? ['-c:a', 'copy'] : ['-c:a', 'libopus'];
    const seekAudio = from > 0 ? ['-ss', String(from)] : [];
    const subIn = srt ? [...seekAudio, '-i', srt] : [];
    const subMap = srt
      ? ['-map', '2:s:0', '-c:s', muxed.endsWith('.mp4') ? 'mov_text' : 'webvtt', '-metadata:s:s:0', 'language=zho']
      : [];
    await new Promise((r, j) => spawn(FFMPEG, ['-y', '-loglevel', 'error', '-i', target, ...seekAudio, '-i', audio, ...subIn,
      '-map', '0:v:0', '-map', '1:a:0', ...subMap, '-c:v', 'copy', ...acodec, '-t', String(n / fps), muxed],
    { stdio: 'inherit' }).on('close', (c) => (c === 0 ? r() : j(new Error('mux ' + c)))));
    console.log('muxed →', muxed);
  }
}
await browser.close();
