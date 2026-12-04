#!/usr/bin/env node
// Windows infrastructure CLI with unified UTF-8 JSON output.
// Wraps PowerShell 5.1 safely using UTF-16LE -EncodedCommand to eliminate BOM/encoding/quoting bugs.
// Usage: node win.mjs <command> [options]
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanTimedOutComProcess, comProcessSetup } from './com-process.mjs';
import { runPowerShell } from './windows-process.mjs';

if (process.platform !== 'win32') {
  console.log(JSON.stringify({ ok: false, error: 'win.mjs is for Windows only.' }));
  process.exit(2);
}

function runPS(script, { timeout = 20000, input, com = false } = {}) {
  const r = runPowerShell(com ? comProcessSetup + script : script, { timeout, input, maxBuffer: 16 * 1024 * 1024 });
  if (r.error?.code === 'ETIMEDOUT') {
    const cleanup = com ? ` ${cleanTimedOutComProcess(r.stderr)}` : '';
    throw new Error(`PowerShell timed out after ${timeout} ms.${cleanup}`);
  }
  if (r.error) throw new Error(`PowerShell spawn failed: ${r.error.message}`);
  if (r.status !== 0) {
    const stderr = (r.stderr || '').replace(/^WINOPS_COM_PROCESS .*$/gm, '').trim();
    throw new Error(stderr || r.stdout?.trim() || `PowerShell exited with ${r.status}`);
  }
  return (r.stdout || '').trim();
}

function psQuote(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

function parseFlags(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const key = a.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

function cmdWindows(flags) {
  const appFilter = flags.app ? psQuote(flags.app.toLowerCase()) : "''";
  const titleFilter = flags.title ? psQuote(flags.title.toLowerCase()) : "''";
  const ps = `
Add-Type @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public class WinEnumHelper {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int maxCount);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }

  public static List<object> List(string appFilter, string titleFilter) {
    var list = new List<object>();
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      int len = GetWindowTextLength(hWnd);
      if (len <= 0) return true;
      var sb = new StringBuilder(len + 1);
      GetWindowText(hWnd, sb, sb.Capacity);
      string title = sb.ToString();
      uint pid; GetWindowThreadProcessId(hWnd, out pid);
      string proc = "";
      try { proc = Process.GetProcessById((int)pid).ProcessName; } catch {}
      if (!string.IsNullOrEmpty(appFilter) && !proc.ToLower().Contains(appFilter)) return true;
      if (!string.IsNullOrEmpty(titleFilter) && !title.ToLower().Contains(titleFilter)) return true;
      RECT r; GetWindowRect(hWnd, out r);
      list.Add(new {
        hwnd = hWnd.ToInt64(),
        pid = (int)pid,
        process = proc,
        title = title,
        minimized = IsIconic(hWnd),
        maximized = IsZoomed(hWnd),
        bounds = new { x = r.Left, y = r.Top, width = r.Right - r.Left, height = r.Bottom - r.Top }
      });
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
$res = [WinEnumHelper]::List(${appFilter}, ${titleFilter})
ConvertTo-Json -InputObject @($res) -Depth 4 -Compress
`;
  const out = runPS(ps);
  return { ok: true, windows: out ? JSON.parse(out) : [] };
}

function cmdWindowOp(op, flags) {
  const valid = ['focus', 'minimize', 'maximize', 'restore', 'move', 'close'];
  if (!valid.includes(op)) throw new Error(`Unknown window op "${op}". Use one of: ${valid.join(', ')}`);
  let hwnd = flags.hwnd ? Number(flags.hwnd) : 0;
  if (!hwnd) {
    const listed = cmdWindows({ app: flags.app, title: flags.title }).windows;
    const filtered = flags.pid ? listed.filter(w => w.pid === Number(flags.pid)) : listed;
    if (filtered.length === 0) throw new Error('No matching visible window found.');
    if (filtered.length > 1 && !flags.first) {
      throw new Error(`Ambiguous target (${filtered.length} windows matched). Pass --hwnd, --pid, or --first.`);
    }
    hwnd = filtered[0].hwnd;
  }
  const x = flags.x !== undefined ? Number(flags.x) : 0;
  const y = flags.y !== undefined ? Number(flags.y) : 0;
  const w = flags.w !== undefined ? Number(flags.w) : 1200;
  const h = flags.h !== undefined ? Number(flags.h) : 800;
  const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinOpHelper {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
}
"@
$h = [IntPtr]${hwnd}
switch (${psQuote(op)}) {
  'focus'    { if ([WinOpHelper]::IsIconic($h)) { [void][WinOpHelper]::ShowWindow($h, 9) }; [void][WinOpHelper]::SetForegroundWindow($h) }
  'minimize' { [void][WinOpHelper]::ShowWindow($h, 6) }
  'maximize' { [void][WinOpHelper]::ShowWindow($h, 3) }
  'restore'  { [void][WinOpHelper]::ShowWindow($h, 9) }
  'move'     { [void][WinOpHelper]::MoveWindow($h, ${x}, ${y}, ${w}, ${h}, $true) }
  'close'    { [void][WinOpHelper]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) }
}
Write-Output 'ok'
`;
  runPS(ps);
  return { ok: true, op, hwnd };
}

function cmdDisplays() {
  const ps = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class DpiHelper {
  [DllImport("shcore.dll")] public static extern int SetProcessDpiAwareness(int value);
  [DllImport("shcore.dll")] public static extern int GetDpiForMonitor(IntPtr hmonitor, int dpiType, out uint dpiX, out uint dpiY);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplaySettings(string devName, int modeNum, ref DEVMODE devMode);
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra;
    public int dmFields, dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
    public short dmLogPixels;
    public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
  }
}
"@
try { [void][DpiHelper]::SetProcessDpiAwareness(2) } catch {}
$list = @()
foreach ($s in [System.Windows.Forms.Screen]::AllScreens) {
  $pt = New-Object DpiHelper+POINT
  $pt.X = $s.Bounds.Left + 10
  $pt.Y = $s.Bounds.Top + 10
  $mon = [DpiHelper]::MonitorFromPoint($pt, 2)
  [uint32]$dx = 96; [uint32]$dy = 96
  [void][DpiHelper]::GetDpiForMonitor($mon, 0, [ref]$dx, [ref]$dy)
  $dm = New-Object DpiHelper+DEVMODE
  $dm.dmSize = [System.Runtime.InteropServices.Marshal]::SizeOf($dm)
  [void][DpiHelper]::EnumDisplaySettings($s.DeviceName, -1, [ref]$dm)
  $list += [PSCustomObject]@{
    device = $s.DeviceName
    primary = $s.Primary
    physicalWidth = $dm.dmPelsWidth
    physicalHeight = $dm.dmPelsHeight
    refreshHz = $dm.dmDisplayFrequency
    dpi = [int]$dx
    scalePercent = [int][Math]::Round($dx * 100.0 / 96.0)
    bounds = [PSCustomObject]@{ x = $s.Bounds.X; y = $s.Bounds.Y; width = $s.Bounds.Width; height = $s.Bounds.Height }
  }
}
ConvertTo-Json -InputObject @($list) -Depth 4 -Compress
`;
  const out = runPS(ps);
  return { ok: true, displays: out ? JSON.parse(out) : [] };
}

function cmdClipboard(action, pos, flags) {
  if (action === 'get') {
    const out = runPS(`Add-Type -AssemblyName System.Windows.Forms; $v = [Windows.Forms.Clipboard]::GetText(); [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($v))`);
    return { ok: true, text: Buffer.from(out, 'base64').toString('utf8') };
  }
  if (action === 'set') {
    const text = flags.stdin ? readFileSync(0, 'utf8') : (pos[2] ?? '');
    runPS(`
Add-Type -AssemblyName System.Windows.Forms
$source = [Console]::OpenStandardInput()
$bytes = New-Object IO.MemoryStream
$source.CopyTo($bytes)
$txt = [Text.Encoding]::UTF8.GetString($bytes.ToArray())
if ($txt.Length) { [Windows.Forms.Clipboard]::SetText($txt) } else { [Windows.Forms.Clipboard]::Clear() }
`, { input: text });
    return { ok: true, length: text.length };
  }
  throw new Error('Usage: win.mjs clipboard <get|set> [text|--stdin]');
}

function cmdPorts(flags) {
  const portFilter = flags.port ? `| Where-Object { $_.LocalPort -eq ${Number(flags.port)} }` : '';
  const ps = `
$procs = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object { $procs[[int]$_.Id] = $_.ProcessName }
$rows = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue ${portFilter} | Sort-Object LocalPort | ForEach-Object {
  $pidInt = [int]$_.OwningProcess
  [PSCustomObject]@{
    port = $_.LocalPort
    address = $_.LocalAddress
    pid = $pidInt
    process = $procs[$pidInt]
  }
}
ConvertTo-Json -InputObject @($rows) -Depth 3 -Compress
`;
  const out = runPS(ps);
  return { ok: true, listening: out ? JSON.parse(out) : [] };
}

function cmdProcs(flags) {
  const top = Number(flags.top || 20);
  const nameFilter = flags.name ? `| Where-Object { $_.ProcessName -like '*${String(flags.name).replace(/'/g, "''")}*' }` : '';
  const ps = `
$rows = Get-Process -ErrorAction SilentlyContinue ${nameFilter} | Sort-Object WorkingSet64 -Descending | Select-Object -First ${top} | ForEach-Object {
  [PSCustomObject]@{
    pid = $_.Id
    process = $_.ProcessName
    memMb = [Math]::Round($_.WorkingSet64 / 1MB, 1)
    title = $_.MainWindowTitle
  }
}
ConvertTo-Json -InputObject @($rows) -Depth 3 -Compress
`;
  const out = runPS(ps);
  return { ok: true, processes: out ? JSON.parse(out) : [] };
}

function cmdRecycle(targetPath) {
  if (!targetPath) throw new Error('Usage: win.mjs recycle <path>');
  const full = resolve(targetPath);
  if (!existsSync(full)) throw new Error(`Path not found: ${full}`);
  const ps = `
Add-Type -AssemblyName Microsoft.VisualBasic
$p = ${psQuote(full)}
if (Test-Path $p -PathType Container) {
  [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($p, 'OnlyErrorDialogs', 'SendToRecycleBin')
  Write-Output 'directory'
} else {
  [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($p, 'OnlyErrorDialogs', 'SendToRecycleBin')
  Write-Output 'file'
}
`;
  const kind = runPS(ps);
  return { ok: true, recycled: full, kind };
}

function cmdSettings(page) {
  if (!page) throw new Error('Usage: win.mjs settings <display|sound|network|appsfeatures|...>');
  const uri = page.startsWith('ms-settings:') ? page : `ms-settings:${page}`;
  runPS(`Start-Process ${psQuote(uri)}`);
  return { ok: true, opened: uri };
}

function cmdWps(action, targetPath, flags) {
  if (!targetPath) throw new Error('Usage: win.mjs wps <read-sheet|export-pdf> <file> [--sheet 1] [--max-rows 100] [--out file.pdf]');
  const full = resolve(targetPath);
  if (!existsSync(full)) throw new Error(`File not found: ${full}`);

  if (action === 'read-sheet') {
    const sheetIdx = Number(flags.sheet || 1);
    const maxRows = Number(flags['max-rows'] || 100);
    const progId = flags.office ? 'Excel.Application' : 'KET.Application';
    const ps = `
$app = $null; $wb = $null; $ws = $null; $used = $null
try {
  $app = New-Object -ComObject ${psQuote(progId)}
  $ownApp = Register-ComProcess $app
  $app.Visible = $false; $app.DisplayAlerts = $false
  $wb = $app.Workbooks.Open(${psQuote(full)}, $null, $true)
  $ws = $wb.Worksheets.Item(${sheetIdx})
  try { [void]$ws.Columns.AutoFit() } catch {}
  $used = $ws.UsedRange
  $rows = [Math]::Min($used.Rows.Count, ${maxRows})
  $cols = $used.Columns.Count
  $data = @()
  for ($r = 1; $r -le $rows; $r++) {
    $row = @()
    for ($c = 1; $c -le $cols; $c++) {
      $cell = $used.Cells.Item($r, $c)
      $txt = [string]$cell.Text
      if ($txt -match '^#+$') { $txt = [string]$cell.Value2 }
      $row += $txt
    }
    $data += ,$row
  }
  $res = [PSCustomObject]@{
    sheet = $ws.Name
    totalRows = $used.Rows.Count
    totalCols = $cols
    truncated = ($used.Rows.Count -gt ${maxRows})
    rows = $data
  }
  $res | ConvertTo-Json -Depth 5 -Compress
} finally {
  if ($used) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($used) }
  if ($ws) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($ws) }
  if ($wb) { try { $wb.Close($false) } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
  if ($app) { try { if ($ownApp) { $app.Quit() } } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
`;
    const out = runPS(ps, { timeout: 30000, com: true });
    return { ok: true, engine: progId, ...JSON.parse(out) };
  }

  if (action === 'export-pdf') {
    const outPath = resolve(flags.out || full.replace(/\.[^.]+$/, '.pdf'));
    const ext = full.toLowerCase().split('.').pop();
    let ps = '';
    if (['doc', 'docx', 'wps', 'rtf'].includes(ext)) {
      const progId = flags.office ? 'Word.Application' : 'KWPS.Application';
      ps = `
$app = $null; $doc = $null
try {
  $app = New-Object -ComObject ${psQuote(progId)}
  $ownApp = Register-ComProcess $app
  $app.Visible = $false; $app.DisplayAlerts = 0
  $doc = $app.Documents.Open(${psQuote(full)}, $false, $true)
  $doc.ExportAsFixedFormat(${psQuote(outPath)}, 17)
} finally {
  if ($doc) { try { $doc.Close($false) } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($doc) }
  if ($app) { try { if ($ownApp) { $app.Quit() } } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
Write-Output 'ok'
`;
    } else if (['xls', 'xlsx', 'et', 'csv'].includes(ext)) {
      const progId = flags.office ? 'Excel.Application' : 'KET.Application';
      ps = `
$app = $null; $wb = $null
try {
  $app = New-Object -ComObject ${psQuote(progId)}
  $ownApp = Register-ComProcess $app
  $app.Visible = $false; $app.DisplayAlerts = $false
  $wb = $app.Workbooks.Open(${psQuote(full)}, $null, $true)
  $wb.ExportAsFixedFormat(0, ${psQuote(outPath)})
} finally {
  if ($wb) { try { $wb.Close($false) } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
  if ($app) { try { if ($ownApp) { $app.Quit() } } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
Write-Output 'ok'
`;
    } else if (['ppt', 'pptx', 'dps'].includes(ext)) {
      const progId = flags.office ? 'PowerPoint.Application' : 'KWPP.Application';
      ps = `
$app = $null; $pres = $null
try {
  $app = New-Object -ComObject ${psQuote(progId)}
  $ownApp = Register-ComProcess $app
  $pres = $app.Presentations.Open(${psQuote(full)}, $true, $false, $false)
  $pres.SaveAs(${psQuote(outPath)}, 32)
} finally {
  if ($pres) { try { $pres.Close() } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pres) }
  if ($app) { try { if ($ownApp) { $app.Quit() } } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
Write-Output 'ok'
`;
    } else {
      throw new Error(`Unsupported file extension for export-pdf: .${ext}`);
    }
    runPS(ps, { timeout: 45000, com: true });
    return { ok: true, input: full, output: outPath, exists: existsSync(outPath) };
  }

  throw new Error(`Unknown wps action "${action}". Use read-sheet or export-pdf.`);
}

function usage() {
  return {
    ok: true,
    usage: [
      'node win.mjs windows [--app name] [--title substr]',
      'node win.mjs window <focus|minimize|maximize|restore|move|close> --hwnd N | --pid N | --title substr',
      'node win.mjs displays',
      'node win.mjs clipboard <get|set> [text|--stdin]',
      'node win.mjs ports [--port N]',
      'node win.mjs procs [--name substr] [--top 20]',
      'node win.mjs recycle <path>',
      'node win.mjs settings <display|sound|network|appsfeatures|...>',
      'node win.mjs wps <read-sheet|export-pdf> <file> [--sheet 1] [--max-rows 100] [--out out.pdf] [--office]',
    ],
  };
}

try {
  const { pos, flags } = parseFlags(process.argv.slice(2));
  const cmd = pos[0];
  let result;
  if (!cmd || cmd === 'help' || flags.help) result = usage();
  else if (cmd === 'windows') result = cmdWindows(flags);
  else if (cmd === 'window') result = cmdWindowOp(pos[1], flags);
  else if (cmd === 'displays') result = cmdDisplays();
  else if (cmd === 'clipboard') result = cmdClipboard(pos[1], pos, flags);
  else if (cmd === 'ports') result = cmdPorts(flags);
  else if (cmd === 'procs') result = cmdProcs(flags);
  else if (cmd === 'recycle') result = cmdRecycle(pos[1]);
  else if (cmd === 'settings') result = cmdSettings(pos[1]);
  else if (cmd === 'wps') result = cmdWps(pos[1], pos[2], flags);
  else throw new Error(`Unknown command "${cmd}". Run "node win.mjs help".`);
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
}
