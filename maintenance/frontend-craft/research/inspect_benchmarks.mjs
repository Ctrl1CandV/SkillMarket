// inspect_benchmarks.mjs — deep visual + DOM/CSS/tech anatomy extraction for Stage 1 benchmarks
// Usage: node inspect_benchmarks.mjs <out_dir>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('D:/Program Project/VideoCraftLab/deps/noop.js');
const pw = require('playwright-core');

const outDir = process.argv[2] || 'D:/Program Project/FrontendCraftLab/research/2026-12-01-stage1';
fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });

const proxyServer = process.env.FC_PROXY || 'http://127.0.0.1:7897';

const TARGETS = [
  // Tier S: User rated 4 (惊艳) + User-discovered bonus
  { id: 't3-daylight', tier: 'S', track: 'showcase', title: 'Daylight Computer', url: 'https://daylightcomputer.com/' },
  { id: 't4-stripe-press', tier: 'S', track: 'editorial', title: 'Stripe Press', url: 'https://press.stripe.com/' },
  { id: 't3-basement', tier: 'S', track: 'showcase', title: 'basement.studio', url: 'https://basement.studio/' },
  { id: 't2-mercury', tier: 'S', track: 'system', title: 'Mercury', url: 'https://mercury.com/' },
  { id: 't4-pudding-wnba', tier: 'S-bonus', track: 'editorial', title: 'Pudding WNBA Politics', url: 'https://pudding.cool/2026/11/wnba-politics/' },
  // Tier A: User rated 3 (高水准底座)
  { id: 't1-raycast', tier: 'A', track: 'workbench', title: 'Raycast', url: 'https://www.raycast.com/' },
  { id: 't1-zed', tier: 'A', track: 'workbench', title: 'Zed', url: 'https://zed.dev/' },
  { id: 't1-craft', tier: 'A', track: 'workbench', title: 'Craft', url: 'https://www.craft.do/' },
  { id: 't2-stripe', tier: 'A', track: 'system', title: 'Stripe', url: 'https://stripe.com/en-us' },
  { id: 't3-apple-mba', tier: 'A', track: 'showcase', title: 'MacBook Air (CN)', url: 'https://www.apple.com.cn/macbook-air/' },
  { id: 't4-ciechanowski', tier: 'A', track: 'editorial', title: 'Mechanical Watch', url: 'https://ciechanow.ski/mechanical-watch/' },
  { id: 't4-anthropic-research', tier: 'A', track: 'editorial', title: 'Anthropic Research', url: 'https://www.anthropic.com/research' }
];

async function launchBrowser() {
  const opts = { headless: true, proxy: { server: proxyServer }, args: ['--no-sandbox', '--disable-dev-shm-usage'] };
  for (const extra of [{}, { channel: 'chrome' }, { channel: 'msedge' }]) {
    try { return await pw.chromium.launch({ ...opts, ...extra }); } catch {}
  }
  throw new Error('Could not launch browser');
}

async function inspectOne(browser, item) {
  const t0 = Date.now();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: item.url.includes('.cn') ? 'zh-CN' : 'en-US'
  });
  const page = await context.newPage();
  const rec = { ...item, status: 'ok', error: null, shots: {}, anatomy: null, ms: 0 };

  try {
    await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try { await page.waitForLoadState('networkidle', { timeout: 8000 }); } catch {}
    await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve()).catch(() => {});
    await page.waitForTimeout(1800);

    // Hero shot
    const s0 = `shots/${item.id}-01-hero.jpg`;
    await page.screenshot({ path: path.join(outDir, s0), type: 'jpeg', quality: 86 });
    rec.shots.hero = s0;

    // Extract deep DOM, CSS tokens, typography, shadows, borders, interactive primitives
    rec.anatomy = await page.evaluate(() => {
      function styleOf(el) {
        if (!el) return null;
        const s = getComputedStyle(el);
        return {
          tag: el.tagName.toLowerCase(),
          text: (el.innerText || '').trim().slice(0, 60),
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
          fontWeight: s.fontWeight,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          color: s.color,
          bg: s.backgroundColor
        };
      }

      const bodyS = getComputedStyle(document.body);
      const htmlS = getComputedStyle(document.documentElement);

      // Collect top visible typography samples
      const h1 = [...document.querySelectorAll('h1')].find(el => el.getBoundingClientRect().height > 0);
      const h2 = [...document.querySelectorAll('h2')].find(el => el.getBoundingClientRect().height > 0);
      const p = [...document.querySelectorAll('p')].find(el => el.getBoundingClientRect().height > 0 && (el.innerText || '').trim().length > 35);
      const btn = [...document.querySelectorAll('a,button')].find(el => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 60 && r.height > 28 && r.height < 70 && r.top < 850 && s.backgroundColor !== 'rgba(0, 0, 0, 0)';
      });

      // Collect unique surfaces, shadows, radii, borders, backdrop filters, 3D transforms
      const shadows = new Set();
      const radii = new Set();
      const borders = new Set();
      const backdrops = new Set();
      const gradients = new Set();
      const transitions = new Set();
      let stickyCount = 0;
      let transform3dCount = 0;
      const allEls = [...document.querySelectorAll('*')];
      for (let i = 0; i < Math.min(allEls.length, 900); i++) {
        const s = getComputedStyle(allEls[i]);
        if (s.position === 'sticky') stickyCount++;
        if (s.transformStyle === 'preserve-3d' || (s.perspective && s.perspective !== 'none') || (s.transform && s.transform.startsWith('matrix3d'))) transform3dCount++;
        if (s.boxShadow && s.boxShadow !== 'none' && shadows.size < 8) shadows.add(s.boxShadow.slice(0, 140));
        if (s.borderRadius && s.borderRadius !== '0px' && radii.size < 10) radii.add(s.borderRadius);
        if (s.borderTopWidth !== '0px' && s.borderTopStyle !== 'none' && borders.size < 8) {
          borders.add(`${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`);
        }
        if (s.backdropFilter && s.backdropFilter !== 'none' && backdrops.size < 5) backdrops.add(s.backdropFilter);
        if (s.backgroundImage && s.backgroundImage.includes('gradient') && gradients.size < 6) gradients.add(s.backgroundImage.slice(0, 160));
        if (s.transitionTimingFunction && s.transitionDuration !== '0s' && transitions.size < 6) {
          transitions.add(`${s.transitionDuration} ${s.transitionTimingFunction}`);
        }
      }

      // Check CSS custom properties on :root
      const rootVars = [];
      try {
        for (const sheet of document.styleSheets) {
          let rules;
          try { rules = sheet.cssRules; } catch { continue; }
          for (const rule of rules) {
            if (rule.selectorText === ':root' || rule.selectorText === 'html') {
              for (const prop of rule.style) {
                if (prop.startsWith('--') && rootVars.length < 30) {
                  rootVars.push(`${prop}: ${rule.style.getPropertyValue(prop).trim().slice(0, 60)}`);
                }
              }
            }
          }
        }
      } catch {}

      const canvases = document.querySelectorAll('canvas');
      let hasWebGL = false;
      canvases.forEach(c => {
        try { if (c.getContext('webgl2') || c.getContext('webgl')) hasWebGL = true; } catch {}
      });

      const svgs = [...document.querySelectorAll('svg')];
      const largeSvgs = svgs.filter(s => { const r = s.getBoundingClientRect(); return r.width >= 120 || r.height >= 120; }).length;
      const videos = document.querySelectorAll('video').length;

      return {
        pageTitle: document.title,
        scrollHeight: document.documentElement.scrollHeight,
        bodyBg: bodyS.backgroundColor,
        htmlBg: htmlS.backgroundColor,
        typography: {
          body: styleOf(document.body),
          h1: styleOf(h1),
          h2: styleOf(h2),
          p: styleOf(p),
          primaryBtn: styleOf(btn)
        },
        tech: {
          canvasCount: canvases.length,
          hasWebGL,
          svgCount: svgs.length,
          largeSvgCount: largeSvgs,
          videoCount: videos,
          stickyCount,
          transform3dCount
        },
        surfaces: {
          shadows: [...shadows],
          radii: [...radii],
          borders: [...borders],
          backdrops: [...backdrops],
          gradients: [...gradients],
          transitions: [...transitions]
        },
        rootVarsSample: rootVars.slice(0, 20)
      };
    });

    // Scroll captures to observe scroll-driven transitions & section rhythm
    const sh = rec.anatomy.scrollHeight;
    if (sh > 1500) {
      const y1 = Math.min(Math.round(sh * 0.22), 1300);
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y1);
      await page.waitForTimeout(1000);
      const s1 = `shots/${item.id}-02-fold2.jpg`;
      await page.screenshot({ path: path.join(outDir, s1), type: 'jpeg', quality: 84 });
      rec.shots.fold2 = s1;
    }
    if (sh > 2800) {
      const y2 = Math.min(Math.round(sh * 0.48), 2800);
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y2);
      await page.waitForTimeout(1000);
      const s2 = `shots/${item.id}-03-fold3.jpg`;
      await page.screenshot({ path: path.join(outDir, s2), type: 'jpeg', quality: 84 });
      rec.shots.fold3 = s2;
    }
  } catch (err) {
    rec.status = 'error';
    rec.error = String(err && err.message || err).split('\n')[0].slice(0, 200);
  } finally {
    rec.ms = Date.now() - t0;
    await context.close().catch(() => {});
  }
  console.log(`[${rec.status.toUpperCase()}] ${item.id} (${rec.ms}ms) h=${rec.anatomy?.scrollHeight} canvas=${rec.anatomy?.tech?.canvasCount} 3d=${rec.anatomy?.tech?.transform3dCount} sticky=${rec.anatomy?.tech?.stickyCount}`);
  return rec;
}

const browser = await launchBrowser();
const out = [];
let idx = 0;
async function worker() {
  while (idx < TARGETS.length) {
    const i = idx++;
    out[i] = await inspectOne(browser, TARGETS[i]);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();

const outFile = path.join(outDir, 'anatomy.json');
fs.writeFileSync(outFile, JSON.stringify(out, null, 2), 'utf8');
console.log(`\nSaved deep anatomy for ${out.length} sites -> ${outFile}`);
