#!/usr/bin/env node
// ref.mjs — low-cost open-source UI reference locator for frontend-craft.
//
//   node ref.mjs catalog
//   node ref.mjs search <keyword> [--source coss|magicui|reactbits|engines|native] [--vanilla] [--limit 12]
//   node ref.mjs get <source>:<name> [--full]
//
// Searches curated native/engine entries plus live shadcn-compatible open-source registries
// (coss ui, Magic UI, React Bits), caching registry manifests in os.tmpdir() for 24h.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CACHE_DIR = path.join(os.tmpdir(), 'fc-ref-cache');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const REGISTRIES = {
  coss: {
    label: 'coss ui (Base UI + Tailwind v4)',
    role: '高克制应用部件（按钮、表单、弹窗、抽屉、命令面板、选项卡、叠层提示、数据表）',
    indexUrl: 'https://coss.com/ui/r/registry.json',
    itemUrl: (name) => `https://coss.com/ui/r/${encodeURIComponent(name)}.json`,
    docs: 'https://coss.com/ui/llms.txt',
    license: 'MIT',
  },
  magicui: {
    label: 'Magic UI (React + Tailwind + Motion)',
    role: '高展示冲击力记忆点（光束流线、数字滚动、模拟终端、Bento 展格、跑马灯、局部聚光）— 每页严控 1–2 处',
    indexUrl: 'https://magicui.design/r/registry.json',
    itemUrl: (name) => `https://magicui.design/r/${encodeURIComponent(name)}.json`,
    docs: 'https://magicui.design/llms.txt',
    license: 'MIT',
  },
  reactbits: {
    label: 'React Bits (含 JS-CSS 纯 CSS 版)',
    role: '微交互卡片、文字入场、聚光卡片、计数器、步骤条、弹性滑块 — 选 *-JS-CSS 可直接提取纯 CSS/JS 机制',
    indexUrl: 'https://reactbits.dev/r/registry.json',
    itemUrl: (name) => `https://reactbits.dev/r/${encodeURIComponent(name)}.json`,
    docs: 'https://reactbits.dev/llms.txt',
    license: 'MIT + Commons Clause（产品可用，不可倒卖组件库本身）',
  },
};

const BUILTINS = [
  // L1 Native Web Standards
  { source: 'native', name: 'dialog-modal', tags: 'dialog modal drawer 弹窗 模态框 抽屉 焦点陷阱 esc', title: '原生 <dialog> + showModal()', summary: '零依赖顶层堆叠、::backdrop、Esc 关闭与焦点归还；危险确认默认聚焦安全按钮。', delivery: 'file:// & 工程通用' },
  { source: 'native', name: 'popover-anchor', tags: 'popover menu dropdown tooltip 浮层 下拉菜单 提示 锚点 翻转', title: '原生 popover="auto" + CSS 锚点定位', summary: '搭配 position-area 与 position-try-fallbacks: flip-block, flip-inline 防裁切翻转；普通动作组不乱加 role="menu"。', delivery: 'file:// & 工程通用' },
  { source: 'native', name: 'toast-top-layer', tags: 'toast notification alert 提示条 回执 撤销 通知', title: '顶层 popover="manual" 回执提示条', summary: '位于顶层不被 <dialog> 遮挡；带关闭与撤销按钮 + aria-live="polite"；弹窗打开时不抢弹，重要结果同步留痕。', delivery: 'file:// & 工程通用' },
  { source: 'native', name: 'scroll-driven', tags: 'scroll parallax reveal progress 滚动 动效 进度 视差', title: 'CSS Scroll-Driven Animations', summary: 'animation-timeline: view() / scroll() 做渐进增强，配 @media (prefers-reduced-motion: reduce) 停在终态。', delivery: 'file:// & 工程通用' },
  // L4 Specialized Engines & Tactile Micro-libraries
  { source: 'engines', name: 'echarts', tags: 'chart graph line bar scatter zoom brush 图表 曲线 柱图 缩放 数据可视化', title: 'Apache ECharts (echarts)', summary: '多系列联动、原生 brush 拖拽缩放、confine:true 防溢出 tooltip、ResizeObserver 自适应。必须剥掉默认彩虹色、图例框与 toolbox。', pkg: 'echarts', license: 'Apache-2.0', delivery: '工程 npm / 本地 vendor/echarts.min.js (UMD)' },
  { source: 'engines', name: 'lightweight-charts', tags: 'chart finance timeseries candlestick area 金融 时序 趋势 图表', title: 'TradingView Lightweight Charts', summary: '极高质感的时序/金融折线面积图，十字准星与缩放手感极佳；需同步本页底色与字体。', pkg: 'lightweight-charts', license: 'Apache-2.0', delivery: '工程 npm / standalone UMD' },
  { source: 'engines', name: 'number-flow', tags: 'number counter price ticker animate 数字 价格 跳变 滚动 计数器', title: 'NumberFlow (@number-flow/react | number-flow)', summary: '极高质感的逐位垂直滚动数字过渡，适合价格切换、配置器重量总价与核心指标变化；支持 React/Vue/Vanilla Web Component。', pkg: '@number-flow/react / number-flow', license: 'MIT', delivery: '工程 npm' },
  { source: 'engines', name: 'sonner', tags: 'toast notification stack swipe 提示条 堆叠 通知 撤销', title: 'Sonner (sonner)', summary: 'Linear/iOS 级弹性堆叠提示条，支持滑动关闭、操作撤销与无样式/变量定制，工程项目首选 Toast。', pkg: 'sonner', license: 'MIT', delivery: 'React 工程 npm' },
  { source: 'engines', name: 'vaul', tags: 'drawer sheet bottom-sheet mobile 抽屉 底部弹窗 拖拽', title: 'Vaul (vaul)', summary: '物理跟手拖拽抽屉与移动底栏，支持背景微缩与阻尼回弹，无样式易换肤。', pkg: 'vaul', license: 'MIT', delivery: 'React 工程 npm' },
  { source: 'engines', name: 'cmdk', tags: 'command palette search ctrl-k quick jump 命令面板 快捷键 搜索 跳转', title: 'cmdk (cmdk)', summary: '⌘K/Ctrl+K 命令面板原语，自带模糊过滤、分组键盘导航与无障碍语义，完全无样式。', pkg: 'cmdk', license: 'MIT', delivery: 'React 工程 npm' },
  { source: 'engines', name: 'tanstack-table', tags: 'table grid sort filter virtual 表格 排序 筛选 虚拟滚动', title: 'TanStack Table (@tanstack/react-table)', summary: '无样式表格状态引擎（排序、多维筛选、分页、列显隐），样式完全由本页接管。', pkg: '@tanstack/react-table', license: 'MIT', delivery: '工程 npm' },
  { source: 'engines', name: 'shiki', tags: 'code syntax highlight terminal yaml python 代码 高亮 终端 文档', title: 'Shiki (shiki)', summary: 'VS Code TextMate 级代码高亮，支持双主题与行高亮；适合技术文档与开发者产品页。', pkg: 'shiki', license: 'MIT', delivery: '工程 npm (ESM)' },
  { source: 'engines', name: 'katex', tags: 'math formula latex 公式 数学 排版', title: 'KaTeX (katex)', summary: '快速无闪烁数学公式排版，支持工程 npm 与本地经典脚本 + CSS。', pkg: 'katex', license: 'MIT', delivery: '工程 npm / 本地 vendor' },
  { source: 'engines', name: 'roughjs', tags: 'sketch handdrawn diagram annotation 手绘 草图 批注 示意图', title: 'Rough.js (roughjs)', summary: '手绘墨线与排线填充质感，极适合“手记与批注”及编辑类架构示意图，支持 UMD 与 ESM。', pkg: 'roughjs', license: 'MIT', delivery: '工程 npm / 本地 UMD' },
  { source: 'engines', name: 'maplibre-gl', tags: 'map geo vector tile 地图 矢量 地理 路线', title: 'MapLibre GL JS (maplibre-gl)', summary: '开源矢量地图引擎，配合真实 GeoJSON/OpenFreeMap 样式呈现高精度地图。', pkg: 'maplibre-gl', license: 'BSD-3', delivery: '工程 npm (ESM)' },
  { source: 'engines', name: 'lucide', tags: 'icon svg stroke 图标 线性 统一', title: 'Lucide Icons (lucide / lucide-react)', summary: '统一 24×24、2px/1.75px 线性图标集；单文件页取一致路径收进隐藏 <symbol>，工程用 lucide-react。', pkg: 'lucide-react / lucide', license: 'ISC', delivery: 'file:// <symbol> & 工程 npm' },
  { source: 'engines', name: 'phosphor', tags: 'icon duotone editorial weight 图标 双色 编辑 粗细', title: 'Phosphor Icons (@phosphor-icons/react)', summary: '6 种字重（含 duotone 双色层次），在编辑展示与品牌页上比单一细线更有质感。', pkg: '@phosphor-icons/react / @phosphor-icons/web', license: 'MIT', delivery: '工程 npm / 本地 Web 包' },
  { source: 'engines', name: 'motion', tags: 'animation spring gesture scroll 动效 弹簧 交互 过渡', title: 'Motion (motion)', summary: '轻量弹簧物理与滚动动效引擎，同时支持 Vanilla JS、React 与 Vue。', pkg: 'motion', license: 'MIT', delivery: '工程 npm (JS/React/Vue)' },
  { source: 'engines', name: 'open-props', tags: 'shadow easing surface token 阴影 缓动 质感 变量', title: 'Open Props (open-props)', summary: '多层自然物理阴影与缓动曲线 CSS 变量参考，用来替代生硬单层 box-shadow。', pkg: 'open-props', license: 'MIT', delivery: 'CSS 变量 / 工程 npm' },
];

function httpGetText(url) {
  const hasProxy = Boolean(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy);
  const tryCurl = () => execFileSync(
    'curl',
    ['-fsSL', '--retry', '2', '--retry-delay', '1', '--retry-all-errors', '--max-time', '15', '-A', 'frontend-craft-ref/1.0', url],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
  );
  const tryFetch = () => fetch(url, { headers: { 'User-Agent': 'frontend-craft-ref/1.0' }, signal: AbortSignal.timeout(15000) })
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
  if (fs.existsSync(cacheFile)) {
    const age = Date.now() - fs.statSync(cacheFile).mtimeMs;
    if (age < CACHE_TTL_MS) return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  }
  const text = await httpGetText(REGISTRIES[key].indexUrl);
  const data = JSON.parse(text);
  fs.writeFileSync(cacheFile, JSON.stringify(data));
  return data;
}

function printCatalog() {
  console.log('# frontend-craft 精选开源参考源（4 层）\n');
  console.log('## L1 · 浏览器原生原语（零依赖，所有项目优先）');
  for (const b of BUILTINS.filter((x) => x.source === 'native')) {
    console.log(`- native:${b.name} — ${b.title}：${b.summary}`);
  }
  console.log('\n## L2/L3 · 实时可直查源码的开源组件注册表（支持 search / get 秒级拿源码）');
  for (const [k, r] of Object.entries(REGISTRIES)) {
    console.log(`- ${k} — ${r.label} [${r.license}]`);
    console.log(`  适用：${r.role}`);
    console.log(`  文档：${r.docs}`);
  }
  console.log('\n## L4 · 专业渲染引擎与高质感微交互包（npm / 本地 vendor）');
  for (const b of BUILTINS.filter((x) => x.source === 'engines')) {
    console.log(`- engines:${b.name} (${b.pkg}, ${b.license}) — ${b.summary}`);
  }
  console.log('\n用法示例：');
  console.log('  node ref.mjs search "toast"');
  console.log('  node ref.mjs search "beam" --source magicui');
  console.log('  node ref.mjs search "spotlight" --vanilla');
  console.log('  node ref.mjs get coss:command');
  console.log('  node ref.mjs get reactbits:SpotlightCard-JS-CSS');
}

async function runSearch(query, opts) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const sources = opts.source ? [opts.source] : ['native', 'engines', 'coss', 'magicui', 'reactbits'];
  const matches = [];

  for (const b of BUILTINS) {
    if (!sources.includes(b.source)) continue;
    const hay = `${b.name} ${b.title} ${b.tags} ${b.summary}`.toLowerCase();
    const score = tokens.reduce((s, t) => s + (b.name.toLowerCase().includes(t) ? 5 : hay.includes(t) ? 2 : 0), 0);
    if (score > 0) matches.push({ score: score + 3, id: `${b.source}:${b.name}`, title: b.title, desc: b.summary, extra: b.delivery });
  }

  for (const key of ['coss', 'magicui', 'reactbits']) {
    if (!sources.includes(key)) continue;
    let data;
    try { data = await loadRegistryIndex(key); } catch (e) { console.error(`[warn] ${key} 索引拉取失败（离线或网络受限）: ${e.message}`); continue; }
    for (const it of data.items || []) {
      const name = it.name || '';
      if (opts.vanilla && key === 'reactbits' && !name.endsWith('-JS-CSS')) continue;
      if (!opts.vanilla && key === 'reactbits' && (name.endsWith('-JS-TW') || name.endsWith('-TS-CSS'))) continue; // avoid 4x duplicates in default listing
      const hay = `${name} ${it.title || ''} ${it.description || ''}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) continue;
      let score = 0;
      for (const t of tokens) score += name.toLowerCase() === t ? 10 : name.toLowerCase().includes(t) ? 5 : 2;
      // Rank core components ahead of numbered pattern variants (p-*) and demos (*-demo)
      if (/^p-/.test(name)) score -= 2;
      if (/-demo/.test(name)) score -= 3;
      if (opts.vanilla && name.endsWith('-JS-CSS')) score += 4;
      matches.push({
        score,
        id: `${key}:${name}`,
        title: it.title || name,
        desc: (it.description || '').replace(/\s+/g, ' ').slice(0, 90),
        extra: (it.dependencies || []).slice(0, 3).join(', '),
      });
    }
  }

  matches.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const top = matches.slice(0, opts.limit);
  if (!top.length) {
    console.log(`未找到匹配 "${query}" 的条目。试试更短的英文或中文关键词，或先跑 node ref.mjs catalog。`);
    return;
  }
  console.log(`找到 ${matches.length} 条（展示前 ${top.length} 条）：\n`);
  for (const m of top) {
    console.log(`- ${m.id}${m.title && m.title !== m.id.split(':')[1] ? ` (${m.title})` : ''}${m.extra ? `  [${m.extra}]` : ''}`);
    if (m.desc) console.log(`  ${m.desc}`);
  }
  console.log('\n查看源码或详情：node ref.mjs get <source:name>');
}

async function runGet(spec, full) {
  const [source, ...rest] = spec.split(':');
  const name = rest.join(':');
  if (!source || !name) { console.error('格式错误，请用 <source>:<name>，例如 coss:toast 或 magicui:number-ticker'); process.exit(2); }

  const builtin = BUILTINS.find((b) => b.source === source && b.name === name);
  if (builtin) {
    console.log(`# ${builtin.source}:${builtin.name} — ${builtin.title}`);
    if (builtin.pkg) console.log(`包名：${builtin.pkg}（协议：${builtin.license}）`);
    console.log(`适用形态：${builtin.delivery}`);
    console.log(`要点：${builtin.summary}`);
    return;
  }

  const reg = REGISTRIES[source];
  if (!reg) { console.error(`未知参考源: ${source}。可选：native, engines, coss, magicui, reactbits`); process.exit(2); }

  const url = reg.itemUrl(name);
  const raw = await httpGetText(url);
  const data = JSON.parse(raw);
  console.log(`# ${source}:${data.name || name}${data.title ? ` — ${data.title}` : ''}`);
  console.log(`来源：${url}（协议：${reg.license}）`);
  if (data.description) console.log(`说明：${data.description}`);
  if (data.dependencies?.length) console.log(`npm 依赖：${data.dependencies.join(', ')}`);
  if (data.registryDependencies?.length) console.log(`内部依赖：${data.registryDependencies.join(', ')}`);
  if (data.cssVars || data.css) console.log('包含自定义 CSS 变量/规则（落地时请并入本页变量）。');
  console.log('');
  for (const f of data.files || []) {
    const fp = f.target || f.path || '(unnamed)';
    const content = f.content || '';
    const limit = full ? content.length : 8000;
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
  console.log('usage:\n  node ref.mjs catalog\n  node ref.mjs search <keyword> [--source coss|magicui|reactbits|engines|native] [--vanilla] [--limit 12]\n  node ref.mjs get <source>:<name> [--full]');
} else if (cmd === 'catalog') {
  printCatalog();
} else if (cmd === 'search') {
  const source = optVal('--source', '');
  const limit = Number(optVal('--limit', '12')) || 12;
  const vanilla = hasFlag('--vanilla');
  const query = args.join(' ').trim();
  if (!query) { console.error('请提供搜索关键词'); process.exit(2); }
  await runSearch(query, { source, limit, vanilla });
} else if (cmd === 'get') {
  const full = hasFlag('--full');
  if (!args[0]) { console.error('请提供 <source>:<name>'); process.exit(2); }
  await runGet(args[0], full);
} else {
  console.error(`未知命令: ${cmd}`);
  process.exit(2);
}
