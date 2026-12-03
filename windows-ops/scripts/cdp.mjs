#!/usr/bin/env node
// Zero-dependency Chrome/Edge/Electron CDP CLI for Windows (Node 22+ native WebSocket).
// Connects to:
//   1) --ws <wsUrl>
//   2) --port <port> (Chrome/Edge/Electron launched with --remote-debugging-port)
//   3) Auto-discovered DevToolsActivePort (Chrome/Edge/Brave with chrome://inspect/#remote-debugging)
// Uses a per-target Windows Named Pipe daemon (auto-exits after 15m idle) so Chrome's
// "Allow debugging" prompt fires once per tab and subsequent commands execute in milliseconds.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import net from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BROWSERS, findApp, overrideKey, readInstallInventory } from './application-discovery.mjs';
import { LOCAL, assertPortFree, killProcessTree, listenerPids, parsePort } from './windows-process.mjs';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const RUNTIME_DIR = join(LOCAL, 'windows-ops', 'cdp');
const DAEMONS_INDEX = join(RUNTIME_DIR, 'daemons.json');
const IDLE_MS = 15 * 60 * 1000;
const CMD_TIMEOUT_MS = 20000;

function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const k = a.slice(2);
        const nxt = argv[i + 1];
        if (!['append', 'values'].includes(k) && nxt !== undefined && !nxt.startsWith('--')) {
          flags[k] = nxt;
          i++;
        } else {
          flags[k] = true;
        }
      }
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function resolveBrowserWs(flags) {
  if (flags.ws) return String(flags.ws);
  if (flags.port) {
    const port = parsePort(flags.port);
    const res = await fetch(`http://127.0.0.1:${port}/json/version`);
    if (!res.ok) throw new Error(`CDP HTTP /json/version failed on port ${port} (${res.status})`);
    const info = await res.json();
    if (!info.webSocketDebuggerUrl) throw new Error(`No webSocketDebuggerUrl on port ${port}`);
    return info.webSocketDebuggerUrl;
  }
  const cands = [
    process.env.CDP_PORT_FILE,
    join(LOCAL, 'Google', 'Chrome', 'User Data', 'DevToolsActivePort'),
    join(LOCAL, 'Google', 'Chrome', 'User Data', 'Default', 'DevToolsActivePort'),
    join(LOCAL, 'Microsoft', 'Edge', 'User Data', 'DevToolsActivePort'),
    join(LOCAL, 'Microsoft', 'Edge', 'User Data', 'Default', 'DevToolsActivePort'),
    join(LOCAL, 'BraveSoftware', 'Brave-Browser', 'User Data', 'DevToolsActivePort'),
  ].filter(Boolean);
  for (const f of cands) {
    if (!existsSync(f)) continue;
    const lines = readFileSync(f, 'utf8').trim().split(/\r?\n/);
    if (lines.length >= 2 && lines[0] && lines[1]) {
      return `ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`;
    }
  }
  // Fallback: check port 9222 if running
  try {
    const res = await fetch('http://127.0.0.1:9222/json/version');
    if (res.ok) {
      const info = await res.json();
      if (info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    }
  } catch {}
  throw new Error(
    'No CDP endpoint found. Either:\n' +
    '  1) Enable remote debugging in Chrome/Edge at chrome://inspect/#remote-debugging\n' +
    '  2) Launch a debug browser: node cdp.mjs launch-browser --port 9222\n' +
    '  3) Pass --port <port> or --ws <wsUrl> (for Electron apps / custom ports).'
  );
}

class CdpClient {
  constructor() {
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
  }
  async connect(wsUrl, timeoutMs = 10000) {
    return new Promise((resolveP, rejectP) => {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        rejectP(new Error(`WebSocket connect timeout: ${wsUrl}`));
      }, timeoutMs);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolveP();
      });
      ws.addEventListener('error', (ev) => {
        clearTimeout(timer);
        rejectP(new Error(`WebSocket error connecting to ${wsUrl}: ${ev.message || 'failed'}`));
      });
      ws.addEventListener('close', () => {
        for (const [, p] of this.pending) {
          clearTimeout(p.timer);
          p.reject(new Error('CDP WebSocket closed'));
        }
        this.pending.clear();
      });
      ws.addEventListener('message', (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString()); } catch { return; }
        if (msg.id && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          clearTimeout(p.timer);
          if (msg.error) p.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          else p.resolve(msg.result);
        } else if (msg.method) {
          const list = this.events.get(msg.method);
          if (list) for (const fn of list) fn(msg.params, msg.sessionId);
        }
      });
    });
  }
  send(method, params = {}, sessionId = undefined, timeoutMs = CMD_TIMEOUT_MS) {
    if (!this.ws || this.ws.readyState !== 1) return Promise.reject(new Error('CDP WebSocket not open'));
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolveP, rejectP) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectP(new Error(`CDP timeout on ${method} (${timeoutMs}ms)`));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolveP, reject: rejectP, timer });
      this.ws.send(JSON.stringify(payload));
    });
  }
  on(method, fn) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(fn);
  }
  close() {
    try { this.ws?.close(); } catch {}
  }
}

function pipeName(wsUrl, targetId) {
  const hash = createHash('sha1').update(`v2|${wsUrl}|${targetId}`).digest('hex').slice(0, 12);
  return `\\\\.\\pipe\\winops-cdp-${hash}`;
}

function loadDaemonIndex() {
  try { return JSON.parse(readFileSync(DAEMONS_INDEX, 'utf8')); } catch { return {}; }
}
function saveDaemonIndex(idx) {
  if (!Object.keys(idx).length && !existsSync(DAEMONS_INDEX)) return;
  try { writeFileSync(DAEMONS_INDEX, JSON.stringify(idx, null, 2), 'utf8'); } catch {}
}

// ---------- Accessibility snapshot builder ----------
const INTERACTIVE_ROLES = new Set([
  'button', 'link', 'textbox', 'searchbox', 'combobox', 'listbox', 'option',
  'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'slider', 'spinbutton', 'treeitem', 'gridcell', 'row',
]);
const SKIP_ROLES = new Set(['none', 'presentation', 'InlineTextBox', 'LineBreak', 'generic', 'LayoutTableCell', 'LayoutTableRow', 'LayoutTable']);

function buildSnapshot(axNodes, opts = {}) {
  const interactiveOnly = Boolean(opts.interactive);
  const limit = Number(opts.limit || 220);
  const byId = new Map();
  for (const n of axNodes) byId.set(n.nodeId, n);

  const refs = {};
  const lines = [];
  let refCounter = 0;

  function visit(nodeId, depth) {
    if (lines.length >= limit) return;
    const node = byId.get(nodeId);
    if (!node) return;
    if (node.ignored) {
      for (const cid of node.childIds || []) visit(cid, depth);
      return;
    }
    const role = node.role?.value || '';
    const name = (node.name?.value ?? '').toString().replace(/\s+/g, ' ').trim();
    const val = (node.value?.value ?? '').toString().replace(/\s+/g, ' ').trim();
    const props = {};
    for (const p of node.properties || []) props[p.name] = p.value?.value;

    const isInteractive = INTERACTIVE_ROLES.has(role) || Boolean(props.focusable && role !== 'RootWebArea' && role !== 'WebArea');
    const isStructuralText = role === 'heading' || role === 'StaticText' || role === 'paragraph' || role === 'dialog' || role === 'alert' || role === 'status';
    const keep = interactiveOnly
      ? isInteractive
      : (!SKIP_ROLES.has(role) && (isInteractive || isStructuralText || name.length > 0));

    let nextDepth = depth;
    if (keep && (name || val || isInteractive)) {
      let refTag = '';
      if (node.backendDOMNodeId && (isInteractive || role === 'heading' || role === 'StaticText')) {
        refCounter++;
        const refId = `@e${refCounter}`;
        refs[refId] = { backendDOMNodeId: node.backendDOMNodeId, role, name: name.slice(0, 80) };
        refTag = `${refId} `;
      }
      const states = [];
      if (props.focused) states.push('focused');
      if (props.disabled) states.push('disabled');
      if (props.checked === 'true' || props.checked === true) states.push('checked');
      if (props.selected) states.push('selected');
      if (props.expanded === true) states.push('expanded');
      if (props.required) states.push('required');
      const indent = '  '.repeat(Math.min(depth, 8));
      const parts = [`${indent}${refTag}[${role}]`];
      if (name) parts.push(JSON.stringify(name.slice(0, 120)));
      if (val && val !== name) parts.push(`val=${JSON.stringify(val.slice(0, 100))}`);
      if (states.length) parts.push(`(${states.join(',')})`);
      lines.push(parts.join(' '));
      nextDepth = depth + 1;
    }
    for (const cid of node.childIds || []) {
      if (lines.length >= limit) break;
      visit(cid, nextDepth);
    }
  }

  if (axNodes.length > 0) visit(axNodes[0].nodeId, 0);
  return {
    lines,
    truncated: lines.length >= limit,
    refCount: refCounter,
    refs,
  };
}

// ---------- Key mapping for Input.dispatchKeyEvent ----------
const KEY_MAP = {
  enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  esc: { key: 'Escape', code: 'Escape', keyCode: 27 },
  backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
  delete: { key: 'Delete', code: 'Delete', keyCode: 46 },
  arrowup: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  arrowdown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  arrowleft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  arrowright: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  home: { key: 'Home', code: 'Home', keyCode: 36 },
  end: { key: 'End', code: 'End', keyCode: 35 },
  pageup: { key: 'PageUp', code: 'PageUp', keyCode: 33 },
  pagedown: { key: 'PageDown', code: 'PageDown', keyCode: 34 },
  space: { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
};

async function dispatchKeyCombo(cdp, sid, combo) {
  const parts = String(combo).split('+').map(s => s.trim()).filter(Boolean);
  let modifiers = 0;
  let mainKey = parts[parts.length - 1];
  for (let i = 0; i < parts.length - 1; i++) {
    const m = parts[i].toLowerCase();
    if (m === 'alt') modifiers |= 1;
    else if (m === 'control' || m === 'ctrl') modifiers |= 2;
    else if (m === 'meta' || m === 'cmd' || m === 'win') modifiers |= 4;
    else if (m === 'shift') modifiers |= 8;
  }
  const lower = mainKey.toLowerCase();
  const mapped = KEY_MAP[lower] || {
    key: mainKey.length === 1 ? mainKey : mainKey,
    code: mainKey.length === 1 ? `Key${mainKey.toUpperCase()}` : mainKey,
    keyCode: mainKey.length === 1 ? mainKey.toUpperCase().charCodeAt(0) : 0,
    text: modifiers === 0 && mainKey.length === 1 ? mainKey : undefined,
  };
  await cdp.send('Input.dispatchKeyEvent', {
    type: mapped.text ? 'keyDown' : 'rawKeyDown',
    modifiers,
    key: mapped.key,
    code: mapped.code,
    windowsVirtualKeyCode: mapped.keyCode,
    nativeVirtualKeyCode: mapped.keyCode,
    text: mapped.text,
    unmodifiedText: mapped.text,
  }, sid);
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    modifiers,
    key: mapped.key,
    code: mapped.code,
    windowsVirtualKeyCode: mapped.keyCode,
    nativeVirtualKeyCode: mapped.keyCode,
  }, sid);
}

// ---------- Per-target persistent daemon ----------
async function runDaemon(wsUrl, targetId, pipe) {
  mkdirSync(RUNTIME_DIR, { recursive: true });
  const cdp = new CdpClient();
  await cdp.connect(wsUrl);
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('DOM.enable', {}, sessionId);
  await cdp.send('Accessibility.enable', {}, sessionId);

  let refCache = {};
  let idleTimer = null;
  let server = null;

  const resetIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => shutdown(), IDLE_MS);
  };
  const shutdown = () => {
    try { server?.close(); } catch {}
    cdp.close();
    const idx = loadDaemonIndex();
    delete idx[pipe];
    saveDaemonIndex(idx);
    process.exit(0);
  };
  cdp.on('Target.detachedFromTarget', (p) => { if (p.sessionId === sessionId) shutdown(); });
  cdp.ws.addEventListener('close', () => shutdown());

  async function evalJs(expr) {
    const wrapped = `(async () => { return (${expr}); })()`;
    const res = await cdp.send('Runtime.evaluate', {
      expression: wrapped,
      returnByValue: true,
      awaitPromise: true,
    }, sessionId);
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'JS evaluation error');
    }
    return res.result?.value;
  }

  async function takeSnap(opts) {
    const [ax, meta] = await Promise.all([
      cdp.send('Accessibility.getFullAXTree', {}, sessionId),
      evalJs('({ title: document.title, url: location.href })'),
    ]);
    const built = buildSnapshot(ax.nodes || [], opts);
    refCache = built.refs;
    return {
      ok: true,
      title: meta?.title || '',
      url: meta?.url || '',
      refCount: built.refCount,
      truncated: built.truncated,
      tree: built.lines.join('\n'),
    };
  }

  async function resolveElementCenter(target) {
    if (String(target).startsWith('@e')) {
      const entry = refCache[target];
      if (!entry) throw new Error(`Ref ${target} not found. Run "snap" first.`);
      try {
        await cdp.send('DOM.scrollIntoViewIfNeeded', { backendNodeId: entry.backendDOMNodeId }, sessionId);
      } catch {}
      const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: entry.backendDOMNodeId }, sessionId);
      const q = model.content;
      const x = (q[0] + q[2] + q[4] + q[6]) / 4;
      const y = (q[1] + q[3] + q[5] + q[7]) / 4;
      return { x, y, backendNodeId: entry.backendDOMNodeId };
    }
    // CSS selector fallback
    const rect = await evalJs(`(() => {
      const el = document.querySelector(${JSON.stringify(target)});
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!rect) throw new Error(`Element not found for selector: ${target}`);
    return { x: rect.x, y: rect.y, backendNodeId: null };
  }

  async function clickTarget(target) {
    const pt = await resolveElementCenter(target);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }, sessionId);
    return pt;
  }

  async function handle(req) {
    resetIdle();
    const { cmd, args = [], flags = {} } = req;
    if (cmd === 'ping') return { ok: true, pid: process.pid, targetId };
    if (cmd === 'stop') { setTimeout(shutdown, 50); return { ok: true, stopped: targetId }; }

    if (cmd === 'nav') {
      const url = args[0];
      if (!url) throw new Error('Usage: nav <target> <url>');
      await cdp.send('Page.navigate', { url }, sessionId);
      const deadline = Date.now() + Number(flags.timeout || 25000);
      while (Date.now() < deadline) {
        const rs = await evalJs('document.readyState').catch(() => '');
        if (rs === 'complete' || (flags.wait === 'domcontentloaded' && rs === 'interactive')) break;
        await sleep(200);
      }
      const meta = await evalJs('({ title: document.title, url: location.href })');
      return { ok: true, ...meta };
    }

    if (cmd === 'snap') {
      return takeSnap({ interactive: !flags.all, limit: flags.limit });
    }

    if (cmd === 'click') {
      const selector = args[0];
      if (!selector) throw new Error('Usage: click <target> <@eN|cssSelector>');
      const pt = await clickTarget(selector);
      const out = { ok: true, clicked: selector, x: Math.round(pt.x), y: Math.round(pt.y) };
      if (flags.snap) {
        await sleep(250);
        out.snapshot = await takeSnap({ interactive: true });
      }
      return out;
    }

    if (cmd === 'fill') {
      const selector = args[0];
      const text = req.text ?? args[1] ?? '';
      if (!selector) throw new Error('Usage: fill <target> <@eN|cssSelector> <text>');
      await clickTarget(selector);
      await sleep(80);
      if (flags.clear !== 'false' && flags.append !== true && flags.append !== 'true') {
        await dispatchKeyCombo(cdp, sessionId, 'Control+A');
        await dispatchKeyCombo(cdp, sessionId, 'Backspace');
      }
      if (text.length > 0) {
        await cdp.send('Input.insertText', { text: String(text) }, sessionId);
      }
      if (flags.submit) {
        await sleep(80);
        await dispatchKeyCombo(cdp, sessionId, flags['submit-key'] || 'Enter');
      }
      const out = { ok: true, filled: selector, length: String(text).length, submitted: Boolean(flags.submit) };
      if (flags.snap) {
        await sleep(250);
        out.snapshot = await takeSnap({ interactive: true });
      }
      return out;
    }

    if (cmd === 'type') {
      const text = req.text ?? args[0] ?? '';
      await cdp.send('Input.insertText', { text: String(text) }, sessionId);
      return { ok: true, length: String(text).length };
    }

    if (cmd === 'press') {
      const key = args[0];
      if (!key) throw new Error('Usage: press <target> <key>');
      await dispatchKeyCombo(cdp, sessionId, key);
      return { ok: true, pressed: key };
    }

    if (cmd === 'eval') {
      const expr = req.text ?? args[0];
      if (!expr) throw new Error('Usage: eval <target> <expr>');
      const value = await evalJs(expr);
      return { ok: true, value };
    }

    if (cmd === 'text') {
      const sel = args[0];
      const expr = sel
        ? `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '')`
        : `(document.body?.innerText ?? '')`;
      const text = await evalJs(expr);
      return { ok: true, text };
    }

    if (cmd === 'wait') {
      const timeout = Number(flags.timeout || 20000);
      const deadline = Date.now() + timeout;
      if (flags.stable) {
        const stableMs = Number(flags.stable);
        const sel = flags.selector ? JSON.stringify(flags.selector) : null;
        let lastText = null;
        let stableSince = null;
        let changedOnce = !flags['after-change'];
        while (Date.now() < deadline) {
          const cur = await evalJs(sel ? `(document.querySelector(${sel})?.innerText ?? '')` : `(document.body?.innerText ?? '')`);
          if (lastText !== null && cur !== lastText) changedOnce = true;
          if (cur === lastText && changedOnce && cur.trim().length > 0) {
            if (!stableSince) stableSince = Date.now();
            if (Date.now() - stableSince >= stableMs) {
              return { ok: true, stableMs, length: cur.length };
            }
          } else {
            stableSince = null;
          }
          lastText = cur;
          await sleep(400);
        }
        throw new Error(`Wait --stable ${stableMs}ms timed out after ${timeout}ms`);
      }
      while (Date.now() < deadline) {
        const check = await evalJs(`(() => {
          const body = document.body?.innerText ?? '';
          const url = location.href;
          return {
            hasText: ${flags.text ? `body.includes(${JSON.stringify(String(flags.text))})` : 'true'},
            goneText: ${flags['gone-text'] ? `!body.includes(${JSON.stringify(String(flags['gone-text']))})` : 'true'},
            hasSel: ${flags.selector ? `Boolean(document.querySelector(${JSON.stringify(String(flags.selector))}))` : 'true'},
            hasUrl: ${flags.url ? `url.includes(${JSON.stringify(String(flags.url))})` : 'true'},
            url
          };
        })()`);
        if (check.hasText && check.goneText && check.hasSel && check.hasUrl) {
          return { ok: true, url: check.url };
        }
        await sleep(300);
      }
      throw new Error(`Wait condition timed out after ${timeout}ms`);
    }

    if (cmd === 'shot') {
      const outPath = args[0];
      if (!outPath) throw new Error('Usage: shot <target> <file.png> [--full]');
      const absOut = resolve(outPath);
      const metrics = await evalJs('({ dpr: window.devicePixelRatio || 1, width: window.innerWidth, height: window.innerHeight })');
      const params = { format: 'png' };
      if (flags.full) params.captureBeyondViewport = true;
      const { data } = await cdp.send('Page.captureScreenshot', params, sessionId);
      writeFileSync(absOut, Buffer.from(data, 'base64'));
      return {
        ok: true,
        file: absOut,
        dpr: metrics.dpr,
        viewport: { width: metrics.width, height: metrics.height },
        coordHint: metrics.dpr !== 1 ? `CSS px = image px / ${metrics.dpr}` : 'CSS px = image px',
      };
    }

    if (cmd === 'cookies') {
      const { cookies } = await cdp.send('Network.getCookies', {}, sessionId);
      const fields = ['name', 'domain', 'path', 'expires', 'httpOnly', 'secure', 'session', 'sameSite', 'sameParty', 'partitionKeyOpaque'];
      return {
        ok: true, count: cookies.length,
        cookies: flags.values === true ? cookies : cookies.map(cookie =>
          Object.fromEntries(fields.filter(field => Object.hasOwn(cookie, field)).map(field => [field, cookie[field]]))),
      };
    }

    if (cmd === 'net') {
      const entries = await evalJs(`performance.getEntriesByType('resource').slice(-50).map(e => ({ name: e.name, type: e.initiatorType, ms: Math.round(e.duration) }))`);
      return { ok: true, entries };
    }

    if (cmd === 'close') {
      await cdp.send('Target.closeTarget', { targetId });
      setTimeout(shutdown, 50);
      return { ok: true, closed: targetId };
    }

    throw new Error(`Unknown daemon command: ${cmd}`);
  }

  server = net.createServer((socket) => {
    let buf = '';
    socket.on('data', async (chunk) => {
      buf += chunk.toString('utf8');
      const nl = buf.indexOf('\n');
      if (nl === -1) return;
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      try {
        const req = JSON.parse(line);
        const res = await handle(req);
        socket.end(JSON.stringify(res) + '\n');
      } catch (e) {
        socket.end(JSON.stringify({ ok: false, error: e.message }) + '\n');
      }
    });
  });

  await new Promise((resP, rejP) => {
    server.once('error', rejP);
    server.listen(pipe, resP);
  });

  const idx = loadDaemonIndex();
  idx[pipe] = { pid: process.pid, wsUrl, targetId, startedAt: new Date().toISOString() };
  saveDaemonIndex(idx);
  resetIdle();
}

function sendToPipe(pipe, payload, timeoutMs = 35000) {
  return new Promise((resP, rejP) => {
    const sock = net.createConnection(pipe);
    let data = '';
    const timer = setTimeout(() => {
      sock.destroy();
      rejP(new Error(`Daemon pipe timeout (${timeoutMs}ms)`));
    }, timeoutMs);
    sock.on('connect', () => sock.write(JSON.stringify(payload) + '\n'));
    sock.on('data', (c) => { data += c.toString('utf8'); });
    sock.on('end', () => {
      clearTimeout(timer);
      try { resP(JSON.parse(data.trim())); } catch { rejP(new Error(`Invalid daemon response: ${data}`)); }
    });
    sock.on('error', (err) => {
      clearTimeout(timer);
      rejP(err);
    });
  });
}

async function ensureDaemon(wsUrl, targetId) {
  const pipe = pipeName(wsUrl, targetId);
  try {
    const ping = await sendToPipe(pipe, { cmd: 'ping' }, 1500);
    if (ping?.ok) return pipe;
  } catch {}
  const child = spawn(process.execPath, [SCRIPT_PATH, '__daemon', wsUrl, targetId, pipe], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  for (let i = 0; i < 25; i++) {
    await sleep(200);
    try {
      const ping = await sendToPipe(pipe, { cmd: 'ping' }, 1200);
      if (ping?.ok) return pipe;
    } catch {}
  }
  throw new Error('Failed to start CDP target daemon. If Chrome showed an "Allow debugging" dialog, accept it and retry.');
}

async function listTargets(wsUrl, includeAll = false) {
  const cdp = new CdpClient();
  await cdp.connect(wsUrl);
  try {
    const { targetInfos } = await cdp.send('Target.getTargets');
    const filtered = includeAll
      ? targetInfos
      : targetInfos.filter(t => t.type === 'page' || t.type === 'webview');
    const ids = filtered.map(t => t.targetId);
    let prefixLen = 8;
    while (prefixLen < 32 && new Set(ids.map(x => x.slice(0, prefixLen).toUpperCase())).size < ids.length) {
      prefixLen++;
    }
    return filtered.map(t => ({
      id: t.targetId.slice(0, prefixLen),
      targetId: t.targetId,
      type: t.type,
      title: t.title,
      url: t.url,
    }));
  } finally {
    cdp.close();
  }
}

function resolveTarget(prefix, targets) {
  const up = String(prefix || '').toUpperCase();
  const hits = targets.filter(t => t.targetId.toUpperCase().startsWith(up));
  if (hits.length === 0) throw new Error(`No target matching "${prefix}". Run "cdp.mjs list" first.`);
  if (hits.length > 1) throw new Error(`Ambiguous target prefix "${prefix}" (${hits.length} matches). Use a longer prefix.`);
  return hits[0];
}

const browserRecord = port => join(RUNTIME_DIR, `browser-${port}.json`);

async function browserVersion(port) {
  const r = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(900) });
  return r.ok ? r.json() : null;
}

async function launchBrowser(flags) {
  if (process.platform !== 'win32') throw new Error('launch-browser is for Windows only.');
  const which = String(flags.browser || 'chrome').toLowerCase();
  const port = parsePort(flags.port ?? 9222);
  const app = BROWSERS.find(b => b.id === which && b.id !== 'brave');
  if (!app) throw new Error('--browser must be chrome or edge.');
  const found = findApp(app, readInstallInventory());
  if (!found) throw new Error(`${app.name} is not installed or was not found. Set ${overrideKey(which)} to its executable.`);
  await assertPortFree(port);

  const profileDir = flags['use-default-profile']
    ? null
    : resolve(flags.profile || join(LOCAL, 'windows-ops', `${which}-cdp-profile-${port}`));
  if (profileDir) mkdirSync(profileDir, { recursive: true });

  const args = [
    `--remote-debugging-port=${port}`,
    '--no-first-run',
    '--no-default-browser-check',
  ];
  if (profileDir) args.push(`--user-data-dir=${profileDir}`);
  if (flags.headless) args.push('--headless=new');
  if (flags.url) args.push(String(flags.url));

  const child = spawn(found.exe, args, { detached: true, stdio: 'ignore', windowsHide: Boolean(flags.headless) });
  await once(child, 'spawn');
  child.unref();

  try {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline && child.exitCode === null) {
      const owners = listenerPids(port);
      if (owners.length && !owners.includes(child.pid)) {
        throw new Error(`TCP port ${port} was taken by PID ${owners.join(', ')} during launch.`);
      }
      if (owners.includes(child.pid)) {
        const info = await browserVersion(port).catch(() => null);
        if (info?.webSocketDebuggerUrl && listenerPids(port).includes(child.pid)) {
          const result = { ok: true, browser: info.Browser || which, pid: child.pid, port,
            profile: profileDir || '(default)', wsUrl: info.webSocketDebuggerUrl };
          mkdirSync(RUNTIME_DIR, { recursive: true });
          writeFileSync(browserRecord(port), JSON.stringify(result), 'utf8');
          return result;
        }
      }
      await sleep(300);
    }
    throw new Error(`Launched PID ${child.pid}, but it did not open CDP port ${port}. Use a fresh --profile directory.`);
  } catch (err) {
    if (child.exitCode === null && !killProcessTree(child.pid)) {
      throw new Error(`${err.message} Cleanup of PID ${child.pid} could not be confirmed.`);
    }
    throw err;
  }
}

function isProcessAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (err) { return err.code !== 'ESRCH'; }
}

async function closeBrowser(flags) {
  const port = parsePort(flags.port);
  const file = browserRecord(port);
  if (!existsSync(file)) throw new Error(`No launch-browser record for port ${port}; no browser was closed.`);
  const record = JSON.parse(readFileSync(file, 'utf8'));
  if (record.port !== port || !Number.isInteger(record.pid) || record.pid <= 0 ||
      !record.wsUrl?.startsWith(`ws://127.0.0.1:${port}/devtools/browser/`)) {
    throw new Error(`Invalid launch-browser record for port ${port}; no browser was closed.`);
  }
  const { pid, wsUrl } = record;
  if (!isProcessAlive(pid)) {
    unlinkSync(file);
    return { ok: true, port, pid, alreadyClosed: true };
  }
  if (!listenerPids(port).includes(pid) || (await browserVersion(port))?.webSocketDebuggerUrl !== wsUrl ||
      !listenerPids(port).includes(pid)) {
    throw new Error(`Port ${port} no longer matches the recorded browser (PID ${pid}); no browser was closed.`);
  }
  const cdp = new CdpClient();
  try {
    await cdp.connect(wsUrl, 3000);
    await cdp.send('Browser.close', {}, undefined, 3000).catch(err => {
      if (err.message !== 'CDP WebSocket closed') throw err;
    });
  } finally {
    cdp.close();
  }
  const deadline = Date.now() + 5000;
  while (isProcessAlive(pid) && Date.now() < deadline) await sleep(150);
  if (isProcessAlive(pid)) throw new Error(`Browser PID ${pid} did not exit after Browser.close.`);
  unlinkSync(file);
  return { ok: true, port, pid, closed: true };
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error(`cdp.mjs requires Node.js 22 or later (found ${process.version}).`);
  if (process.argv[2] === '__daemon') {
    await runDaemon(process.argv[3], process.argv[4], process.argv[5]);
    return;
  }

  const { pos, flags } = parseArgs(process.argv.slice(2));
  const cmd = pos[0];
  if (!cmd || cmd === 'help' || flags.help) {
    console.log(JSON.stringify({
      ok: true,
      usage: [
        'node cdp.mjs launch-browser [--browser chrome|edge] [--port 9222] [--profile dir | --use-default-profile] [--headless] [--url url]',
        'node cdp.mjs close-browser --port N (only instances started by launch-browser)',
        'node cdp.mjs list [--port N] [--ws url] [--all]',
        'node cdp.mjs open <url> [--port N] [--activate]',
        'node cdp.mjs nav <target> <url> [--wait load|domcontentloaded]',
        'node cdp.mjs snap <target> [--all] [--limit 220]',
        'node cdp.mjs click <target> <@eN|cssSelector> [--snap]',
        'node cdp.mjs fill <target> <@eN|cssSelector> [text] [--stdin] [--append] [--submit [--submit-key Enter]] [--snap]',
        'node cdp.mjs type <target> [text] [--stdin]',
        'node cdp.mjs press <target> <Enter|Escape|Control+A|Control+Enter|...>',
        'node cdp.mjs eval <target> [expr] [--stdin]',
        'node cdp.mjs text <target> [cssSelector]',
        'node cdp.mjs wait <target> [--text s] [--gone-text s] [--selector css] [--url s] [--stable ms [--after-change]] [--timeout ms]',
        'node cdp.mjs shot <target> <out.png> [--full]',
        'node cdp.mjs cookies <target> [--values] | net <target> | close <target>',
        'node cdp.mjs daemons | stop [target|--all]',
      ],
      notes: [
        'fill uses Ctrl+A then Backspace by default; this can erase an entire editor. Use --append to insert without that clear step (at the caret).',
        'cookies omits values by default. --values exposes sensitive information, including HttpOnly values.',
        '--use-default-profile reuses the signed-in profile; get permission first. Recent browsers may refuse to enable CDP on it.',
      ],
    }, null, 2));
    return;
  }

  if (cmd === 'launch-browser') {
    console.log(JSON.stringify(await launchBrowser(flags), null, 2));
    return;
  }

  if (cmd === 'close-browser') {
    console.log(JSON.stringify(await closeBrowser(flags), null, 2));
    return;
  }

  if (cmd === 'daemons') {
    const idx = loadDaemonIndex();
    const alive = [];
    for (const [pipe, meta] of Object.entries(idx)) {
      try {
        const p = await sendToPipe(pipe, { cmd: 'ping' }, 800);
        if (p?.ok) alive.push({ pipe, ...meta });
      } catch {
        delete idx[pipe];
      }
    }
    saveDaemonIndex(idx);
    console.log(JSON.stringify({ ok: true, daemons: alive }, null, 2));
    return;
  }

  if (cmd === 'stop' && (flags.all || !pos[1])) {
    const idx = loadDaemonIndex();
    const stopped = [];
    for (const pipe of Object.keys(idx)) {
      try { await sendToPipe(pipe, { cmd: 'stop' }, 1000); stopped.push(pipe); } catch {}
      delete idx[pipe];
    }
    saveDaemonIndex(idx);
    console.log(JSON.stringify({ ok: true, stopped }, null, 2));
    return;
  }

  const wsUrl = await resolveBrowserWs(flags);

  if (cmd === 'list') {
    const targets = await listTargets(wsUrl, Boolean(flags.all));
    console.log(JSON.stringify({ ok: true, wsUrl, count: targets.length, targets }, null, 2));
    return;
  }

  if (cmd === 'open') {
    const url = pos[1] || 'about:blank';
    const cdp = new CdpClient();
    await cdp.connect(wsUrl);
    try {
      const { targetId } = await cdp.send('Target.createTarget', { url, background: !flags.activate });
      console.log(JSON.stringify({ ok: true, id: targetId.slice(0, 8), targetId, url, background: !flags.activate }, null, 2));
    } finally {
      cdp.close();
    }
    return;
  }

  // Target-scoped commands
  const targetPrefix = pos[1];
  if (!targetPrefix) throw new Error(`Missing <target> argument for "${cmd}". Run "cdp.mjs list" first.`);
  const targets = await listTargets(wsUrl, true);
  const target = resolveTarget(targetPrefix, targets);
  const pipe = await ensureDaemon(wsUrl, target.targetId);

  const req = { cmd, args: pos.slice(2), flags };
  if (flags.stdin) req.text = readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
  const timeoutMs = Number(flags.timeout || 25000) + 10000;
  const res = await sendToPipe(pipe, req, timeoutMs);
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
});
