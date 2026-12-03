import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { LOCAL, runPowerShell } from './windows-process.mjs';

const entry = (id, name, files, aliases = [], cli = null, acceptsCwdArg = true) => ({
  id, name, files, aliases, cli, acceptsCwdArg,
  exes: [...new Set(files.map(file => basename(file)))],
});

export const BROWSERS = [
  entry('chrome', 'Google Chrome', ['Google/Chrome/Application/chrome.exe']),
  entry('edge', 'Microsoft Edge', ['Microsoft/Edge/Application/msedge.exe']),
  entry('brave', 'Brave', ['BraveSoftware/Brave-Browser/Application/brave.exe'], ['Brave Browser']),
];

export const DESKTOP_APPS = [
  entry('deepseek', 'DeepSeek Harness', ['DeepSeek Harness/DeepSeek Harness.exe'], ['deepseek-harness', 'dsh'], null, false),
  entry('zcode', 'ZCode', ['ZCode/ZCode.exe']),
  entry('trae', 'TRAE CN', ['Trae CN/Trae CN.exe'], ['trae-cn', 'traecn'], 'trae-cn.cmd'),
  entry('qoder', 'Qoder CN', ['QoderCN/QoderCN.exe', 'Qoder CN IDE/Qoder CN IDE.exe'], ['qoder-cn', 'qodercn'], 'qoder-cn.cmd'),
  entry('vscode', 'Visual Studio Code', ['Microsoft VS Code/Code.exe'], ['vs-code', 'code', 'Microsoft Visual Studio Code'], 'code.cmd'),
  entry('antigravity', 'Antigravity', ['antigravity/Antigravity.exe'], ['agy']),
  entry('cursor', 'Cursor', ['cursor/Cursor.exe']),
  entry('windsurf', 'Windsurf', ['Windsurf/Windsurf.exe']),
];

export function isFile(path) {
  try { return Boolean(path) && statSync(path).isFile(); } catch { return false; }
}

export const overrideKey = id => `WINOPS_APP_${id.toUpperCase()}`;

export function whereAll(command) {
  const r = spawnSync('where.exe', [command], { encoding: 'utf8', timeout: 3000, windowsHide: true });
  return r.status === 0 ? r.stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean) : [];
}

export const whereFirst = command => whereAll(command)[0] ?? null;
export const findPython = (paths = whereAll('python.exe')) => paths.find(p => !/(^|[/\\])WindowsApps([/\\]|$)/i.test(p)) ?? null;

export function findCli(id, candidates = [`${id}.cmd`, `${id}.exe`, `${id}.bat`]) {
  const override = process.env[overrideKey(id)];
  if (isAbsolute(override || '') && /\.(exe|cmd|bat)$/i.test(override) && isFile(override)) return override;
  for (const candidate of candidates) {
    const found = whereAll(candidate).find(p => /\.(exe|cmd|bat)$/i.test(p) && isFile(p));
    if (found) return found;
  }
  return null;
}

export function readInstallInventory() {
  const r = runPowerShell(String.raw`
$registryPaths = @()
$uninstall = @()
foreach ($hive in @('HKCU:', 'HKLM:')) {
  foreach ($prefix in @('SOFTWARE', 'SOFTWARE\WOW6432Node')) {
    $base = "$hive\$prefix\Microsoft\Windows\CurrentVersion"
    foreach ($key in (Get-ChildItem "$base\App Paths" -ErrorAction SilentlyContinue)) {
      $value = $key.GetValue('')
      if ($value) { $registryPaths += @{ name = $key.PSChildName; path = $value } }
    }
    foreach ($key in (Get-ChildItem "$base\Uninstall" -ErrorAction SilentlyContinue)) {
      $name = $key.GetValue('DisplayName')
      $root = $key.GetValue('InstallLocation'); $icon = $key.GetValue('DisplayIcon')
      if ($name -and ($root -or $icon)) { $uninstall += @{ name = $name; root = $root; icon = $icon } }
    }
  }
}
$shortcuts = @()
foreach ($root in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('CommonPrograms'))) {
  if (!$root) { continue }
  foreach ($link in (Get-ChildItem -LiteralPath $root -File -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue)) {
    if ($link.BaseName -notmatch 'Uninstall|Installer|卸载') {
      $shortcuts += @{ name = $link.BaseName; path = $link.FullName }
    }
  }
}
@{ registryPaths = $registryPaths; uninstall = $uninstall; shortcuts = $shortcuts; codePage = [Text.Encoding]::Default.CodePage } | ConvertTo-Json -Depth 4 -Compress
`, { timeout: 12000, maxBuffer: 4 * 1024 * 1024 });
  try {
    if (r.error || r.status !== 0) throw new Error(r.error?.message || r.stderr?.trim() || `exit ${r.status}`);
    const { codePage, shortcuts, ...inventory } = JSON.parse(r.stdout);
    return { ...inventory, shortcuts: shortcuts.flatMap(({ name, path }) => {
      const exe = readShortcutTarget(path, codePage);
      return exe ? [{ name, exe }] : [];
    }) };
  } catch (err) {
    return { registryPaths: [], uninstall: [], shortcuts: [], warning: `PowerShell 应用发现探测失败：${err.message}` };
  }
}

const expandEnv = path => path.replace(/%([^%]+)%/g, (match, name) => process.env[name] || match);
function cleanPath(value, icon = false) {
  const text = String(value || '').trim();
  return expandEnv((icon ? text.replace(/,\s*-?\d+$/, '') : text).replace(/^"|"$/g, ''));
}

// Read the stored .lnk path without asking Shell to resolve it (which can write
// Shell caches, even for a dry-run). This handles local LinkInfo and StringData.
export function readShortcutTarget(path, codePage = 1252) {
  try {
    if (statSync(path).size > 1024 * 1024) return null;
    const bytes = readFileSync(path);
    if (bytes.readUInt32LE(0) !== 0x4c || bytes.subarray(4, 20).toString('hex') !== '0114020000000000c000000000000046') return null;
    const flags = bytes.readUInt32LE(0x14);
    const labels = { 65001: 'utf-8', 936: 'gbk', 932: 'shift_jis', 949: 'euc-kr', 950: 'big5' };
    let ansi;
    try { ansi = new TextDecoder(labels[codePage] || `windows-${codePage}`); }
    catch { ansi = new TextDecoder('windows-1252'); }
    const decode = (buffer, unicode) => unicode ? buffer.toString('utf16le') : ansi.decode(buffer);
    let cursor = 0x4c;
    if (flags & 1) cursor += 2 + bytes.readUInt16LE(cursor); // LinkTargetIDList
    const candidates = [];
    if (flags & 2) { // LinkInfo
      const size = bytes.readUInt32LE(cursor);
      const length = bytes.readUInt32LE(cursor + 4);
      if (size < length || length < 0x1c || cursor + size > bytes.length) return null;
      const info = bytes.subarray(cursor, cursor + size);
      const readPath = (ansiOffset, unicodeOffset) => {
        const wide = length >= 0x24 && info.readUInt32LE(unicodeOffset);
        const start = wide || info.readUInt32LE(ansiOffset);
        if (start < length || start >= size) return '';
        let end = start;
        while (wide ? end + 1 < size && info.readUInt16LE(end) !== 0 : end < size && info[end] !== 0) end += wide ? 2 : 1;
        return decode(info.subarray(start, end), Boolean(wide));
      };
      if (info.readUInt32LE(8) & 1) {
        const directory = readPath(16, 28);
        const suffix = readPath(24, 32);
        if (directory && isAbsolute(directory)) {
          if (suffix && !directory.toLowerCase().endsWith(suffix.toLowerCase())) candidates.push(join(directory, suffix));
          candidates.push(directory);
        }
      }
      cursor += size;
    }
    const unicode = Boolean(flags & 0x80);
    const readString = () => {
      const count = bytes.readUInt16LE(cursor) * (unicode ? 2 : 1);
      cursor += 2;
      if (cursor + count > bytes.length) throw new Error('Truncated shortcut');
      const text = decode(bytes.subarray(cursor, cursor + count), unicode);
      cursor += count;
      return expandEnv(text);
    };
    if (flags & 4) readString(); // NAME_STRING
    if (flags & 8) candidates.push(resolve(dirname(path), readString())); // RELATIVE_PATH
    return candidates.find(exe => /\.exe$/i.test(exe) && isFile(exe)) ?? null;
  } catch { return null; }
}

export function findApp(app, inventory) {
  const names = app.exes.map(s => s.toLowerCase());
  const matchExe = path => names.includes(basename(path).toLowerCase());
  const namesOfApp = [app.name, ...app.aliases].map(s => s.toLowerCase());
  const matchName = name => namesOfApp.some(n => name.toLowerCase() === n || name.toLowerCase().startsWith(`${n} `) || name.toLowerCase().startsWith(`${n}(`));
  const override = process.env[overrideKey(app.id)];
  if (isAbsolute(override || '') && /\.exe$/i.test(override) && isFile(override)) {
    return { exe: override, source: overrideKey(app.id) };
  }
  const candidates = [
    ['App Paths', inventory.registryPaths.filter(row => matchExe(row.name)).map(row => cleanPath(row.path))],
    ['Uninstall', inventory.uninstall.filter(row => matchName(row.name)).flatMap(row => {
      const root = cleanPath(row.root);
      return [cleanPath(row.icon, true), ...(root ? [...app.exes, ...app.files].map(file => join(root, file)) : [])];
    })],
    ['Start Menu', inventory.shortcuts.filter(row => matchExe(row.exe)).map(row => cleanPath(row.exe))],
    ['common folders', [join(LOCAL, 'Programs'), LOCAL, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]
      .filter(Boolean).flatMap(root => app.files.map(file => join(root, file)))],
    ['where', null],
  ];
  for (const [source, paths] of candidates) {
    const exe = (paths ?? app.exes.flatMap(whereAll)).find(path => isAbsolute(path) && matchExe(path) && isFile(path));
    if (exe) return { exe, source };
  }
  return null;
}

export function desktopCli(app, exe) {
  const cli = app.cli && join(dirname(exe), 'bin', app.cli);
  return isFile(cli) ? cli : null;
}
