import { readFileSync } from 'node:fs';
const key = JSON.parse(readFileSync(new URL('./blind-key.json', import.meta.url)));
// 盲评子代理给出的分数（X, Y, Z）
const s = {
 'qwen-01-polish-facts':[3,4,2.5],'qwen-02-essay-scratch':[3,4,3.5],'qwen-03-story-rewrite':[4,2.5,3.5],
 'qwen-04-lecture-scratch':[3,3.5,4.5],'qwen-05-diagnose-only':[3.5,4.5,3],'qwen-06-report-restructure':[3,4,3.5],
 'gpt-01-polish-facts':[4,3,4.5],'gpt-02-essay-scratch':[4.5,3.5,4],'gpt-03-story-rewrite':[4.5,4,3.5],
 'gpt-04-lecture-scratch':[3.5,4.5,4],'gpt-05-diagnose-only':[4,4,4.5],'gpt-06-report-restructure':[4,3.5,4.5]};
const sum = {}; const wins = {};
for (const [item, arr] of Object.entries(s)) {
  const row = {}; ['X','Y','Z'].forEach((l,i)=>row[key[`${item}-${l}`]] = arr[i]);
  const tag = item.split('-')[0];
  for (const a of 'ABC') { (sum[tag] ??= {A:0,B:0,C:0})[a] += row[a]; (sum.all ??= {A:0,B:0,C:0})[a] += row[a]; }
  const best = Math.max(row.A,row.B,row.C);
  for (const a of 'ABC') if (row[a]===best) wins[a]=(wins[a]||0)+1;
  console.log(item.padEnd(28), 'A', row.A, ' B', row.B, ' C', row.C);
}
for (const [t,v] of Object.entries(sum)) { const n = t==='all'?12:6; console.log(t, 'mean  A', (v.A/n).toFixed(2), ' B', (v.B/n).toFixed(2), ' C', (v.C/n).toFixed(2)); }
console.log('firsts', wins);
