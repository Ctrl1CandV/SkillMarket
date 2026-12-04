#!/usr/bin/env node
// draw-direction.mjs — draw formal directions at random from references/form-directions.md.
//
//   node draw-direction.mjs [--exclude 03,11]
//
// The draw uses the system's random source, so two runs on the same brief start from different cards.
// It prints one card in full, with what the page must leave out. The card is not chosen by taste:
// build the page it names. One redraw (--exclude <id>) is allowed when the card clashes with the audience.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const deckFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'references', 'form-directions.md');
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
面积最大的有色面或牌上说的那一种强调色从这一带取；题材里最容易想到的那个颜色最多用在一处。
` : ''}
这一页照这张牌做，牌上的每一句都要在页面上找得到。
除非上面写明要用，这一页不用：圆角浅色卡片、胶囊标签、柔和阴影、装饰插画。
减掉的是装饰，不是分量。做完后在 1440 宽下看一眼：主体只占版面一小块、字普遍偏小时，把主体和最要紧的那一项放大到撑得起这一屏，不要加装饰来填。
把编号记进源码注释。牌和受众或停留时长明显冲突时，可以用 --exclude ${c.id} 重抽一次并记下原因，重抽到的那张不再换。`);
