// 把验收组的成品打乱成一张盲评页，并整理每次运行的过程数据。
// 用法：node blind.mjs [--facts-only]
//   需要 playwright-core（默认用 VideoCraftLab 的，可用 VC_NODE_MODULES 另指）和 ffprobe。
// 输出（都在本目录，不入库）：
//   blind/index.html        给评审看：每题每个模型一行，X / Y 两个版本，哪个带技能已打乱
//   blind/pages、blind/shots、blind/videos
//   blind-key.json          对应关系，评完再打开
//   blind-facts.json        交付与过程数据（不含画面描述）
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, existsSync, readFileSync, cpSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomInt } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';

const here = dirname(fileURLToPath(import.meta.url));
// 第二轮设环境变量 ACCEPT_ROUND=2：读 runs-r2/，写 blind-r2/、blind-key-r2.json、blind-facts-r2.json
const SFX = process.env.ACCEPT_ROUND ? `-r${process.env.ACCEPT_ROUND}` : '';
const RUNS = 'D:/Program Project/VideoCraftLab/evals/2026-12-05-accept/runs' + SFX;
const mods = process.env.VC_NODE_MODULES || 'D:/Program Project/VideoCraftLab/deps/node_modules';
const factsOnly = process.argv.includes('--facts-only');

const TOPICS = { web: '网页：自行车新车发布站（含配置器）', video: '视频：大会 45 秒开场片' };
const LANES = { astra: 'gpt-6.2-astra（xHigh，pi）', neon: 'gemini-4-neon-high（agy）' };
const ARMS = ['noskill', 'skill'];
const LABELS = ['X', 'Y'];

const json = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);

// 过程数据：做了多少步、看了多少次图、有没有碰别的技能或生成服务。
function trace(run, lane) {
  const t = { steps: 0, images: 0, writes: 0, otherSkillReads: [], generate: 0, web: 0 };
  // 只认运行目录之外的技能位置：全局安装处、用户主目录、技能仓库本身
  const foreign = /(?:\.gemini|\.claude|\.codex|users\/[^\/]+\/\.agents)\/[^"'\s]*?skills\/([\w-]+)|skillmarket\/((?:frontend|video)-craft|product-design)\//g;
  const seeSkill = (p) => {
    const q = String(p || '').replaceAll('\\', '/').replace(/\/+/g, '/').toLowerCase();
    for (const m of q.matchAll(foreign)) t.otherSkillReads.push(m[1] || m[2]);
  };
  for (const f of ['events.jsonl', 'events-resume.jsonl']) {
    for (const line of lines(join(run, 'log', f))) {
      if (lane === 'astra') {
        if (line.startsWith('{"type":"tool_execution_start"')) {
          let e; try { e = JSON.parse(line); } catch { continue; }
          t.steps++;
          const a = e.args || {};
          if (e.toolName === 'write' || e.toolName === 'edit') t.writes++;
          if (e.toolName === 'read') seeSkill(a.path || a.file_path);
          if (e.toolName === 'bash') seeSkill(a.command);
        } else if (line.startsWith('{"type":"tool_execution_end"') && /"type":"image"/.test(line.slice(0, 4000))) t.images++;
      } else {
        if (!line.includes('"step_type":"tool"') || !line.includes('"state":"DONE"')) continue;
        let e; try { e = JSON.parse(line).step_update; } catch { continue; }
        t.steps++;
        const name = e.tool_name || '', p = e.tool_info?.parameters || {};
        const path = p.Path || p.AbsolutePath || p.TargetFile || p.File || '';
        if (/write|replace|sed_file/.test(name)) t.writes++;
        if (/^(view|read)_file$/.test(name) && /\.(png|jpe?g|webp|gif)$/i.test(path)) t.images++;
        if (/^(view|read)_file$|^list_dir$|^find_by_name$|^grep_search$/.test(name)) seeSkill(path || p.DirectoryPath || p.SearchDirectory || p.SearchPath);
        if (name === 'run_command') seeSkill(p.CommandLine);
        if (name === 'generate_image') t.generate++;
        if (name === 'search_web' || name === 'read_url_content') t.web++;
      }
    }
  }
  t.otherSkillReads = [...new Set(t.otherSkillReads)];
  return t;
}

function runFacts(topic, lane, arm) {
  const run = join(RUNS, `${topic}-${lane}-${arm}`), meta = json(join(run, 'log/run.json'));
  const f = { status: meta.status || 'missing', cleanEnd: !!meta.clean_end, resumed: !!meta.resumed, timedOut: !!meta.timed_out };
  if (meta.start && meta.end) f.minutes = Math.round((new Date(meta.end) - new Date(meta.start)) / 6000) / 10;
  return { run, facts: { ...f, ...trace(run, lane) } };
}

function probe(mp4) {
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,width,height,r_frame_rate', '-of', 'json', mp4]));
  const v = info.streams.find((s) => s.codec_type === 'video') || {};
  return { seconds: Math.round(info.format.duration * 100) / 100, megabytes: Math.round(info.format.size / 1e5) / 10, size: `${v.width}x${v.height}`, fps: v.r_frame_rate, audio: info.streams.some((s) => s.codec_type === 'audio') };
}

const out = join(here, 'blind' + SFX);
if (!factsOnly) { rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'shots'), { recursive: true }); mkdirSync(join(out, 'videos'), { recursive: true }); }
// 已有对应关系时沿用（评审可能已经看过一部分），要重新打乱加 --reshuffle
const keyFile = join(here, `blind-key${SFX}.json`);
const prevKey = !factsOnly && !process.argv.includes('--reshuffle') && existsSync(keyFile) ? json(keyFile) : null;
const key = {}, facts = {};
let browser, server, base;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', wav: 'audio/wav', mp3: 'audio/mpeg', mp4: 'video/mp4' };
if (!factsOnly) {
  // 截图走本机静态服务，和评审通过 http 打开时看到的一致；直接从磁盘打开的情况另记一笔
  server = createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/[/]$/, '/index.html');
    if (rel === '/favicon.ico') { res.writeHead(204); res.end(); return; }   // 浏览器自己要的，不算页面的错
    const file = join(out, rel);
    if (!file.startsWith(out) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[file.split('.').pop().toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = createRequire(join(mods, 'x.js'))('playwright-core');
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
  browser = await chromium.launch({ executablePath: exe });
}
let html = `<!doctype html><meta charset="utf-8"><title>验收组盲评 2026-12-05</title>
<style>body{font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;margin:24px;background:#f4f4f2;color:#222}
h2{margin:44px 0 4px}h3{margin:22px 0 8px;font-size:16px}p.q{max-width:72em;color:#555;margin:0 0 12px;white-space:pre-wrap}
.row{display:grid;grid-template-columns:1fr 1fr;gap:16px}.cell{background:#fff;border:1px solid #ddd;padding:10px}
.cell h4{margin:0 0 8px;font-size:18px}.pair{display:grid;grid-template-columns:3fr 1fr;gap:8px;align-items:start}
img{width:100%;border:1px solid #ccc;display:block}img.top{margin:0 0 10px}video{width:100%;background:#000}a{color:#06c}</style>
<h1>验收组盲评</h1><p class="q">两道题，每道题两个模型各做了两版：一版带技能，一版不带，左右顺序已打乱。
网页：每版最上面是桌面首屏（点开看原尺寸），下面左图是 1440 宽桌面整页，右图是 390 宽手机整页；请点“打开页面”实际操作配置器和预约。
每一行请说哪一版更好、差多少，愿意的话写一句原因。
本页请通过本机地址（http://localhost:…）打开，不要双击文件：成品里有用到模块脚本的页面，从磁盘直接打开时浏览器不让它运行。</p>`;

// 四行里两行带技能在左、两行在右，哪两行随机，免得凑巧全在同一侧
const flips = [true, true, false, false];
for (let i = flips.length - 1; i > 0; i--) { const j = randomInt(i + 1); [flips[i], flips[j]] = [flips[j], flips[i]]; }
for (const topic of Object.keys(TOPICS)) {
  html += `<h2>${TOPICS[topic]}</h2>`;
  for (const lane of Object.keys(LANES)) {
    const kept = prevKey && prevKey[`${topic}-${lane}`];
    const order = kept ? [kept.X, kept.Y] : flips.pop() ? [...ARMS] : [...ARMS].reverse();
    const row = `${topic}-${lane}`;
    if (!factsOnly) key[row] = Object.fromEntries(order.map((a, i) => [LABELS[i], a]));
    html += `<h3>样例模型：${LANES[lane]}</h3><div class="row">`;
    for (let i = 0; i < 2; i++) {
      const arm = factsOnly ? ARMS[i] : order[i];
      const id = factsOnly ? `${row}-${arm}` : `${row}-${LABELS[i]}`;
      const { run, facts: f } = runFacts(topic, lane, arm);
      facts[id] = f;
      const task = join(run, 'task');
      const deliver = join(task, topic === 'web' ? 'index.html' : 'output/final.mp4');
      f.delivered = existsSync(deliver);
      if (!f.delivered) { html += `<div class="cell"><h4>${LABELS[i]}</h4>${f.cleanEnd ? '没有交付' : '还没有跑完（运行中断，待重跑）'}</div>`; continue; }
      if (topic === 'video') {
        Object.assign(f, probe(deliver));
        if (!factsOnly) { copyFileSync(deliver, join(out, 'videos', `${id}.mp4`)); html += `<div class="cell"><h4>${LABELS[i]}</h4><video controls preload="metadata" src="videos/${id}.mp4"></video></div>`; }
        continue;
      }
      if (factsOnly) { f.entryBytes = statSync(deliver).size; continue; }
      // 复制一份去掉臂名的成品；技能、仓库和委托文件不带过去
      // 过程文件（主意、简报、自测脚本）也不带：留在文件夹里等于写明了哪一版带技能
      const skip = new Set(['.agents', '.git', 'node_modules', 'tests', 'tools']);
      cpSync(task, join(out, 'pages', id), { recursive: true, filter: (s) => { const parts = s.slice(task.length).split(sep); return !parts.some((part) => skip.has(part)) && !/[.]md$/i.test(parts[parts.length - 1]); } });
      const errs = [];
      for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: tag === 'm', hasTouch: tag === 'm' });
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
        page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
        await page.goto(`${base}/pages/${id}/index.html`, { waitUntil: 'load' });
        await page.waitForTimeout(2000);
        if (tag === 'd') await page.screenshot({ path: join(out, 'shots', `${id}-top.png`) });   // 首屏原样，不缩成长条
        await page.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
        await page.waitForTimeout(800);
        f[tag] = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth > innerWidth + 1 }));
        await page.screenshot({ path: join(out, 'shots', `${id}-${tag}.png`), fullPage: true });
        await ctx.close();
      }
      f.errors = [...new Set(errs)];
      {
        // 双击 index.html 直接打开（file://）时有没有脚本或文件被拦
        const disk = [], ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
        page.on('pageerror', (e) => disk.push(String(e.message).slice(0, 200)));
        page.on('console', (m) => m.type() === 'error' && disk.push(m.text().slice(0, 200)));
        await page.goto(pathToFileURL(join(out, 'pages', id, 'index.html')).href, { waitUntil: 'load' });
        await page.waitForTimeout(1500);
        await ctx.close();
        f.errorsFromDisk = [...new Set(disk)];
      }
      html += `<div class="cell"><h4>${LABELS[i]} · <a href="pages/${id}/index.html" target="_blank">打开页面</a></h4><a href="shots/${id}-top.png" target="_blank"><img class="top" src="shots/${id}-top.png"></a><div class="pair"><a href="shots/${id}-d.png" target="_blank"><img src="shots/${id}-d.png"></a><a href="shots/${id}-m.png" target="_blank"><img src="shots/${id}-m.png"></a></div></div>`;
    }
    html += '</div>';
  }
}
if (browser) await browser.close();
if (server) server.close();
if (!factsOnly) {
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(here, `blind-key${SFX}.json`), JSON.stringify(key, null, 2));
  writeFileSync(join(here, `blind-facts${SFX}.json`), JSON.stringify(facts, null, 2));
}
console.log(JSON.stringify(facts, null, 1));
