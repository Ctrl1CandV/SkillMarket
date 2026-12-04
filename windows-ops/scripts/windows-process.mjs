import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const LOCAL = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
export const AGENT_DESKTOP_VERSION = '1.3.1';
export const agentDesktopPath = process.env.WINOPS_AGENT_DESKTOP ||
  join(LOCAL, 'agent-desktop', AGENT_DESKTOP_VERSION, 'bin', 'agent-desktop.exe');

function launchSpec(file, args) {
  if (/\.exe$/i.test(file)) return { file, args, verbatim: false };
  if (!/\.(cmd|bat)$/i.test(file)) throw new Error(`Expected an .exe, .cmd or .bat file: ${file}`);
  if ([file, ...args].some(s => /[\0\r\n]/.test(s))) throw new Error('Batch command arguments cannot contain NUL or line breaks. Use stdin for multiline text.');

  const quote = s => '"' + s.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1') + '"';
  const escape = s => s.replace(/([()[\]%!^"`<>&|;, *?=])/g, '^$1');
  // First quote for the native program's argv parser. Protect that quoting through
  // cmd /c and then through the wrapper's %* line (as used by npm shims).
  const line = `"${escape(file)} ${args.map(s => escape(escape(quote(s)))).join(' ')}"`;
  if (line.length > 8000) throw new Error('Batch command line is too long. Pass large inputs through stdin or a file.');
  return { file: 'cmd.exe', args: ['/d', '/s', '/v:off', '/c', line], verbatim: true };
}

export function startWindows(file, args, options = {}) {
  const spec = launchSpec(file, args);
  return spawn(spec.file, spec.args, { windowsHide: true, ...options, shell: false, windowsVerbatimArguments: spec.verbatim });
}

export function killProcessTree(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  return spawnSync('taskkill.exe', ['/T', '/F', '/PID', String(pid)], { windowsHide: true, timeout: 5000 }).status === 0;
}

export function runWindows(file, args, { input, timeout = 5000, maxBuffer = 16 * 1024 * 1024, ...options } = {}) {
  return new Promise((resolve, reject) => {
    const child = startWindows(file, args, { ...options, stdio: ['pipe', 'pipe', 'pipe'] });
    const stdout = [], stderr = [];
    let size = 0, failure;
    const stop = code => {
      if (failure) return;
      failure = code;
      if (!killProcessTree(child.pid)) {
        failure += ' (process tree cleanup not confirmed)';
        child.kill();
        child.stdout.destroy();
        child.stderr.destroy();
      }
    };
    const timer = setTimeout(() => stop('ETIMEDOUT'), timeout);
    child.on('error', err => { clearTimeout(timer); reject(err); });
    for (const [stream, out] of [[child.stdout, stdout], [child.stderr, stderr]]) {
      stream.on('data', chunk => {
        size += chunk.length;
        if (size <= maxBuffer) out.push(chunk);
        else stop('ENOBUFS');
      });
    }
    child.stdin.on('error', () => {}); // A command can exit without consuming stdin.
    child.stdin.end(input);
    child.on('close', status => {
      clearTimeout(timer);
      resolve({ status, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8'), failure });
    });
  });
}

export function runPowerShell(script, { input, timeout = 10000, maxBuffer } = {}) {
  const full = `$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8; ${script}`;
  return spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(full, 'utf16le').toString('base64')], {
    input, encoding: 'utf8', timeout, maxBuffer, windowsHide: true,
  });
}

export function parsePort(value) {
  const port = Number(value);
  if (typeof value === 'boolean' || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Expected a TCP port from 1 to 65535, got ${value}.`);
  }
  return port;
}

export function listenerPids(port) {
  const r = spawnSync('netstat.exe', ['-ano'], { encoding: 'utf8', timeout: 5000, windowsHide: true });
  if (r.error || r.status !== 0) throw new Error('Could not inspect local TCP listeners with netstat.exe.');
  // TCP listener rows have port 0 on the remote end; don't depend on a localized state name.
  return [...new Set(r.stdout.split(/\r?\n/).flatMap(line => {
    const [protocol, local, remote, , pid] = line.trim().split(/\s+/);
    return protocol === 'TCP' && local?.endsWith(`:${port}`) && remote?.endsWith(':0') && /^\d+$/.test(pid) ? [Number(pid)] : [];
  }))];
}

export async function assertPortFree(port) {
  let pids = listenerPids(port);
  if (!pids.length) {
    const server = createServer();
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen({ host: '127.0.0.1', port, exclusive: true }, resolve);
      });
      await new Promise(resolve => server.close(resolve));
      return;
    } catch (err) {
      pids = listenerPids(port);
      if (!pids.length) throw new Error(`TCP port ${port} is not available (${err.code}); Windows did not report an owning PID.`);
    }
  }
  const owners = runPowerShell(`Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.ProcessName) (PID $($_.Id))" }`);
  throw new Error(`TCP port ${port} is already in use by ${owners.stdout?.trim().replace(/\r?\n/g, ', ') || `PID ${pids.join(', ')}`}. Choose another port.`);
}
