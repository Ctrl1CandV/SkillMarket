// doctor.mjs — what this machine can do: browser, WebGL, encoders, voices, ffmpeg. Read-only.
// usage: node doctor.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { launch, FFMPEG } from './env.mjs';
const out = { node: process.version };
try {
  const b = await launch(), p = await b.newPage();
  await p.goto(import.meta.url);   // WebCodecs needs a secure context; file:// counts
  out.browser = b.version();
  Object.assign(out, await p.evaluate(async () => {
    const r = {};
    const gl = document.createElement('canvas').getContext('webgl2'), dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    r.webgl2 = gl ? gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : false;
    const v = async (codec) => { try { return (await VideoEncoder.isConfigSupported({ codec, width: 1920, height: 1080, bitrate: 8e6, framerate: 30 })).supported; } catch { return false; } };
    const a = async (codec) => { try { return (await AudioEncoder.isConfigSupported({ codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 })).supported; } catch { return false; } };
    r.webcodecs = { vp9: await v('vp09.00.40.08'), av1: await v('av01.0.08M.08'), h264: await v('avc1.640028'), opus: await a('opus'), aac: await a('mp4a.40.2') };
    r.speechVoices = (window.speechSynthesis?.getVoices() || []).length;
    return r;
  }));
  await b.close();
} catch (e) { out.browserError = String(e.message || e).split('\n')[0]; }
const ff = spawnSync(FFMPEG, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
if (ff.status === 0) { const has = (n) => new RegExp('\\s' + n + '\\s').test(ff.stdout); out.ffmpeg = { path: FFMPEG, vp9: has('libvpx-vp9'), h264: has('libx264'), aac: has('aac'), opus: has('libopus') }; }
else out.ffmpeg = false;
// Python side: songmap.py / shotlist.py need NumPy; narrate.py prefers local VoxCPM; --lyrics and --takes use faster-whisper
const PY = process.env.VC_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const probe = `import importlib.util as u, json, os, shutil, sys
sys.path.insert(0, sys.argv[1])
r = {"python": sys.version.split()[0]}
for m in ["numpy", "PIL", "voxcpm", "faster_whisper", "edge_tts"]: r[m] = u.find_spec(m) is not None
if not r["edge_tts"] and shutil.which("edge-tts"): r["edge_tts"] = "cli"
try:
    import torch; r["cuda"] = torch.cuda.get_device_name(0) if torch.cuda.is_available() else False
except Exception: r["cuda"] = None
try:
    import gpu; r["gpu"] = gpu.probe_gpu()
except Exception as e: r["gpu"] = {"available": False, "state": "probe_error", "detail": str(e)}
import glob
r["broken_scripts"] = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.py"))):
    try: compile(open(f, encoding="utf-8").read(), f, "exec")
    except SyntaxError as e: r["broken_scripts"].append(os.path.basename(f) + ":" + str(e.lineno))
print(json.dumps(r))`;
const KIT = decodeURIComponent(new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
out.three = existsSync(join(KIT, 'vendor', 'three', 'three.module.min.js'));
function* blenderCandidates(env, platform) {
  if (env.VC_BLENDER) yield env.VC_BLENDER;
  yield platform === 'win32' ? 'blender.exe' : 'blender';

  if (platform === 'win32') {
    const roots = [env.ProgramW6432, env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean);
    if (env.LOCALAPPDATA) roots.push(join(env.LOCALAPPDATA, 'Programs'));
    // Software is often installed to "Program Files" on a second drive.
    for (const drive of 'DEF') roots.push(`${drive}:\\Program Files`);
    for (const root of new Set(roots)) {
      yield join(root, 'Blender', 'blender.exe');
      const vendor = join(root, 'Blender Foundation');
      yield join(vendor, 'blender.exe');
      let installs;
      try {
        installs = readdirSync(vendor, { withFileTypes: true });
      } catch { continue; }
      const names = installs.filter((entry) => entry.isDirectory() && /^blender\b/i.test(entry.name)).map((entry) => entry.name);
      names.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
      for (const name of names) yield join(vendor, name, 'blender.exe');
    }
  } else if (platform === 'darwin') {
    yield '/Applications/Blender.app/Contents/MacOS/Blender';
    if (env.HOME) yield join(env.HOME, 'Applications', 'Blender.app', 'Contents', 'MacOS', 'Blender');
  } else {
    yield* ['/usr/bin/blender', '/usr/local/bin/blender', '/opt/blender/blender', '/snap/bin/blender'];
  }
}

out.blender = false;
const triedBlender = new Set();
for (const bin of blenderCandidates(process.env, process.platform)) {
  if (triedBlender.has(bin)) continue;
  triedBlender.add(bin);
  const b = spawnSync(bin, ['--version'], { encoding: 'utf8', timeout: 4000, windowsHide: true });
  const version = b.status === 0 && b.stdout.split(/\r?\n/).find((line) => /^Blender\s+\d+/i.test(line));
  if (version) {
    out.blender = { available: true, path: bin, version: version.trim() };
    break;
  }
}
const py = spawnSync(PY, ['-c', probe, KIT], { encoding: 'utf8' });
out.python = py.status === 0 ? JSON.parse(py.stdout.trim().split(/\r?\n/).pop()) : false;
if (out.python) {
  for (const f of readdirSync(KIT).filter((n) => /\.(js|mjs)$/.test(n)).sort()) {
    const chk = spawnSync(process.execPath, ['--check', join(KIT, f)], { encoding: 'utf8' });
    if (chk.status !== 0) out.python.broken_scripts.push(f);
  }
}
if (out.python?.gpu) { out.gpu = out.python.gpu; delete out.python.gpu; }
console.log(JSON.stringify(out, null, 2));
const tips = [];
if (out.browserError) tips.push('Browser did not start: install one with `npx playwright install chromium`, or point VC_CHROME at chrome-headless-shell.');
if (out.ffmpeg === false) tips.push('No ffmpeg: frames can still be reviewed, but videos cannot be encoded. Set VC_FFMPEG or install ffmpeg.');
else if (!out.ffmpeg.h264) tips.push('ffmpeg has no libx264: deliver WebM (VP9 + Opus); convert to MP4 elsewhere.');
if (!out.blender) tips.push('Blender not found or did not report a version. For Cycles, set VC_BLENDER to the Blender executable or add it to PATH. Otherwise use the built-in renderer.');
if (out.gpu?.state === 'present_but_inaccessible') {
  tips.push('GPU tools are present, but device query failed (likely sandbox isolation). Ask the user to check `nvidia-smi` in a normal terminal; do not report this as "no GPU".');
} else if (out.gpu?.available && !out.gpu.voxcpm15_safe) {
  tips.push(`GPU resource guard: ${out.gpu.guard_note}. In interactive mode, inform the user and ask before running local GPU models (offer --engine edge + CPU word-alignment, --draft preview, or waiting).`);
}
if (!out.python) tips.push(`No Python (${PY}): songmap.py, shotlist.py and narrate.py need Python 3.9+ with NumPy. Set VC_PYTHON.`);
else {
  if (!out.python.numpy) tips.push('Python has no NumPy: pip install numpy (songmap.py, shotlist.py).');
  if (!out.python.voxcpm) tips.push(out.python.edge_tts
    ? 'No VoxCPM: narrate.py will fall back to Edge online voices (flatter, supports word-level sync). For local neural narration: pip install voxcpm (see references/voice.md).'
    : 'No narration engine: pip install voxcpm (local, natural) or edge-tts (online), or record the lines.');
  else if (!out.python.cuda) tips.push('VoxCPM is installed but PyTorch has no CUDA: narration works on CPU, several times slower than real time.');
  if (out.python.broken_scripts?.length) tips.push(`Kit scripts that do not compile: ${out.python.broken_scripts.join(', ')}. Fix them before use.`);
  if (!out.python.faster_whisper) tips.push('No faster-whisper: songmap.py --lyrics and VoxCPM word-timestamp checks are unavailable (Edge TTS still exports word boundaries natively).');
}
if (tips.length) console.log('\n' + tips.join('\n'));
