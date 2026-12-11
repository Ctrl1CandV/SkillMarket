#!/usr/bin/env node
// ref.mjs (v2) — low-cost open-source UI reference locator for frontend-craft.
//
//   node ref.mjs catalog [--stack html|react] [--purpose show|work|read|glance]
//   node ref.mjs search <keyword> [--source coss|magicui|reactbits|engines|native|vanilla] [--vanilla] [--limit 10]
//   node ref.mjs get <source>:<name> [--full]
//
// Features added from Round-1 practice findings:
//   - Purpose × Stack one-screen routing table (`catalog --stack ... --purpose ...`) so agents never guess slugs.
//   - Built-in zero-translation-tax `vanilla:*` recipes distilled from MIT/ISC open-source components for file:// HTML.
//   - Multi-keyword OR scoring for quick slot discovery + cached 24h live registry lookups (coss, magicui, reactbits).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CACHE_DIR = path.join(os.tmpdir(), 'fc-ref-cache');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const REGISTRIES = {
  coss: {
    label: 'coss ui (Base UI + Tailwind v4)',
    purposes: ['work', 'read', 'glance', 'show'],
    stack: 'react',
    role: '高克制应用组件（按钮、分段切换、命令面板、抽屉、弹窗、叠层提示、表单、表格）',
    indexUrl: 'https://coss.com/ui/r/registry.json',
    itemUrl: (name) => `https://coss.com/ui/r/${encodeURIComponent(name)}.json`,
    docs: 'https://coss.com/ui/llms.txt',
    license: 'MIT',
  },
  magicui: {
    label: 'Magic UI (React + Tailwind + Motion)',
    purposes: ['show'],
    stack: 'react',
    role: '高展示冲击力记忆点（animated-beam、bento-grid、terminal、number-ticker、border-beam、blur-fade）— 仅限 show 且每页 ≤ 2 处',
    indexUrl: 'https://magicui.design/r/registry.json',
    itemUrl: (name) => `https://magicui.design/r/${encodeURIComponent(name)}.json`,
    docs: 'https://magicui.design/llms.txt',
    license: 'MIT',
  },
  reactbits: {
    label: 'React Bits (含 *-JS-CSS 纯 CSS 版)',
    purposes: ['show'],
    stack: 'both',
    role: '聚光边框卡（SpotlightCard-JS-CSS）、计数器、步骤条、滑块 — 仅限 show 且每页 ≤ 2 处；纯 HTML 页只拉 *-JS-CSS',
    indexUrl: 'https://reactbits.dev/r/registry.json',
    itemUrl: (name) => `https://reactbits.dev/r/${encodeURIComponent(name)}.json`,
    docs: 'https://reactbits.dev/llms.txt',
    license: 'MIT + Commons Clause（产品可用，不可倒卖组件库本身）',
  },
};

const BUILTINS = [
  // L1 Native Web Standards (all stacks & purposes)
  { source: 'native', name: 'dialog-modal', stack: 'both', purposes: ['work', 'show', 'read', 'glance'], tags: 'dialog modal drawer 弹窗 模态框 抽屉 焦点陷阱 esc', title: '原生 <dialog> + showModal()', summary: '零依赖顶层堆叠、::backdrop、Esc 关闭与焦点归还；危险确认默认聚焦安全按钮。' },
  { source: 'native', name: 'popover-anchor', stack: 'both', purposes: ['work', 'show', 'read', 'glance'], tags: 'popover menu dropdown tooltip glossary 浮层 下拉菜单 提示 锚点 翻转 术语', title: '原生 popover="auto" + CSS 锚点定位', summary: '搭配 position-area 与 position-try-fallbacks: flip-block, flip-inline 防裁切翻转；普通动作组不乱加 role="menu"。' },
  { source: 'native', name: 'toast-top-layer', stack: 'both', purposes: ['work', 'show', 'read', 'glance'], tags: 'toast notification alert copy receipt 提示条 回执 撤销 通知 复制', title: '顶层 popover="manual" 回执提示条', summary: '位于顶层不被 <dialog> 遮挡；带关闭与撤销按钮 + aria-live="polite"；弹窗打开时不抢弹，重要结果同步留痕。' },
  { source: 'native', name: 'scroll-driven', stack: 'both', purposes: ['show', 'read'], tags: 'scroll parallax reveal progress 滚动 动效 进度', title: 'CSS Scroll-Driven Animations', summary: 'animation-timeline: view() / scroll() 做渐进增强，配 @media (prefers-reduced-motion: reduce) 停在终态。' },

  // L1.5 Zero-Translation-Tax Vanilla Recipes (distilled from MIT/ISC open-source patterns for file:// HTML)
  {
    source: 'vanilla', name: 'spotlight-card', stack: 'html', purposes: ['show'],
    tags: 'spotlight card hover light border glow tactile 卡片 聚光 触感 光影 边框',
    title: '追光微粒描边卡（零依赖纯 CSS+JS，源自 React Bits SpotlightCard 机制）',
    summary: '指针跟随的 1px mask-composite 描边高光 + 柔和径向照亮 + 极淡噪点质感，浅/暗双主题通用，键盘 :focus-visible 同步跟随，prefers-reduced-motion 自动静置。',
    recipe: `/* CSS 核心（颜色走本页变量 --surface / --border / --spot-rgb，浅色底用低透明度墨色或主题色，深色底用浅色高光） */
.spot-card {
  position: relative; isolation: isolate; overflow: hidden;
  background: var(--surface); border: 1px solid var(--border);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 12px 28px -18px rgb(0 0 0 / 0.14);
}
.spot-card::before, .spot-card::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  opacity: var(--spot-on, 0); transition: opacity 220ms ease;
}
/* 1) 柔和面光 */
.spot-card::before {
  z-index: 0;
  background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%),
    rgb(var(--spot-rgb, 15 118 110) / var(--spot-fill, 0.09)), transparent 72%);
}
/* 2) 1px 精准描边反光（mask-composite 只显 1px 边框） */
.spot-card::after {
  z-index: 1; padding: 1px;
  background: radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%),
    rgb(var(--spot-rgb, 15 118 110) / var(--spot-edge, 0.48)), transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
@media (prefers-reduced-motion: reduce) { .spot-card::before, .spot-card::after { display: none; } }

/* JS 核心（单事件委托，约 12 行，支持邻近感知与键盘焦点） */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const cards = [...document.querySelectorAll('.spot-card')];
  document.addEventListener('pointermove', (e) => {
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const dx = Math.max(0, r.left - e.clientX, e.clientX - r.right);
      const dy = Math.max(0, r.top - e.clientY, e.clientY - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < 120) {
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
        c.style.setProperty('--spot-on', ((1 - d / 120) ** 1.5).toFixed(3));
      } else if (c.style.getPropertyValue('--spot-on') !== '0') {
        c.style.setProperty('--spot-on', '0');
      }
    }
  }, { passive: true });
}`,
  },
  {
    source: 'vanilla', name: 'beam-flow', stack: 'html', purposes: ['show'],
    tags: 'beam flow pipeline svg line data signal 连线 光束 流程 数据流 信号',
    title: '沿路径移动的数据光束（零依赖 SVG+CSS，源自 Magic UI AnimatedBeam 机制）',
    summary: '底线保持清晰方向箭头，叠加一段短 stroke-dasharray 渐变光束沿真实贝塞尔路径流向核心节点，动效停止或减弱动态时保留完整方向与节点状态。',
    recipe: `/* SVG 结构：每条链路画两条完全相同的 <path d="...">：1) 静态底线 .beam-base（带箭头/端口） 2) 脉冲光束 .beam-pulse */
/* CSS 核心 */
.beam-base { fill: none; stroke: var(--line); stroke-width: 1.5; }
.beam-pulse {
  fill: none; stroke: url(#beam-grad); stroke-width: 2.4; stroke-linecap: round;
  stroke-dasharray: 28 240; stroke-dashoffset: 268;
  animation: beam-travel var(--dur, 2.6s) cubic-bezier(.22, 1, .36, 1) var(--delay, 0s) infinite;
}
@keyframes beam-travel { to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) { .beam-pulse { animation: none; stroke-dasharray: none; opacity: 0.35; } }
/* 实操要点：用 getTotalLength() 同步设置每条路径的 pathLength="240" 即可统一 dasharray 比例，无需写死像素长度！ */`,
  },
  {
    source: 'vanilla', name: 'rolling-number', stack: 'html', purposes: ['show', 'work'],
    tags: 'number ticker counter price animate 数字 价格 跳变 滚动 计数 切换',
    title: '平滑滚动数字（零依赖纯 JS，源自 NumberFlow / NumberTicker 机制）',
    summary: '切换月付/年付或筛选指标时，用 easeOutCubic / 阻尼插值平滑过渡数字，保持 tabular-nums 零宽度抖动；支持中途反向切换不闪烁，减弱动效时直达终值。',
    recipe: `/* CSS: 数字容器务必加 font-variant-numeric: tabular-nums; display: inline-block; */
function animateNumber(el, to, { duration = 420, format = (v) => String(Math.round(v)) } = {}) {
  const from = Number(el.dataset.num ?? to);
  el.dataset.num = String(to);
  if (el._raf) cancelAnimationFrame(el._raf);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(to - from) < 1e-4) {
    el.textContent = format(to); return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - (1 - p) ** 3; // easeOutCubic
    el.textContent = format(from + (to - from) * eased);
    if (p < 1) el._raf = requestAnimationFrame(step);
    else { el.textContent = format(to); el._raf = 0; }
  };
  el._raf = requestAnimationFrame(step);
}`,
  },
  {
    source: 'vanilla', name: 'sliding-tabs', stack: 'html', purposes: ['show', 'work', 'read'],
    tags: 'tabs segmented switch indicator pill 分段 切换 滑块 选项卡 计费',
    title: '物理滑动指示器分段切换（零依赖 CSS+JS，源自 coss/Motion 机制）',
    summary: '用单一绝对定位滑块跟随选中按钮的 offsetLeft/offsetWidth 平滑移动（cubic-bezier(.22,1,.36,1)），比生硬切换背景色明显更有手感。',
    recipe: `/* HTML: <div class="seg-track" role="group"><span class="seg-thumb" aria-hidden="true"></span><button aria-pressed="true">月付</button><button aria-pressed="false">年付</button></div> */
.seg-track { position: relative; display: inline-flex; padding: 3px; border-radius: 10px; background: var(--sunk); border: 1px solid var(--line); }
.seg-thumb { position: absolute; top: 3px; bottom: 3px; left: 0; border-radius: 7px; background: var(--surface); box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 0 0 1px rgb(0 0 0 / 0.04); transition: transform 220ms cubic-bezier(.22,1,.36,1), width 220ms cubic-bezier(.22,1,.36,1); }
.seg-track button { position: relative; z-index: 1; border: 0; background: transparent; cursor: pointer; }
/* JS: function syncThumb(track){ const b = track.querySelector('[aria-pressed="true"],[aria-selected="true"]'); const t = track.querySelector('.seg-thumb'); if(!b||!t) return; t.style.width = b.offsetWidth+'px'; t.style.transform = \`translateX(\${b.offsetLeft}px)\`; } */`,
  },
  {
    source: 'vanilla', name: 'layered-surface', stack: 'html', purposes: ['show', 'work', 'read'],
    tags: 'shadow bevel border depth surface button 阴影 质感 层次 描边 按钮 表面',
    title: '克制多层物理表面与按钮触感（源自 Open Props / coss ui）',
    summary: '用“1px 半透明内高光 + 两层低扩散物理阴影 + active 1px 轻压”替代生硬单层框线，不带霓虹光晕，在浅色与深色表面都显著提升精致度。',
    recipe: `:root {
  --shadow-sm: 0 1px 2px rgb(15 23 42 / 0.05), 0 1px 1px rgb(15 23 42 / 0.03);
  --shadow-md: 0 1px 2px rgb(15 23 42 / 0.05), 0 8px 20px -8px rgb(15 23 42 / 0.12);
  --btn-bevel: inset 0 1px 0 rgb(255 255 255 / 0.22), 0 1px 2px rgb(15 23 42 / 0.14);
}
.btn-primary { box-shadow: var(--btn-bevel); transition: transform 120ms ease, filter 140ms ease, box-shadow 140ms ease; }
.btn-primary:hover { filter: brightness(1.05); }
.btn-primary:active { transform: translateY(1px); box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.18); }`,
  },

  // L4 Specialized Engines & Tactile Micro-libraries
  { source: 'engines', name: 'echarts', stack: 'both', purposes: ['work', 'read', 'glance'], tags: 'chart graph line bar dual-axis scatter zoom brush 图表 曲线 柱图 双轴 缩放 数据可视化 趋势', title: 'Apache ECharts (echarts)', summary: '双轴/多系列联动、原生 brush 拖拽缩放、confine:true 防溢出 tooltip、ResizeObserver 自适应。必须剥掉默认彩虹色、图例框与 toolbox，免去手写坐标轴小数和窄屏刻度避让。', pkg: 'echarts', license: 'Apache-2.0' },
  { source: 'engines', name: 'lightweight-charts', stack: 'both', purposes: ['work', 'glance'], tags: 'chart finance timeseries candlestick area 金融 时序 趋势 图表', title: 'TradingView Lightweight Charts', summary: '极高质感的时序/金融折线面积图，十字准星与缩放手感极佳；需同步本页底色与字体。', pkg: 'lightweight-charts', license: 'Apache-2.0' },
  { source: 'engines', name: 'number-flow', stack: 'react', purposes: ['show', 'work', 'glance'], tags: 'number counter price ticker animate 数字 价格 跳变 滚动 计数器 指标', title: 'NumberFlow (@number-flow/react)', summary: '逐位垂直滚动数字过渡，筛选切换/定价切换时质感极高；配 tabular-nums 使用。', pkg: '@number-flow/react', license: 'MIT' },
  { source: 'engines', name: 'sonner', stack: 'react', purposes: ['work', 'show'], tags: 'toast notification stack swipe undo 提示条 堆叠 通知 撤销 反馈', title: 'Sonner (sonner)', summary: 'Linear/iOS 级弹性堆叠提示条，内置滑动关闭、操作撤销按钮与无样式/变量定制；React 工程首选 Toast，省掉整套队列与叠层手写。', pkg: 'sonner', license: 'MIT' },
  { source: 'engines', name: 'vaul', stack: 'react', purposes: ['work'], tags: 'drawer sheet bottom-sheet mobile 抽屉 底部弹窗 侧边抽屉 拖拽', title: 'Vaul (vaul)', summary: '物理跟手拖拽抽屉（支持右侧/底部方向），焦点管理与遮罩完备，无样式易换肤。', pkg: 'vaul', license: 'MIT' },
  { source: 'engines', name: 'cmdk', stack: 'react', purposes: ['work', 'read'], tags: 'command palette search ctrl-k quick jump 命令面板 快捷键 搜索 跳转', title: 'cmdk (cmdk)', summary: '⌘K/Ctrl+K 命令面板原语，自带模糊过滤、分组键盘导航与无障碍语义，完全无样式。注意给 Command.List 设明确 max-height 与完整行高，避免底部半行裁切。', pkg: 'cmdk', license: 'MIT' },
  { source: 'engines', name: 'tanstack-table', stack: 'react', purposes: ['work'], tags: 'table grid sort filter virtual 表格 排序 筛选 虚拟滚动 队列', title: 'TanStack Table (@tanstack/react-table)', summary: '无样式表格状态引擎（排序、多维筛选、分页、列显隐），样式完全由本页接管。', pkg: '@tanstack/react-table', license: 'MIT' },
  { source: 'engines', name: 'shiki', stack: 'react', purposes: ['read', 'show'], tags: 'code syntax highlight terminal yaml python 代码 高亮 终端 文档', title: 'Shiki (shiki)', summary: 'VS Code TextMate 级代码高亮，双主题与行高亮；适合工程类技术文档与开发者产品页。', pkg: 'shiki', license: 'MIT' },
  { source: 'engines', name: 'katex', stack: 'both', purposes: ['read'], tags: 'math formula latex 公式 数学 排版', title: 'KaTeX (katex)', summary: '无闪烁数学公式排版，支持工程 npm 与本地经典脚本 + CSS。', pkg: 'katex', license: 'MIT' },
  { source: 'engines', name: 'roughjs', stack: 'both', purposes: ['read', 'show'], tags: 'sketch handdrawn diagram annotation 手绘 草图 批注 示意图', title: 'Rough.js (roughjs)', summary: '手绘墨线与排线填充质感，极适合“手记与批注”及编辑类架构示意图，支持 UMD 与 ESM。', pkg: 'roughjs', license: 'MIT' },
  { source: 'engines', name: 'maplibre-gl', stack: 'react', purposes: ['show', 'work'], tags: 'map geo vector tile 地图 矢量 地理 路线', title: 'MapLibre GL JS (maplibre-gl)', summary: '开源矢量地图引擎，配合真实 GeoJSON 呈现高精度地图。', pkg: 'maplibre-gl', license: 'BSD-3' },
  { source: 'engines', name: 'lucide', stack: 'both', purposes: ['work', 'show', 'read', 'glance'], tags: 'icon svg stroke 图标 线性 统一', title: 'Lucide Icons (lucide-react / <symbol>)', summary: '统一 24×24 线性图标集；单文件页取一致路径收进隐藏 <symbol>，React 工程直接用 lucide-react。', pkg: 'lucide-react', license: 'ISC' },
  { source: 'engines', name: 'phosphor', stack: 'react', purposes: ['show', 'read'], tags: 'icon duotone editorial weight 图标 双色 编辑 粗细', title: 'Phosphor Icons (@phosphor-icons/react)', summary: '6 种字重（含 duotone 双色层次），在展示与编辑页上比单一细线更有质感。', pkg: '@phosphor-icons/react', license: 'MIT' },
  { source: 'engines', name: 'motion', stack: 'react', purposes: ['show', 'work'], tags: 'animation spring gesture scroll 动效 弹簧 交互 过渡', title: 'Motion (motion)', summary: '轻量弹簧物理与布局过渡（layoutId 分段滑块），支持 React / Vue / Vanilla JS。', pkg: 'motion', license: 'MIT' },
];

function httpGetText(url) {
  const hasProxy = Boolean(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy);
  const tryCurl = () => execFileSync(
    'curl',
    ['-fsSL', '--retry', '2', '--retry-delay', '1', '--retry-all-errors', '--max-time', '15', '-A', 'frontend-craft-ref/2.0', url],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
  );
  const tryFetch = () => fetch(url, { headers: { 'User-Agent': 'frontend-craft-ref/2.0' }, signal: AbortSignal.timeout(15000) })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); });
  if (hasProxy) {
    try { return Promise.resolve(tryCurl()); }
    catch { return tryFetch().catch(() => Promise.resolve(tryCurl())); }
  }
  return tryFetch().catch(() => tryCurl());
}

async function loadRegistryIndex(key) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cacheFile = path.join(CACHE_DIR, `${key}.json`);
  if (fs.existsSync(cacheFile) && Date.now() - fs.statSync(cacheFile).mtimeMs < CACHE_TTL_MS) {
    return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  }
  const data = JSON.parse(await httpGetText(REGISTRIES[key].indexUrl));
  fs.writeFileSync(cacheFile, JSON.stringify(data));
  return data;
}

function printCatalog({ stack, purpose }) {
  const matchStack = (s) => !stack || s === 'both' || s === stack;
  const matchPurpose = (ps) => !purpose || ps.includes(purpose);

  console.log(`# 精选开源参考源决策表${stack ? `（形态: ${stack}）` : ''}${purpose ? `（用途: ${purpose}）` : ''}\n`);
  console.log('## 1. 按部位直达推荐（先看这里，0 猜词成本）');
  const rows = [
    ['追光触感卡片', 'show', 'vanilla:spotlight-card / reactbits:SpotlightCard-JS-CSS', 'reactbits:SpotlightCard-TS-TW / magicui:magic-card'],
    ['数据流连线光束', 'show', 'vanilla:beam-flow', 'magicui:animated-beam'],
    ['平滑滚动数字', 'show / work', 'vanilla:rolling-number', 'engines:number-flow'],
    ['物理滑块分段切换', 'show / work / read', 'vanilla:sliding-tabs', 'coss:tabs / engines:motion (layoutId)'],
    ['多层阴影与按钮触感', 'show / work / read', 'vanilla:layered-surface', 'coss:button'],
    ['⌘K 命令面板', 'work / read', 'native:dialog-modal', 'engines:cmdk / coss:command'],
    ['弹性叠层提示条', 'work / show / read', 'native:toast-top-layer', 'engines:sonner / coss:toast'],
    ['详情抽屉与模态框', 'work / show', 'native:dialog-modal', 'native:dialog-modal / engines:vaul / coss:sheet'],
    ['防裁切浮层 / 术语说明', 'work / read / show', 'native:popover-anchor', 'native:popover-anchor / coss:popover'],
    ['双轴/缩放交互图表', 'work / read / glance', 'engines:echarts (本地 vendor)', 'engines:echarts / engines:lightweight-charts'],
    ['代码高亮 / 公式 / 草图', 'read / show', '自定义词法高亮 + native:toast-top-layer / engines:roughjs', 'engines:shiki / engines:katex / engines:roughjs'],
  ];
  for (const [slot, ps, htmlRec, reactRec] of rows) {
    if (purpose && !ps.includes(purpose)) continue;
    if (stack === 'html') console.log(`- ${slot} → ${htmlRec}`);
    else if (stack === 'react') console.log(`- ${slot} → ${reactRec}`);
    else console.log(`- ${slot} [${ps}] → 纯HTML: ${htmlRec} ｜ React工程: ${reactRec}`);
  }

  console.log('\n## 2. 本次可用条目清单');
  for (const b of BUILTINS) {
    if (!matchStack(b.stack) || !matchPurpose(b.purposes)) continue;
    console.log(`- ${b.source}:${b.name}${b.pkg ? ` (${b.pkg})` : ''} — ${b.summary}`);
  }
  console.log('\n## 3. 在线源码注册表（支持 search / get）');
  for (const [k, r] of Object.entries(REGISTRIES)) {
    if (!matchStack(r.stack) || !matchPurpose(r.purposes)) continue;
    console.log(`- ${k} [${r.license}] — ${r.role}`);
  }
  if (purpose === 'read') {
    console.log('\n[用途红线] read 久读文档禁止引入 magicui / reactbits 展示型光效、流光边框与 3D 倾斜卡片，只借阅读增效部件。');
  } else if (purpose === 'work') {
    console.log('\n[用途红线] work 高频工作台不借 magicui 展示光束与边框流光；优先原生原语、coss、cmdk、sonner、echarts、number-flow。');
  }
  console.log('\n下一步：用 `node ref.mjs get <source>:<name>` 直接拿配方或源码，严禁凭空手猜 API。');
}

async function runSearch(query, opts) {
  const tokens = query.toLowerCase().split(/[\s,，、/]+/).filter(Boolean);
  const sources = opts.source ? [opts.source] : (opts.vanilla ? ['native', 'vanilla', 'engines', 'reactbits'] : ['native', 'vanilla', 'engines', 'coss', 'magicui', 'reactbits']);
  const matches = [];

  for (const b of BUILTINS) {
    if (!sources.includes(b.source)) continue;
    if (opts.vanilla && b.stack === 'react') continue;
    const hay = `${b.name} ${b.title} ${b.tags} ${b.summary}`.toLowerCase();
    const score = tokens.reduce((s, t) => s + (b.name.toLowerCase() === t ? 10 : b.name.toLowerCase().includes(t) ? 5 : hay.includes(t) ? 2 : 0), 0);
    if (score > 0) matches.push({ score: score + (b.source === 'vanilla' && opts.vanilla ? 4 : 2), id: `${b.source}:${b.name}`, title: b.title, desc: b.summary, extra: b.pkg || b.stack });
  }

  for (const key of ['coss', 'magicui', 'reactbits']) {
    if (!sources.includes(key)) continue;
    let data;
    try { data = await loadRegistryIndex(key); } catch (e) { console.error(`[warn] ${key} 索引拉取失败: ${e.message}`); continue; }
    for (const it of data.items || []) {
      const name = it.name || '';
      if (opts.vanilla && key === 'reactbits' && !name.endsWith('-JS-CSS')) continue;
      if (!opts.vanilla && key === 'reactbits' && (name.endsWith('-JS-TW') || name.endsWith('-TS-CSS'))) continue;
      const hay = `${name} ${it.title || ''} ${it.description || ''}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (name.toLowerCase() === t) score += 10;
        else if (name.toLowerCase().includes(t)) score += 5;
        else if (hay.includes(t)) score += 2;
      }
      if (score === 0) continue;
      if (/^p-/.test(name)) score -= 2;
      if (/-demo/.test(name)) score -= 3;
      if (opts.vanilla && name.endsWith('-JS-CSS')) score += 4;
      matches.push({ score, id: `${key}:${name}`, title: it.title || name, desc: (it.description || '').replace(/\s+/g, ' ').slice(0, 90), extra: (it.dependencies || []).slice(0, 3).join(', ') });
    }
  }

  matches.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const top = matches.slice(0, opts.limit);
  if (!top.length) { console.log(`未找到匹配 "${query}" 的条目，先运行 node ref.mjs catalog。`); return; }
  console.log(`找到 ${matches.length} 条（展示前 ${top.length} 条）：\n`);
  for (const m of top) {
    console.log(`- ${m.id}${m.title && m.title !== m.id.split(':')[1] ? ` (${m.title})` : ''}${m.extra ? `  [${m.extra}]` : ''}`);
    if (m.desc) console.log(`  ${m.desc}`);
  }
  console.log('\n查看源码或配方：node ref.mjs get <source:name>');
}

async function runGet(spec, full) {
  const [source, ...rest] = spec.split(':');
  const name = rest.join(':');
  if (!source || !name) { console.error('格式错误，请用 <source>:<name>'); process.exit(2); }

  const builtin = BUILTINS.find((b) => b.source === source && b.name === name);
  if (builtin) {
    console.log(`# ${builtin.source}:${builtin.name} — ${builtin.title}`);
    if (builtin.pkg) console.log(`包名：${builtin.pkg}（协议：${builtin.license}）`);
    console.log(`适用用途：${builtin.purposes.join(' / ')} ｜ 形态：${builtin.stack}`);
    console.log(`要点：${builtin.summary}`);
    if (builtin.recipe) console.log(`\n--- 可直接落地的零依赖核心机制 ---\n${builtin.recipe}`);
    return;
  }

  const reg = REGISTRIES[source];
  if (!reg) { console.error(`未知参考源: ${source}`); process.exit(2); }
  const url = reg.itemUrl(name);
  const data = JSON.parse(await httpGetText(url));
  console.log(`# ${source}:${data.name || name}${data.title ? ` — ${data.title}` : ''}`);
  console.log(`来源：${url}（协议：${reg.license}）`);
  if (data.description) console.log(`说明：${data.description}`);
  if (data.dependencies?.length) console.log(`npm 依赖：${data.dependencies.join(', ')}`);
  if (data.registryDependencies?.length) console.log(`内部依赖：${data.registryDependencies.join(', ')}`);
  console.log('');
  for (const f of data.files || []) {
    const fp = f.target || f.path || '(unnamed)';
    const content = f.content || '';
    const limit = full ? content.length : 7000;
    console.log(`--- FILE: ${fp} (${content.length} chars) ---`);
    console.log(content.slice(0, limit));
    if (content.length > limit) console.log(`\n... [已截断，剩余 ${content.length - limit} 字符；加 --full 查看全文]`);
    console.log('');
  }
}

const args = process.argv.slice(2);
const cmd = args.shift();
const optVal = (flag, fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const hasFlag = (flag) => { const i = args.indexOf(flag); if (i >= 0) { args.splice(i, 1); return true; } return false; };

if (!cmd || cmd === 'help' || cmd === '--help') {
  console.log('usage:\n  node ref.mjs catalog [--stack html|react] [--purpose show|work|read|glance]\n  node ref.mjs search <keyword> [--source ...] [--vanilla] [--limit 10]\n  node ref.mjs get <source>:<name> [--full]');
} else if (cmd === 'catalog') {
  printCatalog({ stack: optVal('--stack', ''), purpose: optVal('--purpose', '') });
} else if (cmd === 'search') {
  await runSearch(args.join(' ').trim(), { source: optVal('--source', ''), limit: Number(optVal('--limit', '10')) || 10, vanilla: hasFlag('--vanilla') });
} else if (cmd === 'get') {
  await runGet(args[0] || '', hasFlag('--full'));
} else {
  console.error(`未知命令: ${cmd}`);
  process.exit(2);
}
