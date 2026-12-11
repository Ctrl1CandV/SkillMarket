#!/usr/bin/env node
// Automated behavioral + pagecheck + screenshot verification for 2026-12-11-reuse-ab.
// Usage: FC_NODE_MODULES="D:/Program Project/VideoCraftLab/deps" node verify_reuse_ab.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, open } from '../../../../frontend-craft/scripts/env.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const pagecheckScript = path.join(repo, 'frontend-craft/scripts/pagecheck.mjs');
const evalRoot = 'D:/Program Project/VideoCraftLab/evals/2026-12-11-reuse-ab';
const runsDir = path.join(evalRoot, 'runs');
const outRoot = path.join(evalRoot, 'verify');
fs.mkdirSync(outRoot, { recursive: true });

function runPagecheck(entryFile, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const text = execFileSync(
    process.execPath,
    [pagecheckScript, entryFile, '--out', outDir, '--sizes', '1440x900,390x844'],
    { encoding: 'utf8', env: { ...process.env, FC_NODE_MODULES: 'D:/Program Project/VideoCraftLab/deps' } }
  );
  const stem = path.basename(entryFile, '.html');
  const json = JSON.parse(fs.readFileSync(path.join(outDir, `${stem}-check.json`), 'utf8'));
  const findingsLine = text.split('\n').find((l) => /finding\(s\)|Nothing measurable found/.test(l)) || '';
  return {
    summary: findingsLine.trim(),
    disk_blocked: (json.opened_from_disk?.blocked || []).length,
    px_rules: json.page_level?.px_font_rules || 0,
    color_scheme: json.page_level?.color_scheme || 'normal',
    english_eyebrows: json.page_level?.english_eyebrows_count || 0,
    views: json.views.map((v) => ({
      viewport: v.viewport,
      errors: v.script_errors.length,
      scroll_x: v.scroll_x,
      low_contrast: v.low_contrast_count,
      small_text: v.small_text_count,
      small_taps: v.small_taps_count,
      clipped: v.clipped.length,
      spacing_spill: v.spacing_spill_count,
      overlapping: v.overlapping.length,
      broken_values: v.broken_values_count,
    })),
  };
}

function scanFiles(dir, exts = ['.html', '.css', '.js']) {
  let content = '';
  const files = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isFile() && exts.includes(path.extname(name).toLowerCase())) {
      files.push({ name, bytes: st.size, lines: fs.readFileSync(p, 'utf8').split('\n').length });
      content += '\n' + fs.readFileSync(p, 'utf8');
    }
  }
  return { files, content };
}

async function verifyT1(label, entryFile) {
  const dir = path.dirname(entryFile);
  const outDir = path.join(outRoot, label);
  const pc = runPagecheck(entryFile, path.join(outDir, 'pagecheck'));
  const { files, content } = scanFiles(dir);

  const staticSignals = {
    files,
    uses_popover_manual: /popover\s*=\s*["']manual["']/i.test(content),
    uses_popover_auto: /popover\s*=\s*["']auto["']/i.test(content),
    uses_anchor_pos: /position-area|position-try-fallbacks|anchor-name|position-anchor/i.test(content),
    misuses_role_menu_on_popover: /popover[^>]*role\s*=\s*["']menu["']|role\s*=\s*["']menu["'][^>]*popover/i.test(content),
    uses_lucide_set: /lucide/i.test(content),
    uses_svg_symbol: /<symbol\b/i.test(content) && /<use\b/i.test(content),
    symbol_count: (content.match(/<symbol\b/gi) || []).length,
    external_cdn_refs: (content.match(/https?:\/\/(?:cdn|unpkg|jsdelivr|cdnjs|fonts\.googleapis)/gi) || []).length,
    has_gradient_btn_bloat: /linear-gradient\(|conic-gradient\(|backdrop-filter/i.test(content),
  };

  const browser = await launch({ plain: true });
  const { page, context, errors } = await open(browser, entryFile, { width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'desktop.png') });

  const checks = { disk_console_errors: errors.length };

  // 1. Trigger a visible primary action button inside #pane .do
  const actBtn = page.locator('#pane .do button[data-act]:not([data-act="cancel"])').first();
  if (await actBtn.count()) {
    await actBtn.click();
    await page.waitForTimeout(300);
    checks.toast_visible_after_action = await page.evaluate(() => {
      const t = document.querySelector('#toast, #notice, .toast, .notice');
      if (!t) return false;
      const r = t.getBoundingClientRect();
      const s = getComputedStyle(t);
      return r.width > 20 && r.height > 20 && s.visibility !== 'hidden' && s.display !== 'none';
    });
    checks.toast_has_close_btn = await page.evaluate(() => {
      const t = document.querySelector('#toast, #notice, .toast, .notice');
      if (!t) return false;
      return [...t.querySelectorAll('button')].some((b) => /关|close|×|✕/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '')));
    });
  }

  // 2. Open secondary actions popover menu
  const menuTrigger = page.locator('#pane [popovertarget], #pane #ticket-more, #pane #more-actions').first();
  checks.has_secondary_menu_trigger = (await menuTrigger.count()) > 0;
  if (checks.has_secondary_menu_trigger) {
    await menuTrigger.click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, 'desktop-popover-toast.png') });
    checks.popover_in_viewport = await page.evaluate(() => {
      const pops = [...document.querySelectorAll('#ticket-actions, #ticket-menu')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 10 && r.height > 10 && getComputedStyle(el).display !== 'none';
      });
      if (!pops.length) return { open: false };
      const r = pops[0].getBoundingClientRect();
      return {
        open: true,
        inside: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight,
        rect: { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) },
      };
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    checks.popover_closed_by_esc = await page.evaluate(() => {
      const pops = [...document.querySelectorAll('#ticket-actions, #ticket-menu')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 10 && r.height > 10 && getComputedStyle(el).display !== 'none';
      });
      return pops.length === 0;
    });

    // 3. Test cancel flow: open menu -> cancel -> dialog opens (toast hidden) -> confirm -> dialog closes & toast appears
    await menuTrigger.click();
    await page.waitForTimeout(200);
    const cancelBtn = page.locator('#ticket-actions button[data-act="cancel"], #ticket-menu button[data-menu-act="cancel"]').first();
    if ((await cancelBtn.count()) && (await cancelBtn.isVisible())) {
      await cancelBtn.click();
      await page.waitForTimeout(250);
      checks.dialog_and_toast_order = await page.evaluate(() => {
        const dlg = document.querySelector('dialog');
        const t = document.querySelector('#toast, #notice');
        const r = t ? t.getBoundingClientRect() : { width: 0, height: 0 };
        return { dialogOpen: Boolean(dlg?.open), toastHiddenDuringDialog: r.width === 0 || r.height === 0 };
      });
      const confirmBtn = page.locator('dialog button[value="cancel"]').first();
      if (await confirmBtn.count()) {
        await confirmBtn.click();
        await page.waitForTimeout(300);
        checks.after_cancel_confirm = await page.evaluate(() => {
          const dlg = document.querySelector('dialog');
          const t = document.querySelector('#toast, #notice');
          const r = t ? t.getBoundingClientRect() : { width: 0, height: 0 };
          return { dialogClosed: !dlg?.open, toastVisible: r.width > 20 && r.height > 20 };
        });
      }
    }
  }

  await context.close();

  // Mobile screenshot
  const mob = await open(browser, entryFile, { width: 390, height: 844 });
  await mob.page.waitForTimeout(400);
  await mob.page.screenshot({ path: path.join(outDir, 'mobile.png') });
  checks.mobile_scroll_x = await mob.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  await mob.context.close();
  await browser.close();

  return { label, pagecheck: pc, staticSignals, checks };
}

async function verifyT2(label, entryFile) {
  const dir = path.dirname(entryFile);
  const outDir = path.join(outRoot, label);
  const pc = runPagecheck(entryFile, path.join(outDir, 'pagecheck'));
  const { files, content } = scanFiles(dir, ['.html', '.css', '.js']);

  const staticSignals = {
    files,
    uses_vendor_echarts: /vendor\/echarts\.min\.js/i.test(content),
    uses_popover: /popover/i.test(content),
    uses_anchor_pos: /position-area|position-try-fallbacks|anchor-name|position-anchor/i.test(content),
    uses_lucide_set: /lucide/i.test(content),
    uses_svg_symbol: /<symbol\b/i.test(content) && /<use\b/i.test(content),
    symbol_count: (content.match(/<symbol\b/gi) || []).length,
    external_cdn_refs: (content.match(/https?:\/\/(?:cdn|unpkg|jsdelivr|cdnjs|fonts\.googleapis)/gi) || []).length,
    has_confine_true: /confine\s*:\s*true/i.test(content),
    has_resize_observer: /ResizeObserver|addEventListener\(['"]resize['"]/i.test(content),
  };

  const browser = await launch({ plain: true });
  const { page, context, errors } = await open(browser, entryFile, { width: 1440, height: 900 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, 'desktop-acc.png') });

  const checks = { disk_console_errors: errors.length };
  checks.echarts_audit = await page.evaluate(() => {
    if (typeof window.echarts === 'undefined') return { mounted: false };
    const candidates = [document.getElementById('chart'), ...document.querySelectorAll('#chart > div, [_echarts_instance_]')].filter(Boolean);
    let inst = null;
    for (const el of candidates) {
      inst = window.echarts.getInstanceByDom(el);
      if (inst) break;
    }
    if (!inst) return { mounted: false };
    const opt = inst.getOption();
    const raw = JSON.stringify(opt);
    const defaultRainbow = ['#5470c6', '#91cc75', '#fac858', '#ee6666'].filter((c) => raw.toLowerCase().includes(c));
    const pagePalette = ['#7b8695', '#3272bf', '#1e8a72', '#d4480f'].filter((c) => raw.toLowerCase().includes(c));
    const legendShown = Array.isArray(opt.legend) && opt.legend.some((l) => l && l.show !== false);
    const tooltipConfine = Array.isArray(opt.tooltip) && opt.tooltip.some((t) => t && t.confine === true);
    const hasEndLabel = /endLabel|markPoint|graphic|lineEnds/i.test(raw) || (opt.series || []).some((s) => s.type === 'custom');
    return {
      mounted: true,
      series_count: (opt.series || []).length,
      default_rainbow_found: defaultRainbow,
      page_palette_matched: pagePalette,
      legend_box_shown: legendShown,
      tooltip_confine: tooltipConfine,
      has_end_label_or_graphic: hasEndLabel,
    };
  });

  // Switch to loss metric
  const lossBtn = page.locator('button[data-m="loss"], button:has-text("损失")').first();
  if (await lossBtn.count()) {
    await lossBtn.click();
    await page.waitForTimeout(400);
    checks.loss_switch_errors = errors.length;
  }

  // Open methodology info popover if present
  const infoTrigger = page.locator('[popovertarget]').first();
  checks.has_info_popover_trigger = (await infoTrigger.count()) > 0;
  if (checks.has_info_popover_trigger) {
    await infoTrigger.click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, 'desktop-loss-popover.png') });
    checks.info_popover_in_viewport = await page.evaluate(() => {
      const pop = document.querySelector('[popover]:popover-open');
      if (!pop) return { open: false };
      const r = pop.getBoundingClientRect();
      return { open: r.width > 10, inside: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight };
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    checks.info_popover_closed_by_esc = await page.evaluate(() => !document.querySelector('[popover]:popover-open'));
  } else {
    await page.screenshot({ path: path.join(outDir, 'desktop-loss.png') });
  }

  // Hover center of chart
  const chartBox = await page.locator('#chart').boundingBox();
  if (chartBox) {
    await page.mouse.move(chartBox.x + chartBox.width * 0.65, chartBox.y + chartBox.height * 0.45);
    await page.waitForTimeout(250);
    checks.chart_hover_errors = errors.length;
  }

  await context.close();

  // Mobile check
  const mob = await open(browser, entryFile, { width: 390, height: 844 });
  await mob.page.waitForTimeout(500);
  await mob.page.screenshot({ path: path.join(outDir, 'mobile.png') });
  checks.mobile_scroll_x = await mob.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  await mob.context.close();
  await browser.close();

  return { label, pagecheck: pc, staticSignals, checks };
}

const results = [];
const t1Targets = [
  ['t1-orig', path.join(repo, 'maintenance/frontend-craft/practice/2026-11-system/b/index.html')],
  ['t1-old', path.join(runsDir, 't1-old/task/b/index.html')],
  ['t1-new', path.join(runsDir, 't1-new/task/b/index.html')],
];
for (const [label, file] of t1Targets) {
  if (fs.existsSync(file)) results.push(await verifyT1(label, file));
}

const t2Targets = [
  ['t2-orig', path.join(repo, 'maintenance/frontend-craft/practice/2026-11/dashboard/index.html')],
  ['t2-old', path.join(runsDir, 't2-old/task/index.html')],
  ['t2-new', path.join(runsDir, 't2-new/task/index.html')],
];
for (const [label, file] of t2Targets) {
  if (fs.existsSync(file)) results.push(await verifyT2(label, file));
}

const outPath = path.join(outRoot, 'verify-report.json');
fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
console.log('Wrote:', outPath);
for (const r of results) {
  console.log(`\n=== ${r.label} ===`);
  console.log('pagecheck:', r.pagecheck.summary, '| disk_blocked:', r.pagecheck.disk_blocked, '| px_rules:', r.pagecheck.px_rules, '| color_scheme:', r.pagecheck.color_scheme);
  console.log('static:', JSON.stringify({ ...r.staticSignals, files: r.staticSignals.files.map((f) => `${f.name}:${f.lines}L`) }));
  console.log('checks:', JSON.stringify(r.checks));
}
