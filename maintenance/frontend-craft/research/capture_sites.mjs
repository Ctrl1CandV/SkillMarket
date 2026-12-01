// capture_sites.mjs — capture 1440x900 above-the-fold + scrolled-fold screenshots and DOM design metrics
// Usage: node capture_sites.mjs <candidates.json> <out_dir> [--only id1,id2] [--concurrency 4]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('D:/Program Project/VideoCraftLab/deps/noop.js');
const pw = require('playwright-core');

const args = process.argv.slice(2);
const candidatesPath = args[0];
const outDir = args[1];
let onlyIds = null;
let concurrency = 4;
for (let i = 2; i < args.length; i++) {
  if (args[i] === '--only' && args[i + 1]) { onlyIds = new Set(args[++i].split(',').map(s => s.trim()).filter(Boolean)); }
  else if (args[i] === '--concurrency' && args[i + 1]) { concurrency = Math.max(1, parseInt(args[++i], 10) || 4); }
}

if (!candidatesPath || !outDir) {
  console.error('Usage: node capture_sites.mjs <candidates.json> <out_dir> [--only id1,id2] [--concurrency 4]');
  process.exit(2);
}

const candidates = JSON.parse(fs.readFileSync(candidatesPath, 'utf8'))
  .filter(c => !onlyIds || onlyIds.has(c.id));

fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });

const proxyServer = process.env.FC_PROXY || 'http://127.0.0.1:7897';

async function launchBrowser() {
  const launchOpts = {
    headless: true,
    proxy: { server: proxyServer },
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage'
    ]
  };
  for (const extra of [{}, { channel: 'chrome' }, { channel: 'msedge' }]) {
    try { return await pw.chromium.launch({ ...launchOpts, ...extra }); }
    catch { /* try next */ }
  }
  throw new Error('Could not launch Chromium / Chrome / Edge');
}

function parseRgbLuminance(cssColor) {
  if (!cssColor) return null;
  const m = cssColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return +(0.2126 * r + 0.7152 * g + 0.0722 * b).toFixed(3);
}

async function captureOne(browser, item) {
  const t0 = Date.now();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: item.url.includes('.cn') || item.url.includes('sspai') ? 'zh-CN' : 'en-US',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();
  const result = {
    id: item.id,
    track: item.track,
    track_label: item.track_label,
    title: item.title,
    url: item.url,
    why: item.why,
    status: 'ok',
    http_status: null,
    final_url: item.url,
    error: null,
    ms: 0,
    hero_img: `shots/${item.id}-hero.jpg`,
    scroll_img: null,
    metrics: null
  };

  try {
    const resp = await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    result.http_status = resp ? resp.status() : null;
    result.final_url = page.url();

    // Wait briefly for network & webfonts / initial animations
    try { await page.waitForLoadState('networkidle', { timeout: 7000 }); } catch {}
    await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve()).catch(() => {});
    await page.waitForTimeout(1400);

    // Check if blocked by anti-bot / Cloudflare / error page (never bypass, just detect & skip)
    const diag = await page.evaluate(() => {
      const title = (document.title || '').trim();
      const text = (document.body?.innerText || '').trim();
      const lower = (title + '\n' + text.slice(0, 600)).toLowerCase();
      const blocked = (
        lower.includes('just a moment') ||
        lower.includes('verify you are human') ||
        lower.includes('attention required') ||
        lower.includes('access denied') ||
        lower.includes('cloudflare') && text.length < 400 ||
        lower.includes('captcha') && text.length < 500
      );
      const bodyStyle = getComputedStyle(document.body);
      const htmlStyle = getComputedStyle(document.documentElement);
      const bg = bodyStyle.backgroundColor && bodyStyle.backgroundColor !== 'rgba(0, 0, 0, 0)'
        ? bodyStyle.backgroundColor : htmlStyle.backgroundColor;

      const h1 = document.querySelector('h1');
      const h1Style = h1 ? getComputedStyle(h1) : null;
      const fonts = new Set();
      document.querySelectorAll('h1,h2,p,a,button,span').forEach((el, idx) => {
        if (idx < 120) {
          const ff = getComputedStyle(el).fontFamily;
          if (ff) fonts.add(ff.split(',')[0].replace(/['"]/g, '').trim());
        }
      });

      return {
        pageTitle: title.slice(0, 120),
        textLen: text.length,
        blocked,
        bgColor: bg,
        bodyFont: (bodyStyle.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim(),
        bodySize: parseFloat(bodyStyle.fontSize) || 16,
        h1Font: h1Style ? (h1Style.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim() : null,
        h1Size: h1Style ? parseFloat(h1Style.fontSize) : null,
        fontList: [...fonts].slice(0, 6),
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight
      };
    });

    if (diag.blocked || (result.http_status && result.http_status >= 400)) {
      result.status = 'blocked';
      result.error = diag.blocked ? `Anti-bot / challenge page (${diag.pageTitle})` : `HTTP ${result.http_status}`;
    } else {
      const lum = parseRgbLuminance(diag.bgColor);
      result.metrics = {
        ...diag,
        bgLuminance: lum,
        isDark: lum !== null ? lum < 0.25 : null,
        scaleRatio: diag.h1Size && diag.bodySize ? +(diag.h1Size / diag.bodySize).toFixed(2) : null
      };

      const heroPath = path.join(outDir, 'shots', `${item.id}-hero.jpg`);
      await page.screenshot({ path: heroPath, type: 'jpeg', quality: 86 });

      // Capture a second fold if the page is tall enough
      if (diag.scrollHeight > 1450) {
        const scrollY = Math.min(920, Math.floor(diag.scrollHeight - 900));
        await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), scrollY);
        await page.waitForTimeout(900);
        const scrollPath = path.join(outDir, 'shots', `${item.id}-scroll.jpg`);
        await page.screenshot({ path: scrollPath, type: 'jpeg', quality: 84 });
        result.scroll_img = `shots/${item.id}-scroll.jpg`;
      }
    }
  } catch (err) {
    result.status = 'error';
    result.error = String(err && err.message || err).split('\n')[0].slice(0, 200);
  } finally {
    result.ms = Date.now() - t0;
    await context.close().catch(() => {});
  }
  const tag = result.status === 'ok' ? 'OK' : result.status.toUpperCase();
  console.log(`[${tag}] ${item.id} (${result.ms}ms) ${result.error || result.metrics?.pageTitle || ''}`);
  return result;
}

const browser = await launchBrowser();
const results = new Array(candidates.length);
let cursor = 0;

async function worker() {
  while (cursor < candidates.length) {
    const idx = cursor++;
    results[idx] = await captureOne(browser, candidates[idx]);
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, candidates.length) }, () => worker()));
await browser.close();

// Merge with existing manifest if --only was used
const manifestPath = path.join(outDir, 'manifest.json');
let finalResults = results;
if (onlyIds && fs.existsSync(manifestPath)) {
  const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const byId = new Map(prev.map(r => [r.id, r]));
  for (const r of results) byId.set(r.id, r);
  finalResults = [...byId.values()];
}
fs.writeFileSync(manifestPath, JSON.stringify(finalResults, null, 2), 'utf8');

const ok = finalResults.filter(r => r.status === 'ok').length;
const bad = finalResults.length - ok;
console.log(`\nDone: ${ok} ok, ${bad} failed/blocked -> ${manifestPath}`);
