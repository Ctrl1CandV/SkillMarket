#!/usr/bin/env node
// object.mjs — look at the page's core object on its own, before it goes into any layout.
//
//   node object.mjs <object.html> [--concept concept.md] [--out <dir>] [--size 1440x900] [--states "?color=red,?size=l"]
//
// object.html shows only the core object, large. The script saves object.png (the whole screen) and
// object-2x.png (the same screen at double resolution, for looking at joints, edges and small parts).
// With --states it also opens each query string and saves state-1.png, state-2.png …, so the variants
// the page will switch between can be checked side by side. It prints what to look for; it does not judge.
import fs from 'node:fs';
import path from 'node:path';
import { launch, open } from './env.mjs';
import { tryConcept } from './concept.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const conceptFile = opt('concept', '');
const [width, height] = opt('size', '1440x900').split('x').map(Number);
const outArg = opt('out', '');
const states = opt('states', '').split(',').map((s) => s.trim()).filter(Boolean);
const file = args[0];
if (!file) { console.error('usage: node object.mjs <object.html> [--concept concept.md] [--out <dir>] [--size 1440x900] [--states "?a=1,?a=2"]'); process.exit(2); }
const outDir = path.resolve(outArg || path.join(path.dirname(file), '_object'));
fs.mkdirSync(outDir, { recursive: true });

const browser = await launch();
const saved = [], problems = [];
const shoot = async (name, query, emulate) => {
  const { page, context, errors } = await open(browser, file, { width, height, query, emulate });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, name) });
  if (errors.length) problems.push(`${name}：脚本报错 ${errors.length} 条：${errors[0]}`);
  saved.push(name);
  await context.close();
};
await shoot('object.png', '');
await shoot('object-2x.png', '', { deviceScaleFactor: 2 });
for (const [i, q] of states.entries()) await shoot(`state-${i + 1}.png`, q.startsWith('?') || q.startsWith('#') ? q : '?' + q);
await browser.close();

const c = tryConcept(conceptFile);
console.log(`截图在 ${outDir}：${saved.join('、')}${problems.length ? '\n' + problems.join('\n') : ''}
${c ? `\n核心对象：${c.object}\n` : ''}
先打开 object.png，再打开 object-2x.png 放大看，回答：

1. 懂这个东西的人会先看哪几处？列出至少六处（部件、比例、连接的地方、材料、受力或运转的方式、上面的字和标记），逐处在图上找。缺的、位置或比例不对的记下来。
2. 把它和真实的那一个放在心里并排：最不像的是哪里？真实的东西上有、这里被省掉的是什么？
3. 放大看：线有没有粗细之分，面有没有明暗两三层，不同材料（金属、橡胶、布、玻璃、纸）看得出差别吗，还是一色平涂？它落在什么上面，有没有接触的影子？
4. 页面里它要变的地方（换颜色、换部件、换尺寸、换状态）是不是单独做的？${states.length ? '逐张打开 state-*.png：' : '用 --states 把几种状态各存一张：'}换了之后比例还对吗，接得上吗？
5. 把它缩到页面里实际会用的最小尺寸，还认得出吗？

把最弱的两三处改掉，再跑一遍本脚本，新旧截图放在一起看。改到懂它的人挑不出明显的错，再往下做首屏。`);
