// Regression test for frontend-craft/scripts/pagecheck.mjs: known-bad page must be caught, known traps must stay quiet.
// Usage: node test_pagecheck.mjs   (needs FC_NODE_MODULES / FC_CHROME like the script itself)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..'), script = path.join(root, 'frontend-craft/scripts/pagecheck.mjs');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pagecheck-test-'));
const run = (file, extra = []) => { const text = execFileSync(process.execPath, [script, file, '--out', out, '--sizes', '1280x800,390x844', ...extra], { encoding: 'utf8' });
  return { text, views: JSON.parse(fs.readFileSync(path.join(out, path.basename(file, '.html') + '-check.json'), 'utf8')).views }; };
let n = 0; const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

const bad = run(path.join(here, 'pagecheck/bad.html')), [d, m] = bad.views;
ok(d.script_errors.some(e => e.includes('故意的脚本错误')), 'script error reported');
ok(d.scroll_x && d.sticking_out.some(c => c.width >= 1900), 'sideways scroll and its cause');
ok(d.overlapping.some(o => (o.a + o.b).includes('早上') && (o.a + o.b).includes('中午')), 'overlapping text');
ok(d.small_text.some(s => s.svg && s.size < 6), 'tiny text inside a scaled SVG');
ok(d.line_start_punctuation.some(s => s.text.includes('⏎ 。')), 'full stop at the start of a line');
ok(d.one_char_per_line.some(s => s.text.startsWith('被挤成')), 'one character per line');
ok(d.low_contrast.some(s => s.text.includes('灰字')), 'low contrast');
ok(d.clipped.some(s => s.text.includes('裁掉')), 'clipped text');
ok(m.small_taps.some(t => t.w === 24 && t.h === 24), 'small touch target on the phone size');
ok(d.small_taps_count === 0, 'touch targets are only checked on phone widths');
ok(d.broken_values.some(b => b.where === 'text' && b.value.includes('NaN 件')), 'NaN in visible text');
ok(d.broken_values.some(b => b.where === 'style' && b.value.includes('NaN%')) && d.broken_values.some(b => b.where === 'title'), 'NaN / undefined in a style and a tooltip');
ok(d.low_contrast.some(s => s.text.includes('oklab')), 'low contrast in an oklab color (read through the browser, not the digits)');
ok(d.spacing_spill.some(s => s.text.includes('写死高度')), 'fixed-height text spills when text spacing is widened');
ok(bad.text.includes('font sizes set in px'), 'px font sizes reported');
ok(bad.text.includes('no color-scheme declared'), 'missing color-scheme reported');
ok(/decorative English labels in a Chinese page: 3/.test(bad.text) && bad.text.includes('CAMPUS LIFE') && bad.text.includes('INSTRUMENT / 01') && bad.text.includes('WORKSPACE'), 'decorative English labels reported');
ok(/-forced\.png/.test(bad.text), 'forced-colors screenshot offered');
ok(/finding\(s\)/.test(bad.text) && /Open them/.test(bad.text), 'summary tells the reader to open the screenshots');

// a page split into html + css, switching themes by script: its linked sheet must be read, and its dark look shown
const linked = run(path.join(here, 'pagecheck/linked.html'));
ok(/font sizes set in px/.test(linked.text) && /\.price/.test(linked.text), 'px font sizes in a linked stylesheet reported');
ok(/-dark\.png/.test(linked.text), 'dark screenshot offered when only the meta says the page supports dark');

// traps met on real pages: a label drawn above a dark bar, white text on a translucent dark fill, text inside a closed <details>
const traps = run(path.join(here, 'pagecheck/traps.html'));
for (const v of traps.views) {
  ok(v.low_contrast.length === 0, `${v.viewport}: traps page low_contrast should be empty, got ${JSON.stringify(v.low_contrast)}`);
  ok(v.overlapping.length === 0, `${v.viewport}: closed <details> is not overlapping text, got ${JSON.stringify(v.overlapping)}`);
}
ok(traps.views[0].first_screen_hues.length === 1, `one colored hue in the first screen, got ${JSON.stringify(traps.views[0].first_screen_hues)}`);
ok(/colored hues in first screen 1/.test(traps.text), 'hue count printed');

const good = run(path.join(here, 'pagecheck/good.html'));
for (const v of good.views) for (const key of ['overlapping', 'small_text', 'line_start_punctuation', 'one_char_per_line', 'low_contrast', 'clipped', 'small_taps', 'script_errors', 'broken_values', 'spacing_spill'])
  ok(v[key].length === 0, `${v.viewport}: ${key} should be empty, got ${JSON.stringify(v[key])}`);
ok(good.views.every(v => !v.scroll_x), 'no sideways scroll'); ok(/Nothing measurable found/.test(good.text), 'clean summary');
for (const f of fs.readdirSync(out)) if (f.endsWith('-first.png')) ok(fs.statSync(path.join(out, f)).size > 2000, 'screenshot written');

// dark-surface neon glow detector: catches colored outer glow, stays quiet on inset highlight & neutral dark shadow
const neonFile = path.join(out, 'neon-dark.html');
fs.writeFileSync(neonFile, '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><style>:root{color-scheme:dark}body{margin:24px;background:#0c0e16;color:#efece4;font:1rem/1.6 system-ui}.glow{padding:12px 20px;background:#161926;box-shadow:0 0 22px rgba(0,220,255,0.45);display:inline-block}.ok-dark{padding:12px 20px;background:#1d1d1a;box-shadow:inset 0 1px 1px rgba(255,255,255,0.14),0 18px 36px rgba(0,0,0,0.45);display:inline-block}</style></head><body><h1>暗色测试</h1><div class="glow">霓虹发光卡</div><div class="ok-dark">哑光暗色卡</div></body></html>');
const neon = run(neonFile);
ok(/colored neon glow on dark surface: 1/.test(neon.text) && neon.text.includes('div.glow') && !neon.text.includes('div.ok-dark'), 'dark neon glow reported without flagging matte dark shadow or inset highlight');

// every starter that ships with the skill must be free of the hard errors
const starters = path.join(root, 'frontend-craft/assets/starters');
if (fs.existsSync(starters)) for (const dir of fs.readdirSync(starters)) { const p = path.join(starters, dir, 'index.html'); if (!fs.existsSync(p)) continue;
  for (const v of run(p).views) { ok(v.script_errors.length === 0, `${dir} ${v.viewport}: script errors ${v.script_errors}`); ok(!v.scroll_x, `${dir} ${v.viewport}: scrolls sideways`);
    ok(v.overlapping.length === 0, `${dir} ${v.viewport}: overlapping ${JSON.stringify(v.overlapping)}`); ok(v.one_char_per_line.length === 0, `${dir} ${v.viewport}: squeezed`); ok(v.low_contrast_count === 0, `${dir} ${v.viewport}: low contrast ${JSON.stringify(v.low_contrast)}`);
    ok(v.broken_values_count === 0, `${dir} ${v.viewport}: broken values ${JSON.stringify(v.broken_values)}`); } }
fs.rmSync(out, { recursive: true, force: true });
console.log(`pagecheck: ${n} checks passed`);
