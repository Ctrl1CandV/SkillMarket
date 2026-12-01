#!/usr/bin/env node
// Cross-AI software task dispatcher for Windows.
// Supports:
//   1) CLI AI Harnesses (claude, codex, pi) -> non-interactive background dispatch with safe readonly default
//   2) Desktop AI IDEs / Clients (DeepSeek Harness, ZCode, TRAE CN, Qoder CN, Antigravity, VS Code, Cursor...)
//      -> open with workspace dir, optional handoff task file, and optional Electron CDP port for cdp.mjs/agent-browser
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

if (process.platform !== 'win32') {
  console.log(JSON.stringify({ ok: false, error: 'ai-dispatch.mjs is for Windows only.' }));
  process.exit(2);
}

const LOCAL = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');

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
        if (nxt !== undefined && !nxt.startsWith('--')) {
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

function whereFirst(cmd) {
  const r = spawnSync('where.exe', [cmd], { encoding: 'utf8', timeout: 3000 });
  if (r.status !== 0 || !r.stdout) return null;
  return r.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] || null;
}

function getRunningPidsByExe(exePath) {
  const base = exePath.split(/[/\\]/).pop().replace(/\.exe$/i, '');
  const ps = `$p = Get-Process -Name '${base.replace(/'/g, "''")}' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id; ConvertTo-Json -InputObject @($p) -Compress`;
  const enc = Buffer.from(ps, 'utf16le').toString('base64');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { encoding: 'utf8', timeout: 5000 });
  if (r.status !== 0 || !r.stdout.trim()) return [];
  try { return JSON.parse(r.stdout.trim()); } catch { return []; }
}

const DESKTOP_CATALOG = [
  {
    id: 'deepseek',
    aliases: ['deepseek', 'deepseek-harness', 'dsh'],
    name: 'DeepSeek Harness',
    exes: [join(LOCAL, 'Programs', 'DeepSeek Harness', 'DeepSeek Harness.exe')],
    clis: [],
    electron: true,
    acceptsCwdArg: false,
  },
  {
    id: 'zcode',
    aliases: ['zcode'],
    name: 'ZCode',
    exes: ['D:\\Program Files\\ZCode\\ZCode.exe', join(LOCAL, 'Programs', 'ZCode', 'ZCode.exe')],
    clis: [],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'trae',
    aliases: ['trae', 'trae-cn', 'traecn'],
    name: 'TRAE CN',
    exes: [join(LOCAL, 'Programs', 'Trae CN', 'Trae CN.exe')],
    clis: [join(LOCAL, 'Programs', 'Trae CN', 'bin', 'trae-cn.cmd')],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'qoder',
    aliases: ['qoder', 'qoder-cn', 'qodercn'],
    name: 'Qoder CN',
    exes: ['D:\\Program Files\\QoderCN\\QoderCN.exe', 'C:\\Program Files\\Qoder CN IDE\\Qoder CN IDE.exe'],
    clis: ['D:\\Program Files\\QoderCN\\bin\\qoder-cn.cmd'],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'vscode',
    aliases: ['vscode', 'vs-code', 'code'],
    name: 'Visual Studio Code',
    exes: [join(LOCAL, 'Programs', 'Microsoft VS Code', 'Code.exe'), 'C:\\Program Files\\Microsoft VS Code\\Code.exe'],
    clis: [join(LOCAL, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd')],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'antigravity',
    aliases: ['antigravity', 'agy'],
    name: 'Antigravity',
    exes: [join(LOCAL, 'Programs', 'antigravity', 'Antigravity.exe')],
    clis: [],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'cursor',
    aliases: ['cursor'],
    name: 'Cursor',
    exes: [join(LOCAL, 'Programs', 'cursor', 'Cursor.exe')],
    clis: [],
    electron: true,
    acceptsCwdArg: true,
  },
  {
    id: 'windsurf',
    aliases: ['windsurf'],
    name: 'Windsurf',
    exes: [join(LOCAL, 'Programs', 'Windsurf', 'Windsurf.exe')],
    clis: [],
    electron: true,
    acceptsCwdArg: true,
  },
];

function discoverTargets() {
  const cli = {};
  for (const name of ['claude', 'codex', 'pi', 'gemini']) {
    const p = whereFirst(`${name}.cmd`) || whereFirst(`${name}.exe`) || whereFirst(name);
    if (p) cli[name] = { id: name, path: p };
  }
  const desktop = [];
  for (const item of DESKTOP_CATALOG) {
    const exe = item.exes.find(p => existsSync(p));
    if (!exe) continue;
    const cliPath = item.clis.find(p => existsSync(p)) || null;
    desktop.push({
      id: item.id,
      name: item.name,
      exe,
      cli: cliPath,
      electron: item.electron,
      acceptsCwdArg: item.acceptsCwdArg,
      runningPids: getRunningPidsByExe(exe),
    });
  }
  return { cli, desktop };
}

function readPrompt(flags) {
  if (flags.stdin) return readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
  if (flags['prompt-file']) return readFileSync(resolve(String(flags['prompt-file'])), 'utf8').replace(/^\uFEFF/, '');
  if (flags.prompt) return String(flags.prompt);
  return '';
}

function runCliAgent(targetName, flags) {
  const name = String(targetName || '').toLowerCase();
  const prompt = readPrompt(flags);
  if (!prompt.trim()) throw new Error('Missing prompt. Provide --prompt, --prompt-file, or --stdin.');

  const cwd = resolve(String(flags.cwd || process.cwd()));
  if (!existsSync(cwd)) throw new Error(`Working directory does not exist: ${cwd}`);

  const mode = String(flags.mode || 'readonly').toLowerCase();
  if (!['readonly', 'edit'].includes(mode)) throw new Error('--mode must be "readonly" or "edit".');
  const timeoutSec = Number(flags.timeout || 180);
  const startedAt = Date.now();

  const bin = whereFirst(`${name}.cmd`) || whereFirst(`${name}.exe`) || whereFirst(name);
  if (!bin) throw new Error(`CLI AI "${name}" not found in PATH.`);

  let args = [];
  let stdinPayload = null;
  let tempOutFile = null;
  let tempPromptFile = null;

  if (name === 'claude') {
    args = ['-p', '--output-format', 'json', '--no-session-persistence'];
    if (mode === 'readonly') args.push('--permission-mode', 'plan');
    else args.push('--permission-mode', 'acceptEdits');
    if (flags.model) args.push('--model', String(flags.model));
    stdinPayload = prompt;
  } else if (name === 'codex') {
    tempOutFile = join(tmpdir(), `winops-codex-out-${Date.now()}.txt`);
    args = ['exec', '--skip-git-repo-check', '-C', cwd, '-o', tempOutFile];
    if (mode === 'readonly') args.push('-s', 'read-only');
    else args.push('-s', 'workspace-write');
    if (flags.model) args.push('-m', String(flags.model));
    args.push('-');
    stdinPayload = prompt;
  } else if (name === 'pi') {
    args = ['-p', '--no-session'];
    if (mode === 'readonly') args.push('--tools', 'read,grep,find,ls');
    if (flags.provider) args.push('--provider', String(flags.provider));
    if (flags.model) args.push('--model', String(flags.model));
    tempPromptFile = join(tmpdir(), `winops-pi-prompt-${Date.now()}.md`);
    writeFileSync(tempPromptFile, prompt, 'utf8');
    args.push(`@${tempPromptFile}`, '请按所附任务文件内容执行，并直接输出结果。');
  } else {
    throw new Error(`Unsupported CLI target "${name}". Supported: claude, codex, pi.`);
  }

  if (flags['dry-run']) {
    if (tempPromptFile && existsSync(tempPromptFile)) unlinkSync(tempPromptFile);
    return { ok: true, dryRun: true, target: name, bin, cwd, mode, args, promptLength: prompt.length };
  }

  try {
    const isCmd = /\.(cmd|bat)$/i.test(bin);
    const r = isCmd
      ? spawnSync('cmd.exe', ['/d', '/c', bin, ...args], {
          cwd,
          input: stdinPayload ?? undefined,
          encoding: 'utf8',
          timeout: timeoutSec * 1000,
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
        })
      : spawnSync(bin, args, {
          cwd,
          input: stdinPayload ?? undefined,
          encoding: 'utf8',
          timeout: timeoutSec * 1000,
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
        });

    const durationMs = Date.now() - startedAt;
    const rawStdout = (r.stdout || '').trim();
    const rawStderr = (r.stderr || '').trim();

    let answer = rawStdout;
    let meta = {};
    if (name === 'claude' && rawStdout) {
      try {
        const parsed = JSON.parse(rawStdout);
        answer = parsed.result ?? rawStdout;
        meta = { sessionId: parsed.session_id, costUsd: parsed.total_cost_usd, isError: parsed.is_error };
      } catch {}
    } else if (name === 'codex' && tempOutFile && existsSync(tempOutFile)) {
      answer = readFileSync(tempOutFile, 'utf8').trim() || rawStdout;
    }

    if (flags.out && answer) {
      const outAbs = resolve(String(flags.out));
      writeFileSync(outAbs, answer, 'utf8');
      meta.savedTo = outAbs;
    }

    const timedOut = Boolean(r.error && r.error.code === 'ETIMEDOUT');
    return {
      ok: r.status === 0 && !timedOut && !meta.isError,
      target: name,
      mode,
      cwd,
      exitCode: r.status ?? (timedOut ? 124 : 1),
      timedOut,
      durationMs,
      answer,
      stderr: rawStderr ? rawStderr.slice(0, 1500) : '',
      ...meta,
    };
  } finally {
    if (tempOutFile && existsSync(tempOutFile)) try { unlinkSync(tempOutFile); } catch {}
    if (tempPromptFile && existsSync(tempPromptFile)) try { unlinkSync(tempPromptFile); } catch {}
  }
}

async function openDesktopApp(appQuery, flags) {
  const q = String(appQuery || '').toLowerCase().trim();
  if (!q) throw new Error('Usage: ai-dispatch.mjs open-app <deepseek|zcode|trae|qoder|vscode|antigravity> [options]');
  const entry = DESKTOP_CATALOG.find(d => d.id === q || d.aliases.includes(q) || d.name.toLowerCase().includes(q));
  if (!entry) throw new Error(`Unknown desktop AI app "${appQuery}". Run "ai-dispatch.mjs list" to see available apps.`);
  const exe = entry.exes.find(p => existsSync(p));
  if (!exe) throw new Error(`${entry.name} is not installed on this machine.`);

  const cwd = flags.cwd ? resolve(String(flags.cwd)) : null;
  if (cwd && !existsSync(cwd)) throw new Error(`Workspace directory does not exist: ${cwd}`);

  const prompt = readPrompt(flags);
  let taskFile = null;
  if (prompt.trim()) {
    if (flags['task-file']) {
      taskFile = resolve(String(flags['task-file']));
    } else {
      const baseDir = cwd || join(LOCAL, 'windows-ops', 'dispatch');
      const taskDir = join(baseDir, '.ai-dispatch');
      mkdirSync(taskDir, { recursive: true });
      taskFile = join(taskDir, `${entry.id}-${Date.now()}.md`);
    }
    writeFileSync(taskFile, prompt, 'utf8');
  }

  const runningPids = getRunningPidsByExe(exe);
  const cdpPort = flags['cdp-port'] ? Number(flags['cdp-port']) : null;
  const isolated = Boolean(flags['isolated-profile']);
  const launchArgs = [];

  if (cdpPort) launchArgs.push(`--remote-debugging-port=${cdpPort}`);
  if (isolated) {
    const profileDir = join(LOCAL, 'windows-ops', 'app-profiles', `${entry.id}-${cdpPort || 'iso'}`);
    mkdirSync(profileDir, { recursive: true });
    launchArgs.push(`--user-data-dir=${profileDir}`);
  }
  if (cwd && entry.acceptsCwdArg) {
    if (['vscode', 'trae', 'qoder', 'cursor', 'windsurf'].includes(entry.id)) launchArgs.push('-n', cwd);
    else launchArgs.push(cwd);
  }
  if (taskFile && ['vscode', 'trae', 'qoder', 'cursor', 'windsurf'].includes(entry.id)) {
    launchArgs.push(taskFile);
  }

  const warnings = [];
  if (cdpPort && runningPids.length > 0 && !isolated) {
    warnings.push(`${entry.name} 已在运行（PID: ${runningPids.join(', ')}）。Electron 单实例锁通常会忽略新传入的 --remote-debugging-port；如需独立可调试窗口，请加 --isolated-profile 或先关闭已有实例。`);
  }

  if (flags['dry-run']) {
    return { ok: true, dryRun: true, app: entry.name, exe, launchArgs, taskFile, runningPids, warnings };
  }

  const child = spawn(exe, launchArgs, { detached: true, stdio: 'ignore' });
  child.unref();

  let cdpReady = false;
  let targets = [];
  if (cdpPort) {
    const deadline = Date.now() + Number(flags.timeout || 15000);
    while (Date.now() < deadline) {
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        if (r.ok) {
          targets = (await r.json()).map(t => ({ id: t.id?.slice(0, 8), type: t.type, title: t.title, url: t.url }));
          cdpReady = true;
          break;
        }
      } catch {}
      await new Promise(r => setTimeout(r, 400));
    }
    if (!cdpReady) {
      warnings.push(`已启动 ${entry.name}，但 CDP 端口 ${cdpPort} 在超时内未响应（可能是单实例锁复用旧进程或该客户端禁用了调试端口）。可改用 --isolated-profile 或 agent-desktop UIA 接管。`);
    }
  }

  return {
    ok: true,
    app: entry.name,
    id: entry.id,
    exe,
    pid: child.pid,
    cwd,
    taskFile,
    cdpPort,
    cdpReady,
    targets,
    warnings,
    nextHint: cdpReady
      ? `用 node cdp.mjs list --port ${cdpPort} 或 agent-browser connect ${cdpPort} 接管界面并派发任务。`
      : `用 node win.mjs windows --app ${entry.id} 定位窗口；若需界面注入，使用 ad.mjs（UIA）操作。`,
  };
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const cmd = pos[0];
  if (!cmd || cmd === 'help' || flags.help) {
    console.log(JSON.stringify({
      ok: true,
      usage: [
        'node ai-dispatch.mjs list',
        'node ai-dispatch.mjs run <claude|codex|pi> (--prompt text | --prompt-file file | --stdin) [--cwd dir] [--model m] [--mode readonly|edit] [--timeout 180] [--out file]',
        'node ai-dispatch.mjs open-app <deepseek|zcode|trae|qoder|vscode|antigravity> [--cwd dir] [--prompt text|--prompt-file file] [--task-file path] [--cdp-port 9223] [--isolated-profile]',
      ],
    }, null, 2));
    return;
  }

  if (cmd === 'list') {
    console.log(JSON.stringify({ ok: true, ...discoverTargets() }, null, 2));
    return;
  }
  if (cmd === 'run') {
    const res = runCliAgent(pos[1], flags);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }
  if (cmd === 'open-app') {
    const res = await openDesktopApp(pos[1], flags);
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  throw new Error(`Unknown command "${cmd}". Run "node ai-dispatch.mjs help".`);
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
});
