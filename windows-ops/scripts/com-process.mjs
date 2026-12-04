import { runPowerShell } from './windows-process.mjs';

// A COM server isn't necessarily a child of PowerShell. Record the process owning
// the actual COM window before opening any document, not every process named et/excel.
export const comProcessSetup = String.raw`
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class WinOpsComProcess {
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
}
'@
function Register-ComProcess($app) {
  $hwnd = [IntPtr]::Zero
  try { $hwnd = [IntPtr]([long]$app.Hwnd) } catch {}
  if ($hwnd -eq [IntPtr]::Zero) {
    try { $hwnd = [IntPtr]([long]$app.ActiveWindow.Hwnd) } catch {}
  }
  if ($hwnd -eq [IntPtr]::Zero) { return $false }
  try {
    [uint32]$owner = 0
    [void][WinOpsComProcess]::GetWindowThreadProcessId($hwnd, [ref]$owner)
    if (!$owner) { return $false }
    $proc = Get-Process -Id $owner
    $created = $proc.StartTime.ToUniversalTime().Ticks
  } catch { return $false }
  if ($priorPids -contains $owner -or $created -lt $comStart) {
    throw "COM attached to a pre-existing process (PID $owner); no document was opened."
  }
  [Console]::Error.WriteLine("WINOPS_COM_PROCESS $owner $created")
  return $true
}
$priorPids = @(Get-Process | Select-Object -ExpandProperty Id)
$comStart = [DateTime]::UtcNow.Ticks
$ownApp = $false
`;

export function cleanTimedOutComProcess(stderr) {
  const identity = /^WINOPS_COM_PROCESS ([1-9]\d*) (\d+)\s*$/m.exec(stderr || '');
  if (!identity) return 'No verified COM PID was recorded; no process was stopped.';
  const [, pid, created] = identity;
  const result = runPowerShell(`
$p = Get-Process -Id ${pid} -ErrorAction SilentlyContinue
if (!$p) { 'EXPIRED'; exit }
$null = $p.Handle # Keep the process identity pinned while validating and stopping it.
if ($p.StartTime.ToUniversalTime().Ticks -ne ${created}) { 'EXPIRED'; exit }
Stop-Process -InputObject $p -Force
if (!$p.WaitForExit(2000)) { throw 'Process did not exit' }
'STOPPED'
`, { timeout: 5000 });
  if (result.status !== 0) return `Could not confirm cleanup of COM PID ${pid}.`;
  return result.stdout.trim() === 'STOPPED' ? `Stopped COM PID ${pid}.` : `COM PID ${pid} had exited or was reused; no process was stopped.`;
}
