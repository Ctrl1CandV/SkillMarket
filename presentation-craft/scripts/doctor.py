#!/usr/bin/env python3
"""Read-only environment, browser, renderer and typography probe.

Does not install packages, launch desktop apps, or contact remote services.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys


def find_soffice(explicit=None):
    if explicit:
        p = Path(explicit)
        return str(p.resolve()) if p.is_file() else shutil.which(explicit)
    found = shutil.which('soffice') or shutil.which('libreoffice')
    if found:
        return found
    for key in ('ProgramFiles', 'ProgramFiles(x86)'):
        base = os.environ.get(key)
        if base:
            for name in ('soffice.com', 'soffice.exe'):
                p = Path(base) / 'LibreOffice' / 'program' / name
                if p.is_file():
                    return str(p)
    mac = Path('/Applications/LibreOffice.app/Contents/MacOS/soffice')
    return str(mac) if mac.is_file() else None


def find_browser(explicit=None):
    """Locate an installed Chromium-family browser without starting it."""
    candidates = [explicit, os.environ.get('PC_CHROME'), os.environ.get('FC_CHROME')]
    for name in ('chromium', 'chromium-browser', 'google-chrome', 'chrome', 'msedge'):
        candidates.append(shutil.which(name))
    if sys.platform == 'win32':
        for env_key in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'):
            base = os.environ.get(env_key)
            if not base:
                continue
            candidates.extend([
                str(Path(base) / 'Google' / 'Chrome' / 'Application' / 'chrome.exe'),
                str(Path(base) / 'Microsoft' / 'Edge' / 'Application' / 'msedge.exe'),
            ])
    elif sys.platform == 'darwin':
        candidates.extend([
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ])
    for item in candidates:
        if item and Path(item).is_file():
            return str(Path(item).resolve())
    return None


def powerpoint_com_status():
    """Inspect Python support and COM registration without starting PowerPoint."""
    status = {'available': False, 'python_support': False, 'registered': False,
              'probe': 'read-only registry and Python module lookup'}
    if sys.platform != 'win32':
        return status
    status['python_support'] = importlib.util.find_spec('win32com') is not None
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, r'PowerPoint.Application\CLSID') as key:
            clsid = winreg.QueryValueEx(key, '')[0]
        with winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, 'CLSID\\' + clsid + r'\LocalServer32') as key:
            server = winreg.QueryValueEx(key, '')[0]
        status['registered'] = bool(server)
    except OSError:
        pass
    status['available'] = status['python_support'] and status['registered']
    return status


FONT_CANDIDATES = {
    'cjk_sans': [
        ('Noto Sans SC', ('notosanssc', 'notosanscjksc', 'sourcehansanssc')),
        ('Source Han Sans SC', ('sourcehansanssc', 'sourcehansanscn')),
        ('PingFang SC', ('pingfang',)),
        ('HarmonyOS Sans SC', ('harmonyos_sans_sc', 'harmonyossanssc')),
        ('Microsoft YaHei', ('msyh',)),
        ('DengXian', ('deng.ttf', 'dengb.ttf')),
        ('SimHei', ('simhei',)),
    ],
    'cjk_serif': [
        ('Noto Serif SC', ('notoserifsc', 'notoserifcjksc', 'sourcehanserifsc')),
        ('Source Han Serif SC', ('sourcehanserifsc', 'sourcehanserifcn')),
        ('Songti SC', ('songti',)),
        ('STSong', ('stsong',)),
        ('SimSun', ('simsun',)),
        ('KaiTi', ('stkaiti', 'simkai', 'kaiti')),
    ],
    'latin_sans': [
        ('Inter', ('inter-', 'inter.ttf', 'inter[')),
        ('IBM Plex Sans', ('ibmplexsans',)),
        ('Segoe UI', ('segoeui',)),
        ('Noto Sans', ('notosans-regular', 'notosans-bold', 'notosans[')),
        ('Helvetica Neue', ('helveticaneue',)),
        ('Arial', ('arial.ttf', 'arialbd.ttf')),
        ('Calibri', ('calibri.ttf',)),
        ('Bahnschrift', ('bahnschrift',)),
    ],
    'latin_serif': [
        ('Georgia', ('georgia.ttf', 'georgiab.ttf')),
        ('Noto Serif', ('notoserif-regular', 'notoserif-bold')),
        ('Cambria', ('cambria.ttc', 'cambriab.ttf')),
        ('Times New Roman', ('times.ttf', 'timesbd.ttf')),
    ],
    'mono': [
        ('JetBrains Mono', ('jetbrainsmono',)),
        ('Cascadia Mono', ('cascadiamono', 'cascadiacode')),
        ('IBM Plex Mono', ('ibmplexmono',)),
        ('Consolas', ('consola.ttf', 'consolab.ttf')),
        ('Menlo', ('menlo',)),
        ('DejaVu Sans Mono', ('dejavusansmono',)),
    ],
}


def probe_fonts():
    """Scan standard OS font directories without touching any user config."""
    dirs = []
    if sys.platform == 'win32':
        windir = os.environ.get('WINDIR', r'C:\Windows')
        dirs.append(Path(windir) / 'Fonts')
        local = os.environ.get('LOCALAPPDATA')
        if local:
            dirs.append(Path(local) / 'Microsoft' / 'Windows' / 'Fonts')
    elif sys.platform == 'darwin':
        dirs.extend([Path('/System/Library/Fonts'), Path('/Library/Fonts'), Path.home() / 'Library' / 'Fonts'])
    else:
        dirs.extend([Path('/usr/share/fonts'), Path('/usr/local/share/fonts'), Path.home() / '.local' / 'share' / 'fonts'])
    names = set()
    for base in dirs:
        if not base.is_dir():
            continue
        try:
            for item in base.rglob('*'):
                if item.suffix.lower() in ('.ttf', '.ttc', '.otf'):
                    names.add(item.name.lower())
        except OSError:
            continue
    found = {}
    for role, options in FONT_CANDIDATES.items():
        matched = []
        for display, tokens in options:
            if any(any(tok in fname for fname in names) for tok in tokens):
                matched.append(display)
        found[role] = matched
    recommended = {
        'editorial_serif_pair': {
            'title_cjk': (found['cjk_serif'] or found['cjk_sans'] or ['Microsoft YaHei'])[0],
            'title_latin': (found['latin_serif'] or found['latin_sans'] or ['Georgia'])[0],
            'body_cjk': (found['cjk_sans'] or ['Microsoft YaHei'])[0],
            'body_latin': (found['latin_sans'] or ['Arial'])[0],
            'mono': (found['mono'] or ['Consolas'])[0],
        },
        'clean_sans_pair': {
            'title_cjk': (found['cjk_sans'] or ['Microsoft YaHei'])[0],
            'title_latin': (found['latin_sans'] or ['Segoe UI'])[0],
            'body_cjk': (found['cjk_sans'] or ['Microsoft YaHei'])[0],
            'body_latin': (found['latin_sans'] or ['Arial'])[0],
            'mono': (found['mono'] or ['Consolas'])[0],
        },
    }
    return {'installed': found, 'recommended_pairs': recommended}


def probe_node_modules(node):
    if not node:
        return {}, None
    extra_roots = [os.environ.get(k, '') for k in ('PC_NODE_MODULES', 'FC_NODE_MODULES', 'VC_NODE_MODULES', 'NODE_PATH')]
    code = (
        "const path=require('path');const fs=require('fs');"
        "const roots=process.argv.slice(1).flatMap(s=>s.split(path.delimiter)).filter(Boolean);"
        "const bases=[...roots, process.cwd(), path.resolve(__dirname || process.cwd())];"
        "const pkgs=['pptxgenjs','playwright-core','playwright','@slidev/cli'];"
        "const out={};"
        "for(const m of pkgs){"
        "  let found=null;"
        "  try{found=require.resolve(m)}catch{}"
        "  for(const b of bases){"
        "    if(found) break;"
        "    for(const cand of [b, path.join(b,'node_modules'), path.dirname(b)]){"
        "      try{found=require.resolve(m,{paths:[cand]});break}catch{}"
        "    }"
        "  }"
        "  out[m]=found;"
        "}"
        "process.stdout.write(JSON.stringify(out));"
    )
    try:
        result = subprocess.run(
            [node, '-e', code, *extra_roots],
            capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=15,
        )
        if result.returncode == 0 and result.stdout:
            return json.loads(result.stdout), None
        return {}, (result.stderr or '').strip()
    except (OSError, subprocess.TimeoutExpired, ValueError, TypeError) as exc:
        return {}, str(exc)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--node', help='Node executable; otherwise search PATH')
    parser.add_argument('--soffice', help='LibreOffice executable')
    parser.add_argument('--chrome', help='Chrome/Edge/Chromium executable')
    args = parser.parse_args()

    node = args.node or shutil.which('node')
    modules, probe_error = probe_node_modules(node)
    python_modules = {m: importlib.util.find_spec(m) is not None
                      for m in ('pptx', 'matplotlib', 'numpy', 'PIL', 'pymupdf', 'fitz', 'pdfplumber')}
    soffice = find_soffice(args.soffice)
    poppler = shutil.which('pdftoppm')
    pdftotext = shutil.which('pdftotext')
    browser = find_browser(args.chrome)
    powerpoint = powerpoint_com_status()
    fonts = probe_fonts()

    has_playwright = bool(modules.get('playwright-core') or modules.get('playwright'))
    html_to_pptx_ready = bool(node and modules.get('pptxgenjs') and has_playwright and browser)
    authoring_engines = []
    if html_to_pptx_ready:
        authoring_engines.append('html-to-pptx')
    if modules.get('pptxgenjs'):
        authoring_engines.append('pptxgenjs')
    if python_modules['pptx']:
        authoring_engines.append('python-pptx')

    renderers = (['libreoffice'] if soffice else []) + (['powerpoint'] if powerpoint['available'] else [])
    render_ready = bool(renderers and (poppler or python_modules['pymupdf'] or python_modules['fitz']))

    recommended_route = (
        'html-to-pptx (HTML/CSS Flexbox/Grid -> Playwright DOM measure -> editable PPTX)'
        if html_to_pptx_ready
        else ('slidekit (python-pptx high-level grid/flow kit)' if python_modules['pptx']
              else ('pptxgenjs (direct Node authoring)' if modules.get('pptxgenjs')
                    else 'install task-local pptxgenjs + playwright-core OR python-pptx'))
    )

    advice = None
    if not render_ready:
        advice = (
            'No PPTX office renderer here. Make at most one ordinary install attempt that the host permits '
            '(system package manager or the official installer). If that is not possible, stop there: '
            'do not unpack system packages, build a private runtime (proot, fakechroot, AppImage hunting) '
            'or probe system directories. Build the deck, use Chromium preview if html-to-pptx is available, '
            'run audit_pptx.py, and tell the user that office export rendering was not verified and which program '
            'they need to install.'
        )

    print(json.dumps({
        'python': sys.executable,
        'node': node,
        'browser': browser,
        'node_modules': modules,
        'python_modules': python_modules,
        'soffice': soffice,
        'pdftoppm': poppler,
        'pdftotext': pdftotext,
        'powerpoint_com': powerpoint,
        'html_to_pptx_ready': html_to_pptx_ready,
        'native_authoring_available': bool(authoring_engines),
        'native_authoring_engines': authoring_engines,
        'recommended_route': recommended_route,
        'pptx_visual_renderers': renderers,
        'pptx_visual_render_available': render_ready,
        'fonts': fonts,
        'no_renderer_advice': advice,
        'probe_error': probe_error,
        'note': 'Available dependencies/COM registration do not prove successful export, content, editability or visual quality.'
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    sys.exit(main())
