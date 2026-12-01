#!/usr/bin/env node
// Environment preflight for windows-ops.
// Outputs a single UTF-8 JSON report describing browsers, CDP status, automation engines,
// Office/WPS COM ProgIDs, installed CLI/desktop AI tools, and PATH shadowing warnings.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir, hostname, release } from 'node:os';
import { join, resolve } from 'node:path';

if (process.platform !== 'win32') {
  console.log(JSON.stringify({ ok: false, error: 'windows-ops preflight is Windows only.' }, null, 2));
  process.exit(2);
}

const LOCAL = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
const APPDATA = process.env.APPDATA || join(homedir(), 'AppData', 'Roaming');
const PF = process.env.ProgramFiles || 'C:\\Program Files';
const PF86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

function runPS(script, timeout = 10000) {
  const full = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $OutputEncoding=[Text.Encoding]::UTF8; ${script}`;
  const enc = Buffer.from(full, 'utf16le').toString('base64');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], {
    encoding: 'utf8',
    timeout,
  });
  return { status: r.status ?? 1, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
}

function whereFirst(cmd) {
  const r = spawnSync('where.exe', [cmd], { encoding: 'utf8', timeout: 3000 });
  if (r.status !== 0 || !r.stdout) return null;
  const lines = r.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return lines[0] || null;
}

function firstExisting(paths) {
  for (const p of paths) {
    if (p && existsSync(p)) return p;
  }
  return null;
}

async function probeCdpPort(port) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1200);
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: ctrl.signal });
    clearTimeout(t);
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
$ErrorActionPreference = 'SilentlyContinue'
$sh = New-Object -ComObject WScript.Shell
$roots = @("$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs", "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs")
$aiRegex = '(Antigravity|DeepSeek|Qoder|TRAE|TraeCode|ZCode|Visual Studio Code|Cursor|Windsurf|Claude|ChatGPT|Codex|Cherry|Chatbox|Doubao|豆包|Kimi|元宝|Obsidian|Notion)'
$shortcuts = @()
foreach ($r in $roots) {
  if (Test-Path $r) {
    Get-ChildItem -Path $r -Recurse -Filter '*.lnk' | Where-Object { $_.BaseName -match $aiRegex -and $_.BaseName -notmatch '卸载|Uninstall|Installer' } | ForEach-Object {
      $sc = $sh.CreateShortcut($_.FullName)
      if ($sc.TargetPath -and (Test-Path $sc.TargetPath)) {
        $dir = Split-Path $sc.TargetPath -Parent
        $isElectron = (Test-Path (Join-Path $dir 'resources.pak')) -or (Test-Path (Join-Path $dir 'chrome_100_percent.pak')) -or (Test-Path (Join-Path $dir 'resources\\app.asar')) -or [bool](Get-ChildItem $dir -Depth 2 -Filter 'chrome_100_percent.pak')
        $shortcuts += [PSCustomObject]@{ name = $_.BaseName; exe = $sc.TargetPath; electron = [bool]$isElectron }
      }
    }
  }
}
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
  shortcuts = $shortcuts
  procs = $procs
  com = $com
  codeCommand = $codeCmd
}
$out | ConvertTo-Json -Depth 5 -Compress
`;
  const res = runPS(ps, 12000);
  if (res.status !== 0 || !res.stdout) return { ps51: null, shortcuts: [], procs: {}, com: {}, codeCommand: null, err: res.stderr };
  try {
    return JSON.parse(res.stdout);
  } catch (e) {
    return { ps51: null, shortcuts: [], procs: {}, com: {}, codeCommand: null, err: String(e) };
  }
}

function getVersion(cmd, args = ['--version']) {
  const isCmd = /\.(cmd|bat)$/i.test(cmd);
  const r = isCmd
    ? spawnSync('cmd.exe', ['/d', '/c', cmd, ...args], { encoding: 'utf8', timeout: 5000, windowsHide: true })
    : spawnSync(cmd, args, { encoding: 'utf8', timeout: 5000, windowsHide: true });
  if (r.status !== 0) return null;
  return (r.stdout || r.stderr || '').trim().split(/\r?\n/)[0] || null;
}

async function main() {
  const sys = detectDesktopAndCom();
  const procs = sys.procs || {};
  const pidsOf = (exePath) => {
    if (!exePath) return [];
    const base = exePath.split(/[/\\]/).pop().replace(/\.exe$/i, '').toLowerCase();
    return procs[base] || [];
  };

  // Browsers
  const browserDefs = [
    {
      id: 'chrome',
      name: 'Google Chrome',
      exe: firstExisting([
        join(PF, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        join(PF86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        join(LOCAL, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ]),
      userDataRel: 'Google\\Chrome',
      procName: 'chrome',
    },
    {
      id: 'edge',
      name: 'Microsoft Edge',
      exe: firstExisting([
        join(PF86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        join(PF, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ]),
      userDataRel: 'Microsoft\\Edge',
      procName: 'msedge',
    },
    {
      id: 'brave',
      name: 'Brave',
      exe: firstExisting([
        join(PF, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
        join(LOCAL, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      ]),
      userDataRel: 'BraveSoftware\\Brave-Browser',
      procName: 'brave',
    },
  ];

  const browsers = [];
  for (const b of browserDefs) {
    if (!b.exe) continue;
    const portInfo = readDevToolsActivePort(b.userDataRel);
    browsers.push({
      id: b.id,
      name: b.name,
      exe: b.exe,
      runningPids: procs[b.procName] || [],
      devToolsActivePort: portInfo,
    });
  }

  // Probe common local CDP ports
  const probedPorts = [];
  const candidatePorts = new Set([9222, 9223, 9224, 9225]);
  for (const b of browsers) {
    if (b.devToolsActivePort?.port) candidatePorts.add(b.devToolsActivePort.port);
  }
  for (const p of candidatePorts) {
    const hit = await probeCdpPort(p);
    if (hit) probedPorts.push(hit);
  }

  // Automation engines
  const adVersion = '1.3.1';
  const adExe = process.env.WINOPS_AGENT_DESKTOP || join(LOCAL, 'agent-desktop', adVersion, 'bin', 'agent-desktop.exe');
  const abCmd = whereFirst('agent-browser.cmd') || whereFirst('agent-browser');
  const pwCliCmd = whereFirst('playwright-cli.cmd') || whereFirst('playwright-cli');
  const cdtCliCmd = whereFirst('chrome-devtools.cmd') || whereFirst('chrome-devtools');

  const engines = {
    cdpBuiltIn: { ready: Number(process.versions.node.split('.')[0]) >= 22, nodeVersion: process.version },
    agentBrowser: { installed: Boolean(abCmd), path: abCmd, version: abCmd ? getVersion(abCmd) : null },
    playwrightCli: { installed: Boolean(pwCliCmd), path: pwCliCmd },
    chromeDevtoolsCli: { installed: Boolean(cdtCliCmd), path: cdtCliCmd },
    agentDesktop: { installed: existsSync(adExe), expectedPath: adExe, pinnedVersion: adVersion },
  };

  // CLI AI tools
  const cliNames = ['claude', 'codex', 'pi', 'gemini', 'aider'];
  const cliAi = {};
  for (const name of cliNames) {
    const p = whereFirst(`${name}.cmd`) || whereFirst(`${name}.exe`) || whereFirst(name);
    if (p) cliAi[name] = { installed: true, path: p };
  }

  // Desktop AI apps (deduplicate by exe)
  const seenExe = new Set();
  const desktopAi = [];
  const knownFallback = [
    { name: 'Qoder CN', exe: 'D:\\Program Files\\QoderCN\\QoderCN.exe', cli: 'D:\\Program Files\\QoderCN\\bin\\qoder-cn.cmd', electron: true },
    { name: 'Visual Studio Code', exe: join(LOCAL, 'Programs', 'Microsoft VS Code', 'Code.exe'), cli: join(LOCAL, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd'), electron: true },
    { name: 'TRAE CN', exe: join(LOCAL, 'Programs', 'Trae CN', 'Trae CN.exe'), cli: join(LOCAL, 'Programs', 'Trae CN', 'bin', 'trae-cn.cmd'), electron: true },
    { name: 'ZCode', exe: 'D:\\Program Files\\ZCode\\ZCode.exe', cli: null, electron: true },
    { name: 'DeepSeek Harness', exe: join(LOCAL, 'Programs', 'DeepSeek Harness', 'DeepSeek Harness.exe'), cli: null, electron: true },
    { name: 'Antigravity', exe: join(LOCAL, 'Programs', 'antigravity', 'Antigravity.exe'), cli: null, electron: true },
  ];
  for (const item of [...knownFallback, ...(sys.shortcuts || [])]) {
    if (!item.exe || !existsSync(item.exe)) continue;
    const key = resolve(item.exe).toLowerCase();
    if (seenExe.has(key)) continue;
    seenExe.add(key);
    desktopAi.push({
      name: item.name,
      exe: item.exe,
      cli: item.cli && existsSync(item.cli) ? item.cli : null,
      electron: Boolean(item.electron),
      runningPids: pidsOf(item.exe),
    });
  }

  // Warnings
  const warnings = [];
  if (sys.codeCommand && !sys.codeCommand.toLowerCase().includes('microsoft vs code')) {
    warnings.push(`PATH 中的 'code' 指向 ${sys.codeCommand}，不是 Microsoft VS Code；打开 VS Code 请用全路径。`);
  }
  if (!browsers.some(b => b.devToolsActivePort) && probedPorts.length === 0) {
    warnings.push('当前未检测到已开启远程调试的 Chrome/Edge（DevToolsActivePort 或 9222–9225 端口）。操控已登录浏览器前，需在 chrome://inspect/#remote-debugging 开启远程调试，或用 cdp.mjs launch-browser 启动调试实例。');
  }
  if (!engines.agentDesktop.installed) {
    warnings.push(`agent-desktop ${adVersion} 未安装（仅原生非 Electron 桌面 UIA 操作需要；命令行、CDP、COM 和 CLI AI 派单不受影响）。`);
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
      python: whereFirst('python.exe'),
      winget: whereFirst('winget.exe'),
    },
    browsers,
    activeCdpPorts: probedPorts,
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
