#!/usr/bin/env node
// Cross-AI software task dispatcher for Windows.
// Supports:
//   1) CLI AI Harnesses (claude, codex, pi) -> non-interactive background dispatch with safe readonly default
//   2) Desktop AI IDEs / Clients (DeepSeek Harness, ZCode, TRAE CN, Qoder CN, Antigravity, VS Code, Cursor...)
//      -> open with workspace dir, optional handoff task file, and optional Electron CDP port for cdp.mjs/agent-browser
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DESKTOP_APPS, desktopCli, findApp, findCli, overrideKey, readInstallInventory } from './application-discovery.mjs';
import { LOCAL, assertPortFree, listenerPids, parsePort, runPowerShell, runWindows, startWindows } from './windows-process.mjs';

if (process.platform !== 'win32') {
  console.log(JSON.stringify({ ok: false, error: 'ai-dispatch.mjs is for Windows only.' }));
  process.exit(2);
}

const CLI_TARGETS = ['claude', 'codex', 'pi'];
const APP_IDS = DESKTOP_APPS.map(app => app.id).join('|');

function timeoutSeconds(value, fallback) {
  const seconds = Number(value ?? fallback);
  if (typeof value === 'boolean' || !Number.isFinite(seconds) || seconds <= 0 || seconds * 1000 > 2 ** 31 - 1) {
    throw new Error('--timeout must be a positive number of seconds (up to 2147483).');
  }
  return seconds;
}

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

function getRunningPidsByExe(exePath) {
  const base = exePath.split(/[/\\]/).pop().replace(/\.exe$/i, '');
  const ps = `$p = Get-Process -Name '${base.replace(/'/g, "''")}' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id; ConvertTo-Json -InputObject @($p) -Compress`;
  const r = runPowerShell(ps, { timeout: 5000 });
  if (r.status !== 0 || !r.stdout.trim()) return [];
  try { return JSON.parse(r.stdout.trim()); } catch { return []; }
}

function discoverTargets() {
  const cli = {};
  for (const name of [...CLI_TARGETS, 'gemini']) {
    const p = findCli(name);
    if (p) cli[name] = { id: name, path: p, supportsRun: CLI_TARGETS.includes(name) };
  }
  const inventory = readInstallInventory();
  const desktop = [];
  for (const item of DESKTOP_APPS) {
    const found = findApp(item, inventory);
    if (!found) continue;
    desktop.push({
      id: item.id, name: item.name, ...found, cli: desktopCli(item, found.exe), electron: true,
      acceptsCwdArg: item.acceptsCwdArg, runningPids: getRunningPidsByExe(found.exe),
    });
  }
  return { cli, desktop, warnings: inventory.warning ? [inventory.warning] : [] };
}

function readPrompt(flags) {
  if (flags.stdin) return readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
  if (flags['prompt-file']) return readFileSync(resolve(String(flags['prompt-file'])), 'utf8').replace(/^\uFEFF/, '');
  if (flags.prompt) return String(flags.prompt);
  return '';
}

async function runCliAgent(targetName, flags) {
  const name = String(targetName || '').toLowerCase();
  if (!CLI_TARGETS.includes(name)) throw new Error(`Unsupported CLI target "${name}". Supported: ${CLI_TARGETS.join(', ')}.`);
  const prompt = readPrompt(flags);
  if (!prompt.trim()) throw new Error('Missing prompt. Provide --prompt, --prompt-file, or --stdin.');

  const cwd = resolve(String(flags.cwd || process.cwd()));
  if (!existsSync(cwd)) throw new Error(`Working directory does not exist: ${cwd}`);

  const mode = String(flags.mode || 'readonly').toLowerCase();
  if (!['readonly', 'edit'].includes(mode)) throw new Error('--mode must be "readonly" or "edit".');
  const timeoutSec = timeoutSeconds(flags.timeout, 180);
  const startedAt = Date.now();

  const bin = findCli(name);
  if (!bin) throw new Error(`CLI AI "${name}" is not installed or was not found. Set ${overrideKey(name)} to its executable.`);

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
    args.push(`@${tempPromptFile}`, '请按所附任务文件内容执行，并直接输出结果。');
  }

  if (flags['dry-run']) {
    return { ok: true, dryRun: true, target: name, bin, cwd, mode, args, timeoutSec, promptLength: prompt.length };
  }

  try {
    if (tempPromptFile) writeFileSync(tempPromptFile, prompt, 'utf8', { flag: 'wx' });
    const r = await runWindows(bin, args, { cwd, input: stdinPayload ?? undefined, timeout: timeoutSec * 1000 });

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

    const timedOut = Boolean(r.failure?.startsWith('ETIMEDOUT'));
    return {
      ok: r.status === 0 && !r.failure && !meta.isError,
      target: name,
      mode,
      cwd,
      exitCode: timedOut ? 124 : r.status ?? 1,
      timedOut,
      ...(r.failure && { failure: r.failure }),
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
  if (!q) throw new Error(`Usage: ai-dispatch.mjs open-app <${APP_IDS}> [options]`);
  const entry = DESKTOP_APPS.find(d => d.id === q || d.aliases.includes(q) || d.name.toLowerCase().includes(q));
  if (!entry) throw new Error(`Unknown desktop AI app "${appQuery}". Run "ai-dispatch.mjs list" to see available apps.`);
  const inventory = readInstallInventory();
  const found = findApp(entry, inventory);
  if (!found) throw new Error(`${entry.name} is not installed or was not found. Set ${overrideKey(entry.id)} to its executable.${inventory.warning ? ` ${inventory.warning}` : ''}`);
  const { exe } = found;
  const timeoutSec = timeoutSeconds(flags.timeout, 15);
  const cdpPort = flags['cdp-port'] === undefined ? null : parsePort(flags['cdp-port']);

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
      taskFile = join(taskDir, `${entry.id}-${Date.now()}.md`);
    }
  }

  const runningPids = getRunningPidsByExe(exe);
  const isolated = Boolean(flags['isolated-profile']);
  const profileDir = isolated ? join(LOCAL, 'windows-ops', 'app-profiles', `${entry.id}-${cdpPort || 'iso'}`) : null;
  const launchArgs = [];

  if (cdpPort) launchArgs.push(`--remote-debugging-port=${cdpPort}`);
  if (profileDir) launchArgs.push(`--user-data-dir=${profileDir}`);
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
    return { ok: true, dryRun: true, app: entry.name, exe, launchArgs, taskFile, profileDir, cdpPort, timeoutSec, runningPids, warnings };
  }

  if (cdpPort) await assertPortFree(cdpPort);
  if (taskFile) {
    if (!flags['task-file']) mkdirSync(dirname(taskFile), { recursive: true });
    writeFileSync(taskFile, prompt, 'utf8');
  }
  if (profileDir) mkdirSync(profileDir, { recursive: true });
  const child = startWindows(exe, launchArgs, { detached: true, stdio: 'ignore', windowsHide: false });
  await once(child, 'spawn');
  child.unref();

  let cdpReady = false;
  let targets = [];
  if (cdpPort) {
    const deadline = Date.now() + timeoutSec * 1000;
    while (Date.now() < deadline) {
      const owners = listenerPids(cdpPort);
      if (owners.length && !owners.includes(child.pid)) {
        throw new Error(`TCP port ${cdpPort} was taken by PID ${owners.join(', ')} during launch of ${entry.name}.`);
      }
      if (child.exitCode !== null) break;
      if (owners.includes(child.pid)) {
        try {
          const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, {
            signal: AbortSignal.timeout(Math.max(1, Math.min(1000, Math.ceil(deadline - Date.now())))),
          });
          if (r.ok && listenerPids(cdpPort).includes(child.pid)) {
            targets = (await r.json()).map(t => ({ id: t.id?.slice(0, 8), type: t.type, title: t.title, url: t.url }));
            cdpReady = true;
            break;
          }
        } catch {}
      }
      await new Promise(r => setTimeout(r, Math.min(400, Math.max(0, deadline - Date.now()))));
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
        'node ai-dispatch.mjs run <claude|codex|pi> (--prompt text | --prompt-file file | --stdin) [--cwd dir] [--model m] [--provider p (pi)] [--mode readonly|edit] [--timeout 180] [--out file] [--dry-run]',
        `node ai-dispatch.mjs open-app <${APP_IDS}> [--cwd dir] [--prompt text|--prompt-file file|--stdin] [--task-file path] [--cdp-port 9223] [--isolated-profile] [--timeout 15] [--dry-run]`,
      ],
      notes: ['--timeout is in seconds (CLI runtime or wait for desktop CDP).', '--dry-run shows the plan without launching or writing files.'],
    }, null, 2));
    return;
  }

  if (cmd === 'list') {
    console.log(JSON.stringify({ ok: true, ...discoverTargets() }, null, 2));
    return;
  }
  if (cmd === 'run') {
    const res = await runCliAgent(pos[1], flags);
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
