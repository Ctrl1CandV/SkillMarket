// 生成盲评包：每题三份输出打乱为 X/Y/Z，答案键单独存放。
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const here = import.meta.dirname;
const outDir = process.argv[2];
mkdirSync(outDir, { recursive: true });
let seed = 20261203;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const key = {};
const prompts = readdirSync(join(here, 'prompts')).filter(f => f.endsWith('.txt')).sort();
for (const tag of ['qwen', 'gpt']) for (const pf of prompts) {
  const name = pf.replace('.txt', '');
  const arms = ['A', 'B', 'C'];
  for (let i = arms.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arms[i], arms[j]] = [arms[j], arms[i]]; }
  const labels = ['X', 'Y', 'Z'];
  let doc = `# ${tag}-${name}\n\n## 任务原文\n\n${readFileSync(join(here, 'prompts', pf), 'utf8').trim()}\n`;
  arms.forEach((arm, i) => {
    doc += `\n\n## 输出 ${labels[i]}\n\n${readFileSync(join(here, 'raw', `${tag}-${name}-${arm}.md`), 'utf8').trim()}\n`;
    key[`${tag}-${name}-${labels[i]}`] = arm;
  });
  writeFileSync(join(outDir, `${tag}-${name}.md`), doc);
}
writeFileSync(join(here, 'blind-key.json'), JSON.stringify(key, null, 1));
console.log('items', Object.keys(key).length / 3);
