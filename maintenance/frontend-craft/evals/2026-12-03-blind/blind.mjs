// 把 runs/<题目>-<臂>/index.html 截图并打乱成盲评页。
// 用法：node blind.mjs    （环境变量 TAG=qwen 时读 runs-qwen/、写 blind-qwen/ 和 blind-key-qwen.json；
//       只比其中几臂时设 ARMS=A,C；
//       需要环境变量 VC_NODE_MODULES 指向装有 playwright-core 的目录，默认用 VideoCraftLab 的）
// 输出：blind/index.html（给评审看，只有 X/Y/Z）、blind/shots/*.png、blind-key.json（对应关系，评完再打开）
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomInt } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const mods = process.env.VC_NODE_MODULES || 'D:/Program Project/VideoCraftLab/deps/node_modules';
const { chromium } = createRequire(join(mods, 'x.js'))('playwright-core');

const topics = readdirSync(join(here, 'prompts')).filter(f => f.endsWith('.txt')).map(f => f.replace(/\.txt$/, '')).sort();
const arms = (process.env.ARMS || 'A,B,C').split(',');
const labels = ['X', 'Y', 'Z'].slice(0, arms.length);
const sfx = process.env.TAG ? `-${process.env.TAG}` : '';
const out = join(here, 'blind' + sfx), shots = join(out, 'shots');
mkdirSync(shots, { recursive: true });

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe });
const key = {}, facts = {};
let html = `<!doctype html><meta charset="utf-8"><title>前端盲评 2026-12-03</title>
<style>body{font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;margin:24px;background:#f4f4f2;color:#222}
h2{margin:40px 0 4px}p.q{max-width:70em;color:#555;margin:0 0 12px}
.row{display:grid;grid-template-columns:repeat(${arms.length},1fr);gap:16px}.cell{background:#fff;border:1px solid #ddd;padding:10px}
.cell h3{margin:0 0 8px;font-size:18px}.pair{display:grid;grid-template-columns:3fr 1fr;gap:8px;align-items:start}
img{width:100%;border:1px solid #ccc;display:block}a{color:#06c}</style>
<h1>前端盲评</h1><p class="q">每题 ${arms.length} 个版本，顺序已打乱。左图是 1440 宽桌面整页，右图是 390 宽手机整页；点“打开页面”看可交互的原页面。每题请选一个最好的和一个最差的，愿意的话写一句原因。</p>`;

for (const t of topics) {
  const order = shuffle(arms);
  key[t] = Object.fromEntries(order.map((a, i) => [labels[i], a]));
  html += `<h2>${t}</h2><p class="q">${readFileSync(join(here, 'prompts', t + '.txt'), 'utf8').trim().replace(/</g, '&lt;')}</p><div class="row">`;
  for (let i = 0; i < arms.length; i++) {
    const dir = join(here, 'runs' + sfx, `${t}-${order[i]}`), page0 = join(dir, 'index.html');
    const id = `${t}-${labels[i]}`;
    if (!existsSync(page0)) { html += `<div class="cell"><h3>${labels[i]}</h3>没有交付 index.html</div>`; facts[id] = { delivered: false }; continue; }
    const errs = [];
    for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: tag === 'm', hasTouch: tag === 'm' });
      const page = await ctx.newPage();
      page.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
      page.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
      await page.goto(pathToFileURL(page0).href, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      // 滚一遍触发进场动画和懒加载，再回到顶部截整页
      await page.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth > innerWidth + 1 }));
      facts[id] = { ...(facts[id] || { delivered: true }), [tag]: m };
      await page.screenshot({ path: join(shots, `${id}-${tag}.png`), fullPage: true });
      await ctx.close();
    }
    facts[id].errors = [...new Set(errs)];
    // 运行是否正常收尾：有最终输出且 stderr 没有网络错误。没收尾的页面是半成品，不能进结论。
    const tail = f => existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '';
    facts[id].finished = tail('_pi.out').trim().length > 0 && !/fetch failed|ECONNRESET|socket|ETIMEDOUT/i.test(tail('_pi.err'));
    // 复制一份去掉臂名的入口，避免链接地址泄露分组
    const { cpSync } = await import('node:fs');
    cpSync(dir, join(out, 'pages', id), { recursive: true, filter: s => !/_pi\.(out|err)$|_events\.jsonl$/.test(s) });
    html += `<div class="cell"><h3>${labels[i]} · <a href="pages/${id}/index.html" target="_blank">打开页面</a></h3><div class="pair"><a href="shots/${id}-d.png" target="_blank"><img src="shots/${id}-d.png"></a><a href="shots/${id}-m.png" target="_blank"><img src="shots/${id}-m.png"></a></div></div>`;
  }
  html += '</div>';
}
await browser.close();
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(here, `blind-key${sfx}.json`), JSON.stringify(key, null, 2));
writeFileSync(join(here, `blind-facts${sfx}.json`), JSON.stringify(facts, null, 2));
console.log('ok', Object.keys(facts).length, 'cells');
