import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire('D:/Program Project/VideoCraftLab/deps/node_modules/x.js')('playwright-core');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const [out, ...pages] = process.argv.slice(2);
for (const p of pages) {
  const [name, file] = p.split('=');
  for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: tag === 'm', hasTouch: tag === 'm' });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message.slice(0, 120)));
    await pg.goto(pathToFileURL(file).href, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
    await pg.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); } scrollTo(0, 0); });
    await pg.waitForTimeout(500);
    const m = await pg.evaluate(() => ({ h: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth > innerWidth + 1 }));
    await pg.screenshot({ path: `${out}/${name}-${tag}.png`, fullPage: true });
    console.log(name, tag, JSON.stringify(m), errs.join('|'));
    await ctx.close();
  }
}
await b.close();
