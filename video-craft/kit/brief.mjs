// brief.mjs — read brief.md, the file where the film's idea is written down before any scene code.
// Lines are "键：值". Used by direction.mjs, lookpick.mjs and render.mjs (stills), so the idea is put back
// in front of whoever is making the film at each point where a decision is made.
import { readFileSync } from 'node:fs';

export const TEMPLATE = `用途：
（explain 讲解与演示 / promo 宣传与预告 / mood 氛围与叙事，只写一个词）
谁在什么场合看：
一件事：
（看完只记住一件事，是什么）
那一个画面：
（片子赖以成立的那个画面或声画关系，写到能画出来：画面里有什么，什么在变）
分段：
（片子分几段，每段要让人看到什么。段和段说的意思不一样时，写明各段用什么来画）
不做：
（同类片子常有、这一支不要的两三样）`;

const field = (text, key) => {
  const m = text.match(new RegExp(`^[\\s>*-]*${key}\\s*[:：][ \\t]*(.*)$`, 'm'));
  return m ? m[1].trim() : '';
};
const real = (s) => s.replace(/[…\.。\s]/g, '').length;

export function readBrief(file, uses = ['explain', 'promo', 'mood']) {
  const text = readFileSync(file, 'utf8');
  const useRaw = field(text, '用途'), use = uses.find((u) => new RegExp(`^${u}\\b`).test(useRaw)) || '';
  const b = { use, who: field(text, '谁在什么场合看'), one: field(text, '一件事'), picture: field(text, '那一个画面'), beats: field(text, '分段'), not: field(text, '不做'),
    choice: field(text, '选择'),
    drawn: [...text.matchAll(/^抽牌：.*$/gm)].flatMap((m) => [...m[0].matchAll(/[AB]=(\d{2})/g)].map((x) => x[1])), problems: [] };
  if (!use) b.problems.push(`“用途：”要以这几个词之一开头：${uses.join('、')}。几种都沾边时，选观众最需要的那一种。`);
  if (real(b.one) < 6) b.problems.push('“一件事：”还没写，或太短。');
  if (real(b.picture) < 12) b.problems.push('“那一个画面：”还没写，或太短。写到能照着画出来：画面里有什么，什么在变。写不出来就先回到内容里，找观众真正会看到的那个对象和它的变化。');
  if (real(b.beats) < 6) b.problems.push('“分段：”还没写，或太短。写明片子分几段、每段要让人看到什么；段和段说的意思不一样时，各段用什么来画。');
  if (real(b.not) < 2) b.problems.push('“不做：”还没写。');
  return b;
}

// Optional --brief for the look-at tools: returns null when the file is absent or unreadable.
export function tryBrief(file) {
  if (!file) return null;
  try { return readBrief(file); } catch { return null; }
}
