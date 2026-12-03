// From the repository root: node maintenance/windows-ops/evals/regression-0.2.1.mjs <scratch-dir> [--browser]
// The optional browser test uses only a new headless Chrome profile and port 9334.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { DESKTOP_APPS, findApp, findPython, readShortcutTarget, whereFirst } from '../../../windows-ops/scripts/application-discovery.mjs';
import { cleanTimedOutComProcess, comProcessSetup } from '../../../windows-ops/scripts/com-process.mjs';
import { assertPortFree, killProcessTree, listenerPids, runPowerShell, runWindows } from '../../../windows-ops/scripts/windows-process.mjs';

if (process.platform !== 'win32' || !process.argv[2]) throw new Error('Pass a Windows scratch directory.');
const scripts = fileURLToPath(new URL('../../../windows-ops/scripts/', import.meta.url));
const scratch = resolve(process.argv[2]);
mkdirSync(scratch, { recursive: true });
const root = mkdtempSync(join(scratch, 'regression-'));
const spaced = join(root, 'dir with spaces');
const env = { ...process.env, LOCALAPPDATA: join(root, 'local'), TEMP: root, TMP: root, WINOPS_TEST_NODE: process.execPath };
mkdirSync(spaced);
const node = (script, args, options = {}) => runWindows(process.execPath, [join(scripts, script), ...args], { env, cwd: spaced, timeout: 45000, ...options });
const json = r => { assert.equal(r.status, 0, r.stderr || r.stdout || r.failure); return JSON.parse(r.stdout); };
const failure = (r, pattern) => { assert.notEqual(r.status, 0); assert.match(r.stderr || r.stdout, pattern); };
const batch = (name, line) => {
  const file = join(spaced, name);
  writeFileSync(file, `@echo off\r\n${line}\r\n`);
  return file;
};
const psLiteral = value => `'${value.replaceAll("'", "''")}'`;
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code !== 'ESRCH'; } };
const gone = async pid => {
  for (let i = 0; i < 50 && alive(pid); i++) await sleep(100);
  assert.equal(alive(pid), false, `PID ${pid} still running`);
};

try {
  const dump = join(spaced, 'dump.mjs');
  writeFileSync(dump, 'for (const arg of process.argv.slice(2)) console.log(JSON.stringify(arg));');
  const args = [spaced, 'a&b', 'quote " and spaces', '%PATH%', '中文', '! ^ | < > ( ) [ ] ; , =', 'end\\', '',
    'a" & echo RAN>extra-command.txt & rem "'];
  for (const extension of ['cmd', 'bat']) {
    const fake = batch(`fake tool.${extension}`, '"%WINOPS_TEST_NODE%" "%~dp0dump.mjs" %*');
    const r = await runWindows(fake, args, { env, cwd: spaced });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line)), args);
  }
  const native = await runWindows(process.execPath, [dump, ...args], { env, cwd: spaced });
  assert.deepEqual(native.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line)), args);
  assert.equal(existsSync(join(spaced, 'extra-command.txt')), false);
  await assert.rejects(runWindows(join(spaced, 'fake tool.cmd'), ['bad\nline'], { env, cwd: spaced }), /line breaks/);
  const fakeCodex = await node('ai-dispatch.mjs', ['run', 'codex', '--cwd', spaced, '--prompt', 'test only', '--model', 'm "&%PATH%中文'], {
    env: { ...env, WINOPS_APP_CODEX: join(spaced, 'fake tool.cmd') },
  });
  const received = json(fakeCodex).answer.split(/\r?\n/).map(line => JSON.parse(line));
  assert.equal(received[received.indexOf('-C') + 1], spaced);
  assert.equal(received[received.indexOf('-m') + 1], 'm "&%PATH%中文');
  console.log('PASS .exe/.cmd/.bat: 9 exact arguments; no extra command; fake Codex received exact -C and -m');

  const help = json(await node('ai-dispatch.mjs', ['help']));
  for (const flag of ['--dry-run', '--timeout', 'cursor', 'windsurf', 'seconds']) assert.ok(JSON.stringify(help).includes(flag));
  const cliEnv = { ...env, WINOPS_APP_PI: join(spaced, 'fake tool.cmd'), WINOPS_APP_VSCODE: process.execPath };
  const cliPlan = json(await node('ai-dispatch.mjs', ['run', 'pi', '--cwd', spaced, '--prompt', 'test only', '--dry-run'], { env: cliEnv }));
  assert.equal(cliPlan.timeoutSec, 180);
  assert.equal(existsSync(cliPlan.args.find(arg => arg.startsWith('@')).slice(1)), false);
  const targetFile = join(spaced, 'existing task.md');
  writeFileSync(targetFile, 'original');
  for (const tail of [[], ['--task-file', targetFile]]) {
    const plan = json(await node('ai-dispatch.mjs', ['open-app', 'vscode', '--cwd', spaced, '--prompt', 'test only', '--cdp-port', '9334', '--isolated-profile', '--dry-run', ...tail], { env: cliEnv }));
    assert.equal(plan.timeoutSec, 15);
    assert.equal(plan.exe, process.execPath);
    assert.equal(existsSync(plan.profileDir), false);
    assert.equal(existsSync(join(spaced, '.ai-dispatch')), false);
    if (tail.length) assert.equal(readFileSync(targetFile, 'utf8'), 'original');
  }
  assert.equal(existsSync(env.LOCALAPPDATA), false);
  failure(await node('ai-dispatch.mjs', ['run', 'pi', '--prompt', 'test only', '--timeout', 'invalid', '--dry-run'], { env: cliEnv }), /seconds/);
  console.log('PASS CLI and desktop dry-run: seconds, no prompt/profile writes, explicit task file unchanged');

  const pre = json(await node('preflight.mjs', ['--no-cdp-probe'], { env: { ...process.env, TMP: root, TEMP: root } }));
  assert.equal(pre.cdpProbeSkipped, true);
  assert.equal(pre.activeCdpPorts.length, 0);
  assert.ok(pre.host.powershell51);
  assert.ok(!/WindowsApps/i.test(pre.host.python));
  assert.equal(findPython(['C:\\WindowsApps\\python.exe', 'C:\\Python\\python.exe']), 'C:\\Python\\python.exe');
  assert.equal(findPython(['C:\\WindowsApps\\python.exe']), null);
  console.log('Preflight:', pre.browsers.map(b => `${b.id} (${b.source})`).join(', '), 'AI CLI:', Object.keys(pre.aiTools.cli).join(', '),
    'VS Code:', pre.aiTools.desktop.find(app => app.id === 'vscode')?.source, 'agent-browser:', pre.engines.agentBrowser.version);

  // Synthetic catalog sources; do not change the registry or Start Menu.
  const exe = join(spaced, 'Code.exe');
  writeFileSync(exe, 'fake');
  const vscode = DESKTOP_APPS.find(app => app.id === 'vscode');
  const fixture = { registryPaths: [], uninstall: [{ name: 'Microsoft Visual Studio Code (User)', root: spaced }], shortcuts: [{ name: 'Visual Studio Code', exe }] };
  assert.equal(findApp(vscode, fixture).source, 'Uninstall');
  assert.equal(findApp(vscode, { ...fixture, uninstall: [] }).source, 'Start Menu');
  assert.equal(findApp(vscode, { ...fixture, registryPaths: [{ name: 'Code.exe', path: exe }] }).source, 'App Paths');
  const shortcut = join(root, 'VS Code temp.lnk');
  const unicodeDir = join(spaced, '中文');
  mkdirSync(unicodeDir);
  const linked = join(unicodeDir, 'Code.exe');
  copyFileSync(exe, linked);
  const makeLink = `$s=New-Object -ComObject WScript.Shell; $l=$s.CreateShortcut(${psLiteral(shortcut)}); $l.TargetPath=${psLiteral(linked)}; $l.Save()`;
  const linkResult = await runWindows(whereFirst('powershell.exe'), [
    '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(makeLink, 'utf16le').toString('base64'),
  ], { env: { ...env, LOCALAPPDATA: join(root, 'shortcut-fixture-only') }, cwd: root });
  assert.equal(linkResult.status, 0, linkResult.stderr);
  assert.equal(readShortcutTarget(shortcut, 936), linked);
  const fakePs = join(root, 'powershell.exe');
  copyFileSync(process.execPath, fakePs);
  const degraded = json(await node('preflight.mjs', ['--no-cdp-probe'], {
    cwd: root, env: { ...env, PATH: `${root};${process.env.PATH}` },
  }));
  assert.equal(degraded.host.powershell51, null);
  assert.ok(degraded.warnings.some(w => w.includes('PowerShell 系统探测失败')));
  rmSync(fakePs);
  assert.match((await node('ad.mjs', ['--install-help'])).stderr, new RegExp(pre.engines.agentDesktop.pinnedVersion.replaceAll('.', '\\.')));
  console.log('PASS preflight: precedence and real shortcut fixtures, WindowsApps fallback, PowerShell failure warning, shared agent-desktop version');

  const sleeper = join(spaced, 'sleep.mjs');
  writeFileSync(sleeper, `import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' });
writeFileSync('tree.json', JSON.stringify([process.pid, child.pid]));
setInterval(()=>{},1000);`);
  const fakeCli = batch('fake cli.cmd', '"%WINOPS_TEST_NODE%" "%~dp0sleep.mjs" %*');
  const tree = join(spaced, 'tree.json');
  try {
    const timeout = await node('ai-dispatch.mjs', ['run', 'claude', '--cwd', spaced, '--prompt', 'test only', '--timeout', '2'], {
      env: { ...env, WINOPS_APP_CLAUDE: fakeCli },
    });
    assert.notEqual(timeout.status, 0);
    const timedOut = JSON.parse(timeout.stdout);
    assert.equal(timedOut.timedOut, true);
    assert.equal(timedOut.exitCode, 124);
    assert.equal(timedOut.failure, 'ETIMEDOUT');
    for (const pid of JSON.parse(readFileSync(tree, 'utf8'))) await gone(pid);
  } finally {
    if (existsSync(tree)) for (const pid of JSON.parse(readFileSync(tree, 'utf8'))) if (alive(pid)) killProcessTree(pid);
  }

  const unrelated = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { windowsHide: true, stdio: 'ignore' });
  await once(unrelated, 'spawn');
  try {
    const simulated = runPowerShell(comProcessSetup + `
if (Register-ComProcess ([pscustomobject]@{Hwnd = 0})) { throw 'Unexpected owner' }
$proc = Get-Process -Id ${unrelated.pid}
[Console]::Error.WriteLine("WINOPS_COM_PROCESS $($proc.Id) $($proc.StartTime.ToUniversalTime().Ticks)")
Start-Sleep -Seconds 10
`, { timeout: 2500 });
    assert.equal(simulated.error?.code, 'ETIMEDOUT');
    const identity = simulated.stderr.trim();
    assert.match(identity, new RegExp(`^WINOPS_COM_PROCESS ${unrelated.pid} \\d+$`, 'm'));
    assert.match(cleanTimedOutComProcess(''), /No verified COM PID/);
    assert.match(cleanTimedOutComProcess(`WINOPS_COM_PROCESS ${unrelated.pid} 1`), /reused/);
    assert.ok(alive(unrelated.pid));
    assert.match(cleanTimedOutComProcess(identity), /Stopped COM PID/);
    await gone(unrelated.pid);
  } finally { if (unrelated.exitCode === null) unrelated.kill(); }
  console.log('PASS timeout: fake CLI and descendant exited; simulated COM cleanup required matching PID and start time');

  const helpEnv = { ...env, LOCALAPPDATA: join(root, 'help-local') };
  const cdpHelp = json(await node('cdp.mjs', ['help'], { env: helpEnv }));
  for (const flag of ['--append', '--submit-key', '--after-change', '--use-default-profile', '--values', 'Ctrl+A']) assert.ok(JSON.stringify(cdpHelp).includes(flag));
  const preload = join(root, 'node-old.cjs');
  writeFileSync(preload, "Object.defineProperty(process.versions, 'node', { value: '21.0.0' });");
  failure(await runWindows(process.execPath, ['--require', preload, join(scripts, 'cdp.mjs'), 'help'], { env: helpEnv, cwd: spaced }), /requires Node\.js 22/);
  json(await node('cdp.mjs', ['daemons'], { env: helpEnv }));
  assert.equal(existsSync(helpEnv.LOCALAPPDATA), false);
  assert.ok(json(await node('win.mjs', ['help'])).usage.length);
  console.log('PASS CDP help/daemons eager writes absent, simulated Node 21 rejected');

  const probe = join(spaced, 'probe-ui.mjs');
  const input = '\u4e2d\u6587\n';
  writeFileSync(probe, `import { readFileSync } from 'node:fs';
console.log(JSON.stringify({ args: process.argv.slice(2), stdin: process.argv.includes('--stdin') ? readFileSync(0,'utf8') : '' }));`);
  writeFileSync(join(spaced, 'file.txt'), input);
  const quoting = String.raw`
$b = '[{"command":"click","args":{"ref_id":"@s1abc:e5"}}]'
if (!$PSNativeCommandArgumentPassing -or $PSNativeCommandArgumentPassing -eq 'Legacy') {
  node probe-ui.mjs batch ($b -replace '"','\"') --stop-on-error
} else {
  node probe-ui.mjs batch $b --stop-on-error
}
cmd.exe /d /s /c 'node probe-ui.mjs set-value @s1abc:e3 --stdin < file.txt'
`;
  for (const shell of ['powershell.exe', 'pwsh.exe']) {
    const path = whereFirst(shell);
    if (!path) continue;
    const command = `Set-Location -LiteralPath ${psLiteral(spaced)}; [Console]::OutputEncoding = [Text.Encoding]::UTF8; ${quoting}`;
    const r = await runWindows(path, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')], { env, cwd: spaced });
    assert.equal(r.status, 0, r.stderr);
    const [b, c] = r.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line));
    assert.deepEqual(JSON.parse(b.args[1]), [{ command: 'click', args: { ref_id: '@s1abc:e5' } }]);
    assert.deepEqual(c, { args: ['set-value', '@s1abc:e3', '--stdin'], stdin: input });
    console.log(`PASS ${shell} JSON/ref/stdin quoting with a Node stand-in`);
  }

  if (process.argv.includes('--browser')) {
    const port = 9334;
    await assertPortFree(port);
    const web = createServer((req, res) => {
      res.setHeader('Set-Cookie', ['fixtureHttp=secret-test-value; HttpOnly; Path=/', 'fixturePlain=public-test-value; Path=/']);
      res.end('<!doctype html><title>Fixture</title><input><button>OK</button>');
    });
    await new Promise((accept, reject) => { web.once('error', reject); web.listen(0, '127.0.0.1', accept); });
    const url = `http://127.0.0.1:${web.address().port}/`;
    const cdp = (cmd, ...args) => node('cdp.mjs', [cmd, '--port', String(port), ...args]);
    let browser, daemon;
    try {
      browser = json(await cdp('launch-browser', '--headless', '--profile', join(root, 'chrome-profile'), '--url', url));
      assert.deepEqual(listenerPids(port), [browser.pid]);
      const conflictPath = join(root, 'must-not-create');
      const owner = new RegExp(`already in use.*PID ${browser.pid}`);
      failure(await cdp('launch-browser', '--headless', '--profile', conflictPath), owner);
      failure(await node('ai-dispatch.mjs', ['open-app', 'vscode', '--cwd', spaced, '--prompt', 'test only', '--task-file', conflictPath, '--cdp-port', String(port)], { env: cliEnv }), owner);
      assert.equal(existsSync(conflictPath), false);
      failure(await node('cdp.mjs', ['close-browser', '--port', String(port)], { env: { ...env, LOCALAPPDATA: join(root, 'other-runtime') } }), /No launch-browser record/);
      const record = join(env.LOCALAPPDATA, 'windows-ops', 'cdp', `browser-${port}.json`);
      try {
        writeFileSync(record, JSON.stringify({ ...browser, wsUrl: `${browser.wsUrl}-stale` }));
        failure(await cdp('close-browser'), /no longer matches/);
        assert.deepEqual(listenerPids(port), [browser.pid]);
      } finally { writeFileSync(record, JSON.stringify(browser)); }
      const target = json(await cdp('list')).targets.find(t => t.url === url);
      assert.ok(target);
      json(await cdp('wait', target.id, '--selector', 'button'));
      daemon = json(await cdp('daemons')).daemons[0].pid;
      const masked = json(await cdp('cookies', target.id));
      assert.ok(masked.cookies.some(c => c.name === 'fixtureHttp' && c.httpOnly));
      assert.ok(masked.cookies.every(c => !('value' in c)));
      assert.ok(!JSON.stringify(masked).includes('secret-test-value'));
      assert.ok(json(await cdp('cookies', target.id, '--values')).cookies.some(c => c.name === 'fixtureHttp' && c.value === 'secret-test-value'));
      assert.equal(json(await cdp('close-browser')).closed, true);
      await gone(browser.pid);
      await gone(daemon);
      assert.deepEqual(listenerPids(port), []);
      assert.deepEqual(json(await cdp('daemons')).daemons, []);
      console.log('PASS port 9334: browser and app refusal named Chrome PID; untracked/stale close refused; HttpOnly value opt-in; tracked browser and daemon exited');
    } finally {
      if (browser && alive(browser.pid)) {
        await cdp('close-browser');
        if (alive(browser.pid)) killProcessTree(browser.pid);
      }
      if (daemon && alive(daemon)) killProcessTree(daemon);
      web.closeAllConnections();
      await new Promise(accept => web.close(accept));
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
