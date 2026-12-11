// concept.mjs — read concept.md, the file where the page's idea is written down before any page code.
// Lines are "键：值". Used by draw-direction.mjs, compare.mjs and pagecheck.mjs, so the idea is put back
// in front of whoever is building the page at each point where a decision is made.
import fs from 'node:fs';

export const TEMPLATE = `用途：
（read 久读 / work 反复操作 / glance 扫一眼 / show 展示，只写一个词）
谁在什么时候看：
核心对象：
（页面上最该被看见的那个东西，写真实内容里的名字）
主意：
（一句话。换成同类的另一个题材，这句话就不成立）
记忆点：
（关掉页面后还记得的那一处，写明它在首屏的什么位置、占多大）
排法：
（内容怎样组织：哪几项同时看得见，哪一样一直留在视口里，哪几项合成一处。不是把要求里的几项照顺序往下排）
借力：
（可选；有高收益通用部件或展示微交互时先跑 ref.mjs catalog，最多列 1–4 处：部位 + source:name + 解决什么质感或工程短板）
不做：
（同类页面常有、这一页不要的两三样）`;

const field = (text, key) => {
  const m = text.match(new RegExp(`^[\\s>*-]*${key}\\s*[:：][ \\t]*(.*)$`, 'm'));
  return m ? m[1].trim() : '';
};
const real = (s) => s.replace(/[…\.。\s]/g, '').length;

export function readConcept(file, uses = ['read', 'work', 'glance', 'show']) {
  const text = fs.readFileSync(file, 'utf8');
  const useRaw = field(text, '用途'), use = uses.find((u) => new RegExp(`^${u}\\b`).test(useRaw)) || '';
  const c = { use, who: field(text, '谁在什么时候看'), object: field(text, '核心对象'), idea: field(text, '主意'), memory: field(text, '记忆点'), layout: field(text, '排法'),
    reuse: field(text, '借力'), reuseAudit: /^[\s>*-]*借力审查\s*[:：]/m.test(text),
    not: field(text, '不做'), choice: field(text, '选择'), critique: /^[\s>*-]*批评\s*[:：]/m.test(text),
    drawn: [...text.matchAll(/^抽牌：.*$/gm)].flatMap((m) => [...m[0].matchAll(/[AB]=(\d{2})/g)].map((x) => x[1])), problems: [] };
  if (!use) c.problems.push(`“用途：”要以这几个词之一开头：${uses.join('、')}。几种都沾边时，选读者花时间最多的那一种。`);
  if (real(c.object) < 2) c.problems.push('“核心对象：”还没写。');
  if (real(c.idea) < 10) c.problems.push('“主意：”还没写，或太短。写一句换了题材就不成立的话；写不出来就先回到内容里，找这个对象独有的形状、数字、动作或材料。');
  if (real(c.memory) < 10) c.problems.push('“记忆点：”还没写，或太短。写明是哪一处、在首屏的什么位置、占多大。');
  if (real(c.layout) < 8) c.problems.push('“排法：”还没写，或太短。写明哪几项同时看得见、哪一样一直留在视口里、哪几项合成一处；按看的人要做的判断来排，不是照要求里列的顺序。');
  if (real(c.not) < 2) c.problems.push('“不做：”还没写。');
  return c;
}

// Optional --concept for the look-at scripts: returns null when the file is absent.
export function tryConcept(file) {
  if (!file) return null;
  try { return readConcept(file); } catch { return null; }
}
