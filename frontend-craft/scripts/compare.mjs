#!/usr/bin/env node
// compare.mjs — screenshot two first-screen comps (A: the builder's own, B: from the drawn card), put them side by side, and print what to look for.
//
//   node compare.mjs <comp-a.html> <comp-b.html> [--concept concept.md] [--out <dir>] [--size 1440x900]
//
// It saves a.png and b.png (the first screen of each) and ab.png (both, small, side by side).
// It measures only what helps the comparison: how far the largest type stands from the body type,
// how many font families and colored hues each first screen uses, and script errors.
// It does not pick a winner. Open ab.png, then a.png and b.png, and answer the questions it prints.
import fs from 'node:fs';
import path from 'node:path';
import { launch, open } from './env.mjs';
import { tryConcept } from './concept.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const conceptFile = opt('concept', '');
const [width, height] = opt('size', '1440x900').split('x').map(Number);
const outArg = opt('out', '');
const [fileA, fileB] = args;
if (!fileA || !fileB) { console.error('usage: node compare.mjs <comp-a.html> <comp-b.html> [--concept concept.md] [--out <dir>] [--size 1440x900]'); process.exit(2); }
const outDir = path.resolve(outArg || path.join(path.dirname(fileA), '_compare'));
fs.mkdirSync(outDir, { recursive: true });

// Runs inside the page: type scale, font families and colored hues of the first screen.
function firstScreen() {
  const vh = window.innerHeight, sizes = {}, families = new Set(), hues = new Set();
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const hueOf = ([r, g, b, a]) => { if (a < 0.3) return null; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 510;
    if (d < 40 || l > 0.94) return null; const s = d / 255 / (1 - Math.abs(2 * l - 1)); if (s < 0.25) return null;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(((h * 60 + 360) % 360) / 30) % 12; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n; (n = walker.nextNode());) {
    const text = n.textContent.replace(/\s+/g, ''), el = n.parentElement;
    if (!text || !el || /^(script|style|noscript|template)$/i.test(el.tagName) || (el.checkVisibility && !el.checkVisibility())) continue;
    range.selectNodeContents(n); const r = range.getBoundingClientRect(); if (r.width <= 0 || r.top >= vh || r.bottom <= 0) continue;
    const s = getComputedStyle(el); let px = parseFloat(s.fontSize);
    const svg = el.ownerSVGElement; if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) px *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    const key = Math.round(px); sizes[key] = (sizes[key] || 0) + text.length;
    families.add(s.fontFamily.split(',')[0].replace(/["']/g, '').trim());
  }
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.top >= vh || r.bottom <= 0) continue;
    const s = getComputedStyle(el); for (const c of [s.color, s.backgroundColor]) { const h = hueOf(rgb(c)); if (h !== null) hues.add(h * 30); }
  }
  const ranked = Object.entries(sizes).map(([k, v]) => [+k, v]).sort((a, b) => b[1] - a[1]);
  const body = ranked.length ? ranked[0][0] : 0, largest = ranked.length ? Math.max(...ranked.map((r) => r[0])) : 0;
  return { body, largest, ratio: body ? +(largest / body).toFixed(1) : 0, families: [...families], hues: [...hues].sort((a, b) => a - b),
    taller: document.documentElement.scrollHeight > vh + 4, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
}

const browser = await launch();
const facts = {};
for (const [tag, file] of [['a', fileA], ['b', fileB]]) {
  const { page, context, errors } = await open(browser, file, { width, height });
  await page.waitForTimeout(1500);   // let an entrance animation reach its end state
  await page.screenshot({ path: path.join(outDir, `${tag}.png`) });
  facts[tag] = { ...(await page.evaluate(firstScreen)), errors };
  await context.close();
}
// The two screens side by side at half size: small enough to judge what survives at a glance.
const sheet = path.join(outDir, 'ab.html'), w = Math.round(width / 2), h = Math.round(height / 2);
fs.writeFileSync(sheet, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#777;display:flex;gap:16px;padding:16px;font:600 20px/1 system-ui;color:#fff}
figure{margin:0}img{display:block;width:${w}px;height:${h}px}figcaption{padding:8px 0 0}</style>
<figure><img src="a.png"><figcaption>A</figcaption></figure><figure><img src="b.png"><figcaption>B</figcaption></figure>`);
{
  const { page, context } = await open(browser, sheet, { width: w * 2 + 48, height: h + 60 });
  await page.screenshot({ path: path.join(outDir, 'ab.png') });
  await context.close();
}
fs.unlinkSync(sheet);
await browser.close();

const line = (tag, f) => `${tag.toUpperCase()}：正文 ${f.body}px，最大字 ${f.largest}px（${f.ratio} 倍），字体 ${f.families.length} 种（${f.families.slice(0, 4).join('、')}），首屏色相 ${f.hues.length} 种`
  + (f.sideways ? '；有横向滚动' : '') + (f.errors.length ? `；脚本报错 ${f.errors.length} 条：${f.errors[0]}` : '');
const c = tryConcept(conceptFile);
console.log(`${line('a', facts.a)}
${line('b', facts.b)}

截图：${path.join(outDir, 'ab.png')}（两版并排，半尺寸），${path.join(outDir, 'a.png')}，${path.join(outDir, 'b.png')}
先打开 ab.png，再分别打开两张原图，看着图回答：
${c ? `
主意：${c.idea}
记忆点：${c.memory}
` : ''}
A 是自己做的那一版，B 是照牌做的那一版。要选的是更好的一版，不是更不一样的一版。

1. 只看并排的小图：一个不知道这件事的人，第一眼更想往下看哪一版？说出画面上是什么让他想看。
2. 记忆点在哪一版第一眼就看到，占了多大？它是真做出来了，还是只摆了个样子？
3. 核心对象在哪一版更清楚、更完整、更像真的？
4. 哪一版读起来更顺：先看哪、再看哪一目了然，留白够，颜色搭在一起舒服？哪一版显得挤、重或者花？
5. 画法和内容对得上吗？哪一版的画法在帮内容说话，哪一版是内容在迁就画法？
6. 往下做完整页，每一屏的内容各不相同，哪一版的做法都接得住？

选一版，写成一行“选择：……”加进${conceptFile ? ' ' + conceptFile : ' concept.md'}：选了哪版，凭的是哪几问，另一版有哪一处更好、要搬过来。
- 只按上面的问题看图选。不因为 A 是自己先做的就偏向它，也不因为 B 少见就偏向它；真的分不出高下时选 A。
- 选了 A，B 里明显更好的局部（一个构图、一种字的用法、一处颜色）照样搬过来。
- 选了 B，牌是这一页的起点，不是整页的规定：往下哪一屏用牌的画法讲不清、显得挤或重，那一屏按内容改。`);
