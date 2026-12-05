#!/usr/bin/env node
// direction.mjs — read the film's brief, then draw one look direction at random.
//
//   node direction.mjs <brief.md> [--own look-a.html] [--exclude 03,11]
//
// Two style frames of the film's one picture are compared before the film is built: look-a.html is the
// maker's own best version, made before any card is seen; look-b.html follows the card drawn here.
// So the script refuses to draw until brief.md is complete and look-a.html exists. Cards marked unfit
// for the stated use are removed, then one card is drawn with the system's random source, with a colour start.
// The draw is appended to brief.md, and cards drawn before are not drawn again.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readBrief, TEMPLATE } from './brief.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const excludeArg = opt('exclude', '');
const ownArg = opt('own', '');
const briefFile = args[0];
const deckFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'references', 'look-deck.md');
const text = fs.readFileSync(deckFile, 'utf8');
const section = (title) => (text.split(new RegExp(`^## ${title}\\s*$`, 'm'))[1] || '').split(/^## /m)[0];
const bullets = (title) => section(title).split(/\r?\n/).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());

// Uses are the bullets under "## 用途", written as "key：说明".
const uses = new Map(bullets('用途').map((l) => l.split('：')).filter((p) => p.length > 1).map(([k, ...rest]) => [k.trim(), rest.join('：').trim()]));

if (!briefFile || !fs.existsSync(briefFile)) {
  console.error(`先把主意写进文件，再抽牌：node direction.mjs brief.md\n\n把下面这几行写进 brief.md 并填好：\n\n${TEMPLATE}`);
  process.exit(2);
}
const brief = readBrief(briefFile, [...uses.keys()]);
if (brief.problems.length) {
  console.error(`${briefFile} 还不能用来抽牌：\n${brief.problems.map((p) => '  - ' + p).join('\n')}\n\n格式：\n\n${TEMPLATE}`);
  process.exit(2);
}
const use = brief.use;

// The own version comes before the card, so the card cannot leak into it.
const ownFile = ownArg || path.join(path.dirname(briefFile), 'look-a.html');
if (!fs.existsSync(ownFile) || fs.statSync(ownFile).size < 400) {
  console.error(`先做自己的那一版定妆帧，再抽牌。还没有找到 ${ownFile}。

look-a.html：不看任何牌，按你对这支片子最好的判断，把“那一个画面”做成一版定妆帧。
- 一页只含这一个画面的场景页，照场景页的约定写（register 加 seek），用成片要用的同一套零件，做到成片的完成度。
- 画法、颜色、质感和运动完全由你定，定的依据是这支片子的内容、观众和观看场合。

做完再运行本脚本。文件不叫 look-a.html 时用 --own 指给它。`);
  process.exit(2);
}

// A card is a "### NN · name" heading, the paragraph under it, and an optional "不抽给：" line.
const cards = [];
for (const m of text.matchAll(/^### (\d{2}) · (.+)\r?\n\r?\n([^\r\n]+)(?:\r?\n\r?\n不抽给：([^\r\n]+))?/gm)) {
  cards.push({ id: m[1], name: m[2].trim(), body: m[3].trim(), unfit: (m[4] || '').split(/[、,，\s]+/).filter(Boolean) });
}
if (!cards.length) { console.error(`no cards found in ${deckFile}`); process.exit(1); }

const excluded = new Set([...String(excludeArg).split(','), ...brief.drawn].map((s) => s.trim().padStart(2, '0')).filter((s) => s !== '00'));
const fit = cards.filter((c) => !c.unfit.includes(use));
const pool = fit.filter((c) => !excluded.has(c.id));
if (!pool.length) { console.error(`适合用途 ${use} 且还没抽过的牌已经用完。`); process.exit(1); }
const take = (list) => list.splice(randomInt(list.length), 1)[0];
const b = take(pool);
const hues = bullets('主色起点');
const hue = hues.length ? take(hues) : '';

fs.appendFileSync(briefFile, `\n抽牌：B=${b.id} ${b.name}${hue ? `（${hue.split('：')[0]}）` : ''}\n`);

console.log(`一件事：${brief.one}
那一个画面：${brief.picture}
用途 ${use}：适合的牌 ${fit.length} 张，全副 ${cards.length} 张。

B · ${b.id} ${b.name}${hue ? `　主色起点：${hue}` : ''}
${b.body}

look-b.html：同一个画面，照这张牌另做一版定妆帧。
- 另起一个文件，不在 look-a.html 上改；完成度和 look-a.html 一样高。
- 这一版要让这张牌得到一次认真的尝试：牌上的每一句都在这一帧里看得到，牌上写明不用的不用。牌管画法、颜色、质感和运动，主意管画面里有什么。
- 主色起点是底色和面积最大的色面所在的色相带。实物保持本来的颜色，但不让它们铺满画面。
- 当前环境做不了这张牌（比如需要三维管线而没有）时，重跑本脚本换一张。

做完运行：node <kit>/lookpick.mjs ${path.basename(ownFile)} look-b.html --at <这个画面所在的秒数> --brief ${briefFile}
抽牌结果已记进 ${briefFile}。`);
