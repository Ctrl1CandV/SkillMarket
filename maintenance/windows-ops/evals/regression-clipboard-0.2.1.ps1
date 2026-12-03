# Run in Windows PowerShell 5.1 from the repository root. Saves clipboard data in memory;
# stops before writing if any original format cannot be copied as a global memory block.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public sealed class ClipboardSnapshot : NativeWindow, IDisposable {
  [DllImport("user32.dll", SetLastError=true)] static extern bool OpenClipboard(IntPtr owner);
  [DllImport("user32.dll")] static extern bool CloseClipboard();
  [DllImport("user32.dll", SetLastError=true)] static extern bool EmptyClipboard();
  [DllImport("user32.dll", SetLastError=true)] static extern uint EnumClipboardFormats(uint format);
  [DllImport("user32.dll")] static extern IntPtr GetClipboardData(uint format);
  [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SetClipboardData(uint format, IntPtr data);
  [DllImport("kernel32.dll")] static extern UIntPtr GlobalSize(IntPtr handle);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr handle);
  [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr handle);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint flags, UIntPtr size);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr handle);
  readonly List<KeyValuePair<uint, byte[]>> blocks = new List<KeyValuePair<uint, byte[]>>();
  public int Count { get { return blocks.Count; } }
  public ClipboardSnapshot() {
    CreateHandle(new CreateParams { Parent = new IntPtr(-3) }); // message-only window
    try {
      Open();
      try {
        uint f = 0;
        while ((f = EnumClipboardFormats(f)) != 0) {
          if (f == 2 || f == 3 || f == 9 || f == 14 || (f >= 0x80 && f <= 0x8e))
            throw new InvalidOperationException("Clipboard includes a non-byte format; no content was changed.");
          IntPtr h = GetClipboardData(f);
          int n = checked((int)GlobalSize(h).ToUInt64());
          if (n == 0) throw new InvalidOperationException("Could not copy an original clipboard format; no content was changed.");
          IntPtr p = GlobalLock(h);
          if (p == IntPtr.Zero) throw new InvalidOperationException("Could not lock original clipboard bytes.");
          try { var bytes = new byte[n]; Marshal.Copy(p, bytes, 0, n); blocks.Add(new KeyValuePair<uint, byte[]>(f, bytes)); }
          finally { GlobalUnlock(h); }
        }
        if (Marshal.GetLastWin32Error() != 0) throw new Win32Exception();
      } finally { CloseClipboard(); }
    } catch { Dispose(); throw; }
  }
  void Open() {
    for (int i = 0; i < 20; i++) {
      if (OpenClipboard(Handle)) return;
      System.Threading.Thread.Sleep(50);
    }
    throw new Win32Exception();
  }
  public void Restore() {
    var handles = new IntPtr[blocks.Count];
    try {
      for (int i = 0; i < handles.Length; i++) {
        byte[] bytes = blocks[i].Value;
        handles[i] = GlobalAlloc(2, (UIntPtr)bytes.Length); // GMEM_MOVEABLE
        if (handles[i] == IntPtr.Zero) throw new InvalidOperationException("Could not allocate memory for clipboard restoration.");
        IntPtr p = GlobalLock(handles[i]);
        if (p == IntPtr.Zero) throw new InvalidOperationException("Could not lock clipboard restoration bytes.");
        try { Marshal.Copy(bytes, 0, p, bytes.Length); } finally { GlobalUnlock(handles[i]); }
      }
      Open();
      try {
        if (!EmptyClipboard()) throw new Win32Exception();
        for (int i = 0; i < handles.Length; i++) {
          if (SetClipboardData(blocks[i].Key, handles[i]) == IntPtr.Zero) throw new Win32Exception();
          handles[i] = IntPtr.Zero; // Clipboard owns the block now.
        }
      } finally { CloseClipboard(); }
    } finally {
      foreach (IntPtr handle in handles) if (handle != IntPtr.Zero) GlobalFree(handle);
    }
  }
  public bool SameFormatsAndContent(ClipboardSnapshot other) {
    if (Count != other.Count) return false;
    var current = new Dictionary<uint, byte[]>();
    foreach (var block in other.blocks) current.Add(block.Key, block.Value);
    foreach (var block in blocks) {
      byte[] bytes;
      if (!current.TryGetValue(block.Key, out bytes) || bytes.Length != block.Value.Length) return false;
      for (int i = 0; i < bytes.Length; i++) if (bytes[i] != block.Value[i]) return false;
    }
    return true;
  }
  public void Dispose() { DestroyHandle(); }
}
'@

$script = (Resolve-Path 'windows-ops/scripts/win.mjs').Path
$utf8 = New-Object Text.UTF8Encoding($false)
function Invoke-WinClipboard($command, $value) {
  $start = New-Object Diagnostics.ProcessStartInfo
  $start.FileName = (Get-Command node.exe).Source
  $start.Arguments = '"' + $script + '" clipboard ' + $command
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardInput = $true
  $start.RedirectStandardOutput = $true
  $start.StandardOutputEncoding = $utf8
  $p = [Diagnostics.Process]::Start($start)
  try {
    if ($null -ne $value) {
      $bytes = $utf8.GetBytes($value)
      $p.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    }
    $p.StandardInput.Close()
    $output = $p.StandardOutput.ReadToEnd()
    $p.WaitForExit()
    if ($p.ExitCode -ne 0) { throw "Clipboard process exited with code $($p.ExitCode)." }
    return $output | ConvertFrom-Json
  } finally { $p.Dispose() }
}

$text = [string][char]0xfeff + ' ' + (([string][char]0x4e2d + [char]0x6587 + "`r`n ab`n") * 3750)
$text = $text.Substring(0, 29999) + "`n"
if ($text.Length -ne 30000) { throw 'Incorrect fixture length.' }
$before = New-Object ClipboardSnapshot
try {
  try {
    $write = Invoke-WinClipboard 'set --stdin' $text
    $read = Invoke-WinClipboard 'get' $null
    if ($write.length -ne 30000 -or ![string]::Equals($read.text, $text, [StringComparison]::Ordinal)) {
      throw 'Clipboard round trip differed from the fixture.'
    }
  } finally { $before.Restore() }
  $after = New-Object ClipboardSnapshot
  try {
    if (!$before.SameFormatsAndContent($after)) { throw 'The restored clipboard did not match the original formats and bytes.' }
    Write-Output "PASS clipboard: 30000 exact characters, $($before.Count) original formats restored byte-for-byte"
  } finally { $after.Dispose() }
} finally { $before.Dispose() }
