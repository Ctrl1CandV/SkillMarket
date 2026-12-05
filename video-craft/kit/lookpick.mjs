#!/usr/bin/env node
// lookpick.mjs — render the same picture from two look pages, put the frames side by side, and print what to look for.
//
//   node lookpick.mjs <look-a.html> <look-b.html> [--at 2.0] [--brief brief.md] [--out out/looks]
//
// Each page follows the scene convention (register + seek). The script seeks both to --at (default 0),
// saves a.jpg and b.jpg at half size and ab.jpg with both side by side, then prints the questions.
// It does not pick a winner: open ab.jpg, then the two frames, and answer.
import { mkdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { launch, fileUrl } from './env.mjs';
import { tryBrief } from './brief.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const at = parseFloat(opt('at', '0'));
const briefFile = opt('brief', '');
const outArg = opt('out', '');
const [pageA, pageB] = args;
if (!pageA || !pageB) { console.error('usage: node lookpick.mjs <look-a.html> <look-b.html> [--at seconds] [--brief brief.md] [--out dir]'); process.exit(2); }
const outDir = resolve(outArg || join(dirname(pageA), 'out', 'looks'));
mkdirSync(outDir, { recursive: true });

const browser = await launch();
const frames = [];
for (const [tag, file] of [['a', pageA], ['b', pageB]]) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 0.5 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(fileUrl(file));
  await page.waitForFunction(() => window.__video, null, { timeout: 60000 });
  const v = await page.evaluate(() => window.__video);
  await page.setViewportSize({ width: v.width, height: v.height });
  await page.evaluate((t) => window.__seek(t), at);
  const buf = await page.screenshot({ path: join(outDir, `${tag}.jpg`), type: 'jpeg', quality: 88, animations: 'disabled' });
  frames.push({ tag, data: buf.toString('base64'), errors, aspect: v.height / v.width });
  await ctx.close();
}
// Both frames side by side, small: what survives at a glance.
{
  const w = 720, page = await browser.newPage({ viewport: { width: w * 2 + 48, height: 400 } });
  await page.setContent(`<style>body{margin:0;padding:16px;background:#777;display:flex;gap:16px;font:600 20px/1 system-ui;color:#fff}figure{margin:0}img{display:block;width:${w}px}figcaption{padding:8px 0 0}</style>`
    + frames.map((f) => `<figure><img src="data:image/jpeg;base64,${f.data}"><figcaption>${f.tag.toUpperCase()}</figcaption></figure>`).join(''));
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  const h = await page.evaluate(() => document.body.scrollHeight);
  await page.setViewportSize({ width: w * 2 + 48, height: h });
  await page.screenshot({ path: join(outDir, 'ab.jpg'), type: 'jpeg', quality: 85 });
}
await browser.close();

const b = tryBrief(briefFile);
for (const f of frames) if (f.errors.length) console.log(`${f.tag.toUpperCase()} 页面报错 ${f.errors.length} 条：${f.errors[0]}`);
console.log(`定妆帧：${join(outDir, 'ab.jpg')}（两版并排），${join(outDir, 'a.jpg')}，${join(outDir, 'b.jpg')}，取自 t=${at}
先打开 ab.jpg，再分别打开两帧，看着图回答：
${b ? `
一件事：${b.one}
那一个画面：${b.picture}${b.beats ? `\n分段：${b.beats}` : ''}
` : ''}
A 是自己做的那一版，B 是照牌做的那一版。要选的是更好的一版，不是更不一样的一版。

1. 只看并排的小图：坐在观看场合里的人，第一眼更想看下去的是哪一版？说出画面上是什么让他想看。
2. 把字盖住：哪一版里主体认得出、更完整、更像真的，要看的那个变化看得见？
3. 质感：光从哪里来，表面是什么材料，前后有没有层次？哪一版立得住，哪一版像一页会动的幻灯片？
4. 哪一版看着舒服：主次分明，有留白，颜色搭得上？哪一版挤、暗、重或者花？
5. 这一帧动起来之后，哪一版有东西可动？说得出它怎么动（什么在走、往哪走、按什么节奏）的那一版加分。
6. 对着“分段”逐段想：每一段要说的意思不一样，哪一版的画法每一段都接得住，哪一版会把每一段压成同一个样子，让内容迁就画法？

选一版，写成一行“选择：……”加进${briefFile ? ' ' + briefFile : ' brief.md'}：选了哪版，凭的是哪几问，另一版有哪一处更好、要搬过来。
- 只按上面的问题看图选。不因为 A 是自己先做的就偏向它，也不因为 B 少见就偏向它；真的分不出高下时选 A。
- 选了 A，B 里明显更好的局部（一种构图、一种字的用法、一处颜色或质感）照样搬过来。
- 选了 B，牌是这支片子的起点，不是每一段的规定：哪一段用牌的画法说不清那一段的意思，那一段按内容换画法，用主体、颜色或标志把全片串起来。`);
