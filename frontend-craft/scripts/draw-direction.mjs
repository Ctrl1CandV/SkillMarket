#!/usr/bin/env node
// draw-direction.mjs — read the page's concept file, then draw one formal direction at random.
//
//   node draw-direction.mjs <concept.md> [--own comp-a.html] [--exclude 03,11]
//
// Two first screens are compared before the page is built: comp-a.html is the builder's own best
// version, made before any card is seen; comp-b.html follows the card drawn here. So the script
// refuses to draw until concept.md is complete and comp-a.html exists. Cards marked unfit for the
// stated use are removed, then one card is drawn with the system's random source, with a colour start.
// The draw is appended to concept.md, and cards drawn before are not drawn again.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readConcept, TEMPLATE } from './concept.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const excludeArg = opt('exclude', '');
const ownArg = opt('own', '');
const conceptFile = args[0];
const deckFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'references', 'form-directions.md');
const text = fs.readFileSync(deckFile, 'utf8');
const section = (title) => (text.split(new RegExp(`^## ${title}\\s*$`, 'm'))[1] || '').split(/^## /m)[0];
const bullets = (title) => section(title).split(/\r?\n/).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());

// Uses are the bullets under "## 用途", written as "key：说明".
const uses = new Map(bullets('用途').map((l) => l.split('：')).filter((p) => p.length > 1).map(([k, ...rest]) => [k.trim(), rest.join('：').trim()]));

if (!conceptFile || !fs.existsSync(conceptFile)) {
  console.error(`先把主意写进文件，再抽牌：node draw-direction.mjs concept.md\n\n把下面这几行写进 concept.md 并填好：\n\n${TEMPLATE}`);
  process.exit(2);
}
const concept = readConcept(conceptFile, [...uses.keys()]);
if (concept.problems.length) {
  console.error(`${conceptFile} 还不能用来抽牌：\n${concept.problems.map((p) => '  - ' + p).join('\n')}\n\n格式：\n\n${TEMPLATE}`);
  process.exit(2);
}
const use = concept.use;

// The own version comes before the card, so the card cannot leak into it.
const ownFile = ownArg || path.join(path.dirname(conceptFile), 'comp-a.html');
if (!fs.existsSync(ownFile) || fs.statSync(ownFile).size < 400) {
  console.error(`先做自己的那一版，再抽牌。还没有找到 ${ownFile}。

comp-a.html：不看任何牌，按你对这个主意最好的判断做一版首屏。
- 只做 1440×900 的第一屏。用真实内容，做到成品的完成度，不是线框。
- 把主意和记忆点做出来；核心对象用第 2 步单独做好的那一个。
- 外观完全由你定，定的依据是这一页的内容和看它的人。

做完再运行本脚本。文件不叫 comp-a.html 时用 --own 指给它。`);
  process.exit(2);
}

// A card is a "### NN · name" heading, the paragraph under it, and an optional "不抽给：" line.
const cards = [];
for (const m of text.matchAll(/^### (\d{2}) · (.+)\r?\n\r?\n([^\r\n]+)(?:\r?\n\r?\n不抽给：([^\r\n]+))?/gm)) {
  cards.push({ id: m[1], name: m[2].trim(), body: m[3].trim(), unfit: (m[4] || '').split(/[、,，\s]+/).filter(Boolean) });
}
if (!cards.length) { console.error(`no cards found in ${deckFile}`); process.exit(1); }

const excluded = new Set([...String(excludeArg).split(','), ...concept.drawn].map((s) => s.trim().padStart(2, '0')).filter((s) => s !== '00'));
const fit = cards.filter((c) => !c.unfit.includes(use));
const pool = fit.filter((c) => !excluded.has(c.id));
if (!pool.length) { console.error(`适合用途 ${use} 且还没抽过的牌已经用完。`); process.exit(1); }
const take = (list) => list.splice(randomInt(list.length), 1)[0];
const b = take(pool);
const hues = bullets('主色起点');
const hue = hues.length ? take(hues) : '';

fs.appendFileSync(conceptFile, `\n抽牌：B=${b.id} ${b.name}${hue ? `（${hue.split('：')[0]}）` : ''}\n`);

console.log(`主意：${concept.idea}
记忆点：${concept.memory}
用途 ${use}：适合的牌 ${fit.length} 张，全副 ${cards.length} 张。

B · ${b.id} ${b.name}${hue ? `　主色起点：${hue}` : ''}
${b.body}

comp-b.html：同一个主意、同一个核心对象，照这张牌另做一版首屏。
- 只做 1440×900 的第一屏，完成度和 comp-a.html 一样高。不要在 comp-a.html 上改，另起一个文件。
- 这一版要让这张牌得到一次认真的尝试：牌上的每一句都在画面上找得到，牌上写明不用的不用。
- 主色起点是面积最大的有色面（或牌上说的那一种强调色）所在的色相带。明度、彩度和配它的颜色按题材定。
- 牌减掉的是装饰，不是分量和呼吸：主体和最要紧的那一项要撑得起这一屏，留白不能因为照牌而没有。

做完运行：node <skill>/scripts/compare.mjs ${path.basename(ownFile)} comp-b.html --concept ${conceptFile}
抽牌结果已记进 ${conceptFile}。`);
