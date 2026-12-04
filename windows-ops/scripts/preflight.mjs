#!/usr/bin/env node
// Environment preflight for windows-ops.
// Outputs a single UTF-8 JSON report describing browsers, CDP status, automation engines,
// Office/WPS COM ProgIDs, installed CLI/desktop AI tools, and PATH shadowing warnings.
import { existsSync, readFileSync } from 'node:fs';
import { hostname, release } from 'node:os';
import { join, resolve } from 'node:path';
import { BROWSERS, DESKTOP_APPS, desktopCli, findApp, findCli, findPython, readInstallInventory, whereFirst } from './application-discovery.mjs';
import { AGENT_DESKTOP_VERSION, LOCAL, agentDesktopPath, runPowerShell, runWindows } from './windows-process.mjs';

if (process.platform !== 'win32') {
  console.log(JSON.stringify({ ok: false, error: 'windows-ops preflight is Windows only.' }, null, 2));
  process.exit(2);
}

const browserProfiles = { chrome: 'Google\\Chrome', edge: 'Microsoft\\Edge', brave: 'BraveSoftware\\Brave-Browser' };

async function probeCdpPort(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1200) });
    if (!res.ok) return null;
    const data = await res.json();
    return { port, browser: data.Browser || null, wsUrl: data.webSocketDebuggerUrl || null };
  } catch {
    return null;
  }
}

function readDevToolsActivePort(relBase) {
  const cands = [
    join(LOCAL, relBase, 'User Data', 'DevToolsActivePort'),
    join(LOCAL, relBase, 'User Data', 'Default', 'DevToolsActivePort'),
  ];
  for (const file of cands) {
    if (!existsSync(file)) continue;
    try {
      const lines = readFileSync(file, 'utf8').trim().split(/\r?\n/);
      const port = Number(lines[0]);
      const wsPath = (lines[1] || '').trim();
      if (Number.isInteger(port) && port > 0 && wsPath) {
        return { file, port, wsUrl: `ws://127.0.0.1:${port}${wsPath}` };
      }
    } catch {}
  }
  return null;
}

function detectDesktopAndCom() {
  const ps = `
$procs = @{}
Get-Process | ForEach-Object {
  $n = $_.ProcessName.ToLower()
  if (-not $procs.ContainsKey($n)) { $procs[$n] = @() }
  $procs[$n] += $_.Id
}
$progIds = @('KET.Application','KWPS.Application','KWPP.Application','Excel.Application','Word.Application','PowerPoint.Application','Outlook.Application')
$com = @{}
foreach ($id in $progIds) {
  $com[$id] = [bool](Test-Path "Registry::HKEY_CLASSES_ROOT\\$id")
}
$codeCmd = (Get-Command code -ErrorAction SilentlyContinue).Source
$out = [PSCustomObject]@{
  ps51 = $PSVersionTable.PSVersion.ToString()
  procs = $procs
  com = $com
  codeCommand = $codeCmd
}
$out | ConvertTo-Json -Depth 5 -Compress
`;
  const res = runPowerShell(ps, { timeout: 12000 });
  try {
    if (res.error || res.status !== 0) throw new Error(res.error?.message || res.stderr?.trim() || `exit ${res.status}`);
    return JSON.parse(res.stdout);
  } catch (err) {
    return { ps51: null, warning: `PowerShell 系统探测失败：${err.message}` };
  }
}

async function getVersion(cmd) {
  try {
    const r = await runWindows(cmd, ['--version']);
    if (r.status !== 0 || r.failure) return null;
    return (r.stdout || r.stderr || '').trim().split(/\r?\n/)[0] || null;
  } catch { return null; }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('help') || args.includes('--help')) {
    console.log(JSON.stringify({ ok: true, usage: 'node preflight.mjs [--no-cdp-probe]', notes: 'Use --no-cdp-probe to inventory installed browsers without checking debug endpoints. Connect to a signed-in browser only with permission.' }));
    return;
  }
  const probe = !args.includes('--no-cdp-probe');
  const sys = detectDesktopAndCom();
  const inventory = readInstallInventory();
  const procs = sys.procs || {};
  const pidsOf = (exePath) => {
    if (!exePath) return [];
    const base = exePath.split(/[/\\]/).pop().replace(/\.exe$/i, '').toLowerCase();
    return procs[base] || [];
  };

  const browsers = [];
  for (const b of BROWSERS) {
    const found = findApp(b, inventory);
    if (!found) continue;
    browsers.push({
      id: b.id, name: b.name, ...found, runningPids: pidsOf(found.exe),
      devToolsActivePort: probe ? readDevToolsActivePort(browserProfiles[b.id]) : null,
    });
  }

  // Probe common local CDP ports
  const probedPorts = [];
  const candidatePorts = new Set([9222, 9223, 9224, 9225]);
  for (const b of browsers) {
    if (b.devToolsActivePort?.port) candidatePorts.add(b.devToolsActivePort.port);
  }
  for (const p of probe ? candidatePorts : []) {
    const hit = await probeCdpPort(p);
    if (hit) probedPorts.push(hit);
  }

  // Automation engines
  const abCmd = findCli('agent-browser', ['agent-browser.cmd', 'agent-browser.exe', 'agent-browser.bat']);
  const pwCliCmd = whereFirst('playwright-cli.cmd') || whereFirst('playwright-cli');
  const cdtCliCmd = whereFirst('chrome-devtools.cmd') || whereFirst('chrome-devtools');

  const engines = {
    cdpBuiltIn: { ready: Number(process.versions.node.split('.')[0]) >= 22, nodeVersion: process.version },
    agentBrowser: { installed: Boolean(abCmd), path: abCmd, version: abCmd ? await getVersion(abCmd) : null },
    playwrightCli: { installed: Boolean(pwCliCmd), path: pwCliCmd },
    chromeDevtoolsCli: { installed: Boolean(cdtCliCmd), path: cdtCliCmd },
    agentDesktop: { installed: existsSync(agentDesktopPath), expectedPath: agentDesktopPath, pinnedVersion: AGENT_DESKTOP_VERSION },
  };

  // CLI AI tools
  const cliNames = ['claude', 'codex', 'pi', 'gemini', 'aider'];
  const cliAi = {};
  for (const name of cliNames) {
    const p = findCli(name);
    if (p) cliAi[name] = { installed: true, path: p };
  }

  // Desktop AI apps (deduplicate by exe)
  const seenExe = new Set();
  const desktopAi = [];
  const knownApps = DESKTOP_APPS.flatMap(app => {
    const found = findApp(app, inventory);
    return found ? [{ id: app.id, name: app.name, ...found, cli: desktopCli(app, found.exe), electron: true }] : [];
  });
  const otherApps = inventory.shortcuts.filter(s => /Claude|ChatGPT|Codex|Cherry|Chatbox|Doubao|豆包|Kimi|元宝|Obsidian|Notion/i.test(s.name));
  for (const item of [...knownApps, ...otherApps]) {
    if (!item.exe || !existsSync(item.exe)) continue;
    const key = resolve(item.exe).toLowerCase();
    if (seenExe.has(key)) continue;
    seenExe.add(key);
    desktopAi.push({
      ...item,
      source: item.source || 'Start Menu',
      cli: item.cli || null,
      electron: item.electron ?? ['resources.pak', 'chrome_100_percent.pak', 'resources/app.asar']
        .some(p => existsSync(resolve(item.exe, '..', p))),
      runningPids: pidsOf(item.exe),
    });
  }

  // Warnings
  const warnings = [sys.warning, inventory.warning].filter(Boolean);
  const python = findPython();
  if (!python) warnings.push('未安装 Python，或 PATH 中找不到实际的 python.exe（已跳过 WindowsApps 占位程序）。');
  if (sys.codeCommand && !sys.codeCommand.toLowerCase().includes('microsoft vs code')) {
    warnings.push(`PATH 中的 'code' 指向 ${sys.codeCommand}，不是 Microsoft VS Code；打开 VS Code 请用全路径。`);
  }
  if (probe && !browsers.some(b => b.devToolsActivePort) && probedPorts.length === 0) {
    warnings.push('当前未检测到已开启远程调试的 Chrome/Edge（DevToolsActivePort 或 9222–9225 端口）。操控已登录浏览器前，需在 chrome://inspect/#remote-debugging 开启远程调试，或用 cdp.mjs launch-browser 启动调试实例。');
  }
  if (!engines.agentDesktop.installed) {
    warnings.push(`agent-desktop ${AGENT_DESKTOP_VERSION} 未安装（仅原生非 Electron 桌面 UIA 操作需要；命令行、CDP、COM 和 CLI AI 派单不受影响）。`);
  }

  const report = {
    ok: true,
    timestamp: new Date().toISOString(),
    host: {
      hostname: hostname(),
      osRelease: release(),
      node: process.version,
      powershell51: sys.ps51,
      pwsh: whereFirst('pwsh.exe'),
      python,
      winget: whereFirst('winget.exe'),
    },
    browsers,
    activeCdpPorts: probedPorts,
    cdpProbeSkipped: !probe,
    engines,
    officeCom: sys.com || {},
    aiTools: { cli: cliAi, desktop: desktopAi },
    warnings,
  };
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
});
