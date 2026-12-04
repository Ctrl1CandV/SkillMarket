#!/usr/bin/env node
// direction.mjs — draw picture directions at random from references/look-deck.md.
//
//   node direction.mjs [--exclude 03,11]
//
// The draw uses the system's random source, so two runs on the same brief start from different cards.
// It prints one card in full, with what the film must leave out. The card is not chosen by taste:
// make the film it names. One redraw (--exclude <id>) is allowed when the card clashes with the audience.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const deckFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'references', 'look-deck.md');
const text = fs.readFileSync(deckFile, 'utf8');

// A card is a "### NN · name" heading and the paragraph under it.
const cards = [];
for (const m of text.matchAll(/^### (\d{2}) · (.+)\r?\n\r?\n([^\r\n]+)/gm)) cards.push({ id: m[1], name: m[2].trim(), body: m[3].trim() });
if (!cards.length) { console.error(`no cards found in ${deckFile}`); process.exit(1); }

const excluded = new Set(String(opt('exclude', '')).split(',').map((s) => s.trim().padStart(2, '0')).filter((s) => s !== '00'));
const pool = cards.filter((c) => !excluded.has(c.id));
if (!pool.length) { console.error('every card is excluded'); process.exit(1); }
const c = pool[randomInt(pool.length)];

// The colour start is drawn from the bullet list under "## 主色起点".
const hues = (text.split(/^## 主色起点\s*$/m)[1] || '').split(/^## /m)[0].split(/\r?\n/).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
const hue = hues.length ? hues[randomInt(hues.length)] : '';

console.log(`抽到 ${c.id} · ${c.name}（全副 ${cards.length} 张）

${c.body}
${hue ? `
主色起点：${hue}
底色和面积最大的色面从这一带取；实物保持本来的颜色，但不让它们铺满画面。
` : ''}
这支片子照这张牌做，牌上的每一句都要在定妆帧里看得到。
除非上面写明要用，这支片子不用：圆角浅色卡片、胶囊标签、柔和渐变底、圆润的扁平小插画。
把编号写进 brief.md。环境做不了这张牌，或它和观众、观看场合明显冲突时，可以用 --exclude ${c.id} 重抽一次并记下原因，重抽到的那张不再换。`);
