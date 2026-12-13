"""Inspect local capability-kit channels without installing or making API requests."""
import argparse
import base64
import codecs
import configparser
import json
import locale
import os
import platform
import re
import runpy
import shutil
import subprocess
import sys
from pathlib import Path

SKILLS = Path(__file__).resolve().parents[2]
GROUPS = ('local', 'gemini', 'colab', 'gpt', 'docvision', 'imagecraft', 'meshcraft')
COLAB_SCOPES = 6
# Load the shared parser without importing via PATH or writing a .pyc in the skill.
_GEMINI = runpy.run_path(str(Path(__file__).with_name('gemini_env.py')))
KEY, gemini_exe = _GEMINI['KEY'], _GEMINI['gemini_exe']
VERSION = re.compile(r'(?<![\w.])v?(\d+\.\d+\.\d+)(?![\w.])')
SETUP = 'capability-route/references/gemini-setup.md'
COLAB = 'gpu-borrow/SKILL.md'
GPT = 'imagecraft/references/cloud-fallback.md'
DV = 'docvision/references/local-setup.md'
PADDLE = 'docvision/references/remote-apis.md'
IC = 'imagecraft/references/deployment.md'
MC = 'meshcraft/SKILL.md'


def decode_output(raw, code_page=None):
    for bom, encoding in ((codecs.BOM_UTF32_LE, 'utf-32'), (codecs.BOM_UTF32_BE, 'utf-32'),
                          (codecs.BOM_UTF16_LE, 'utf-16'), (codecs.BOM_UTF16_BE, 'utf-16'),
                          (codecs.BOM_UTF8, 'utf-8-sig')):
        if raw.startswith(bom):
            return raw.decode(encoding, errors='replace')
    # getencoding() ignores UTF-8 mode; on older Windows Python use the ANSI page.
    system_page = code_page or ('mbcs' if os.name == 'nt' else locale.getpreferredencoding(False))
    for encoding in ('utf-8', system_page):
        try:
            return raw.decode(encoding)
        except (UnicodeDecodeError, LookupError):
            pass
    return raw.decode('utf-8', errors='replace')


def run(cmd, timeout=12):
    proc = subprocess.run(cmd, capture_output=True, stdin=subprocess.DEVNULL, timeout=timeout)
    return proc.returncode, decode_output(proc.stdout) + '\n' + decode_output(proc.stderr)


def which(name):
    return shutil.which(name)


def windows():
    return os.name == 'nt'


def app_local():
    return Path(os.environ.get('LOCALAPPDATA') or Path.home() / 'AppData' / 'Local')


def python_on_path():
    if not windows():
        return which('python') or which('python3')
    for directory in os.get_exec_path():
        path = Path(directory.strip('"'))
        if not directory or 'windowsapps' in (part.lower() for part in path.parts):
            continue  # Microsoft Store aliases are not interpreters.
        for name in ('python.exe', 'python3.exe'):
            exe = path / name
            if exe.is_file():
                return str(exe)
    return None


def known_version(exe, flag, name, hint):
    if not exe:
        return 'MISS', f'找不到 {name}；{hint}'
    code, out = run([exe, flag])
    version = VERSION.search(out) if code == 0 else None
    return ('OK', version[1] if version else '可执行，版本未识别') if code == 0 else (
        'MISS', f'{name} 退出码 {code}；{hint}')


def gemini_credential():
    exe = gemini_exe()
    if not exe:
        return 'MISS', f'未安装 CLI；见 {SETUP}。'
    # whoami resolves settings locally; never relay its output, even when masked.
    code, out = run([exe, 'whoami', '-o', 'json'])
    source = None
    if code == 0:
        try:
            data, _ = json.JSONDecoder().raw_decode(out.lstrip())
            source = data['credentials']['api-key']['source']
        except (ValueError, KeyError, TypeError):
            pass
    if source not in ('env', 'keyring', 'config', 'flag', 'unset'):
        return 'INFO', 'CLI 没有返回可识别的 API key 来源；请在自己的终端检查 whoami。'
    if source == 'unset':
        return 'MISS', f'CLI 自身未配置 key；使用文件时看 env_file。见 {SETUP}。'
    if source == 'env' and not KEY.fullmatch(os.environ.get('GEMINI_API_KEY', '')):
        return 'MISS', f'环境变量不像 API key；见 {SETUP}。'
    return 'OK', '已配置 API key（只核对来源，未验证服务端）。'


def gemini_env():
    value = os.environ.get('GEMINI_API_KEY', '')
    if value:
        return ('OK', '已设置，格式像 API key。') if KEY.fullmatch(value) else (
            'MISS', f'已设置，但格式不像 API key；见 {SETUP}。')
    if os.environ.get('GEMINI_ACCESS_TOKEN', '').startswith(('AIza', 'AQ.')):
        return 'MISS', f'API key 似乎放进了 GEMINI_ACCESS_TOKEN；见 {SETUP}。'
    if os.environ.get('GOOGLE_API_KEY'):
        return 'INFO', '只发现 GOOGLE_API_KEY；gemini-api 不读取它。'
    return 'INFO', '未设置；使用系统钥匙串时不需要。'


def gemini_env_file(path, key_index=None):
    source = '全局文件' if path is None else '指定文件'
    try:
        keys = _GEMINI['file_keys'](path or _GEMINI['global_file']())
        selected = _GEMINI['select_index'](keys, key_index)
    except FileNotFoundError:
        if path is None and key_index is None:
            return 'INFO', '未配置全局文件，不搜索项目 .env。'
        return 'MISS', f'{source}不存在；见 {SETUP}。'
    except OSError:
        return 'MISS', f'{source}不可读；见 {SETUP}。'
    except UnicodeDecodeError:
        return 'MISS', f'{source}不是 UTF-8；见 {SETUP}。'
    except ValueError as exc:
        return 'MISS', f'{source}：{exc}；见 {SETUP}。'
    return 'OK', f'{source}有 {len(keys)} 项，选用 GEMINI_API_KEY{selected or ""}，未验证服务端。'


def codex_exe():
    # npm on Windows installs a shell shim for Bash and a .cmd shim for Windows.
    return (which('codex.exe') or which('codex.cmd') if windows() else None) or which('codex')


def codex_login():
    exe = codex_exe()
    if not exe:
        return 'MISS', f'未安装 Codex；见 {GPT}。'
    code, out = run([exe, 'login', 'status'])
    if code == 0 and re.search(r'\blogged in using ChatGPT\b', out, re.I):
        return 'OK', 'ChatGPT 登录已就绪，未核对套餐和剩余额度。'
    if code == 0 and re.search(r'\b(?:api key|api token)\b', out, re.I):
        return 'MISS', f'当前为 API 登录，不是订阅登录；见 {GPT}。'
    if re.search(r'\bnot logged in\b', out, re.I):
        return 'MISS', f'未登录 ChatGPT；见 {GPT}。'
    return 'INFO', f'状态无法确认（退出码 {code}）；请在自己的终端运行 codex login status。'


def gpu_probe():
    fallback = Path('/usr/lib/wsl/lib/nvidia-smi')
    exe = which('nvidia-smi')
    if not exe and not windows() and fallback.is_file() and os.access(fallback, os.X_OK):
        exe = str(fallback)
    if exe:
        code, out = run([exe, '--query-gpu=name,memory.total', '--format=csv,noheader,nounits'])
        valid = re.findall(r'^([\w ().+/-]+),\s*(\d+)\s*$', out, re.M)
        if code == 0 and valid:
            return 'OK', '；'.join(f'{name.strip()}，{ram} MiB' for name, ram in valid)
        if 'no devices were found' not in out.lower():
            return 'INFO', '检测到 NVIDIA 工具，但当前环境访问不到显卡；在普通终端确认。'
    powershell = which('powershell') if windows() else None
    if powershell:
        code, out = run([powershell, '-NoProfile', '-NonInteractive', '-Command',
                         '$v = @(Get-CimInstance Win32_VideoController -ErrorAction Stop | '
                         'Select-Object -ExpandProperty Name); ConvertTo-Json -Compress -InputObject $v'])
        if code == 0:
            names = json.loads(out)
            if not names:
                return 'MISS', f'系统未枚举到显卡；需要 GPU 时见 {COLAB}。'
            names = [name for name in names if re.fullmatch(r'[\w ()+./-]{1,100}', name)]
            return 'INFO', '系统枚举到显卡' + ('（' + '、'.join(names) + '）' if names else '') + '；显存和计算能力未核实。'
    if not windows() and sys.platform.startswith('linux'):
        pci = Path('/sys/bus/pci/devices')
        if pci.is_dir():
            classes = [entry.read_text().strip() for entry in pci.glob('*/class')]
            if classes and not any(value.startswith('0x03') for value in classes):
                return 'MISS', f'系统未枚举到 PCI 显卡；需要 GPU 时见 {COLAB}。'
    return 'INFO', '没有可用的显卡数据；不等于没有显卡，在普通终端确认。'


def colab_store():
    # keyrings.alt.Windows.EncryptedKeyring uses the Windows keyring data root.
    base = os.environ.get('LOCALAPPDATA') or os.environ.get('ProgramData') or app_local()
    return Path(base) / 'Python Keyring/wincrypto_pass.cfg'


def decrypt_dpapi(value):
    import ctypes
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('data', ctypes.POINTER(ctypes.c_ubyte))]

    data = (ctypes.c_ubyte * len(value)).from_buffer_copy(value)
    src, dst = Blob(len(value), data), Blob()
    crypt = ctypes.WinDLL('crypt32', use_last_error=True).CryptUnprotectData
    crypt.argtypes = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
                      ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob)]
    crypt.restype = wintypes.BOOL
    local_free = ctypes.WinDLL('kernel32').LocalFree
    local_free.argtypes = [ctypes.c_void_p]
    local_free.restype = ctypes.c_void_p
    if not crypt(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(dst)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(dst.data, dst.size)
    finally:
        ctypes.memset(dst.data, 0, dst.size)
        local_free(dst.data)


def colab_token():
    if not windows():
        return 'INFO', '非 Windows 的系统钥匙串未探测；由用户用 colab whoami 核对。'
    path = colab_store()
    if not path.is_file():
        return 'MISS', f'找不到加密凭据文件；见 {COLAB} 的首次登录。'
    try:
        cfg = configparser.ConfigParser(interpolation=None)
        with path.open(encoding='utf-8-sig') as stream:
            cfg.read_file(stream)
        section = next((s for s in cfg.sections() if s.lower() in ('google_2dcolab_2dcli', 'google-colab-cli')), None)
        entry = next((cfg.get(section, n) for n in ('oauth_5ftoken', 'oauth_token') if section and cfg.has_option(section, n)), None)
        if not entry:
            return 'MISS', f'文件存在但没有 Colab token；见 {COLAB} 的首次登录。'
        token = json.loads(decrypt_dpapi(base64.b64decode(''.join(entry.split()), validate=True)))
        scopes = token.get('scopes') or token.get('scope') or []
        scopes = scopes.split() if isinstance(scopes, str) else scopes
        if not isinstance(scopes, list) or not all(isinstance(s, str) for s in scopes):
            raise ValueError('invalid scopes')
        count, refresh = len(set(scopes)), bool(token.get('refresh_token'))
    except (OSError, ValueError, AttributeError, configparser.Error) as exc:
        return 'INFO', f'凭据文件存在但无法解析或解密（{type(exc).__name__}）；见 {COLAB} 的首次登录。'
    detail = f'scopes={count}, refresh_token={refresh}'
    if count < COLAB_SCOPES or not refresh:
        return 'MISS', f'{detail}；见 {COLAB} 的首次登录，检查是否已同意全部权限。'
    return 'OK', detail + '；未验证有效期或计算单元。'


def present(path, directory, found, hint):
    exists = path.is_dir() if directory else path.is_file()
    return ('OK', found) if exists else ('MISS', f'未找到；见 {hint}。')


def read_object(path):
    with path.open(encoding='utf-8-sig') as stream:
        value = json.load(stream)
    if not isinstance(value, dict):
        raise ValueError('expected object')
    return value


def dv_data():
    if windows():
        base = os.environ.get('LOCALAPPDATA') or os.environ.get('APPDATA') or app_local()
    else:
        base = os.environ.get('XDG_DATA_HOME') or Path.home() / '.local/share'
    return absolute_storage(base) / 'docvision'


def absolute_storage(value):
    path = Path(value).expanduser()
    if not path.is_absolute():
        raise ValueError('configured path must be absolute')
    return path


def dv_config_path():
    override = os.environ.get('DOCVISION_CONFIG')
    if override:
        return absolute_storage(override)
    if windows():
        base = os.environ.get('APPDATA') or Path.home() / 'AppData/Roaming'
    else:
        base = os.environ.get('XDG_CONFIG_HOME') or Path.home() / '.config'
    return absolute_storage(base) / 'docvision/config.json'


def dv_env(engine):
    path = dv_config_path()
    cfg = read_object(path) if path.is_file() else {}
    if engine == 'core':
        config, fields = cfg.get('core', {}), ('python',)
    else:
        key = 'paddleocr' if engine == 'paddle' else engine
        config, fields = cfg.get('engines', {}).get(key, {}), ('python', 'exe')
    entries = [Path(config[field]) for field in fields if config.get(field)]
    if any(entry.is_file() for entry in entries):
        return 'OK', '配置中的入口存在，未试运行。'
    if any(p.is_dir() for p in (dv_data() / 'envs').glob(f'docvision-{engine}-*')):
        return 'INFO', f'发现独立环境目录但未确认活动绑定；见 {DV}。'
    if entries:
        return 'MISS', f'配置入口不存在；见 {DV}。'
    return 'MISS', f'未找到 {engine} 环境；见 {DV}。'


def dv_models():
    def stored(value):
        # Older relative model paths are relative to config.json, not the project.
        return cfg_path.parent / Path(value).expanduser()

    override = os.environ.get('DOCVISION_MODELS')
    if override:
        root = absolute_storage(override)
        candidates = [root / folder for folder in ('mineru', 'paddlex')]
    else:
        cfg_path = dv_config_path()
        cfg = read_object(cfg_path) if cfg_path.is_file() else {}
        explicit = cfg.get('models_dir')
        root = stored(explicit) if explicit else dv_data() / 'models'
        candidates = []
        for engine, folder, variable in (('mineru', 'mineru', 'MINERU_HOME'),
                                         ('paddleocr', 'paddlex', 'PADDLE_PDX_CACHE_HOME')):
            ecfg = cfg.get('engines', {}).get(engine, {})
            pin = ecfg.get('model_home')
            old_pin = ecfg.get('mineru_home') if engine == 'mineru' else None
            inherited = os.environ.get(variable)
            default = root / folder
            if pin:
                candidates.append(stored(pin))
            elif explicit:
                candidates.append(default)
            elif old_pin:
                candidates.append(stored(old_pin))
            elif inherited:
                candidates.append(absolute_storage(inherited))
            else:
                candidates.append(default if default.exists() else Path.home() / ('.' + folder))
    if any(path.is_dir() for path in candidates):
        return 'OK', '找到模型目录，未核对权重与档位。'
    return 'MISS', f'没有找到活动或默认的引擎模型目录；见 {DV}。'


def dv_credentials():
    explicit = os.environ.get('DOCVISION_ENV_FILE')
    if explicit is not None:
        return present(Path(explicit), False, 'DOCVISION_ENV_FILE 指定的文件存在，未读取。', PADDLE)
    override = os.environ.get('DOCVISION_CREDENTIALS')
    if override:
        path = absolute_storage(override)
        if path.exists() or path.is_symlink():
            return present(path, False, 'DOCVISION_CREDENTIALS 指定的文件存在，未读取。', PADDLE)
    if (dv_data() / 'credentials.env').is_file():
        return 'OK', '用户数据目录下的文件存在，未读取。'
    if (SKILLS / 'docvision/.credentials.env').is_file():
        return 'INFO', f'只发现旧位置的凭据文件，未读取；见 {PADDLE} 的迁移说明。'
    return 'MISS', f'未发现 PaddleOCR 凭据文件；如需云端复核，见 {PADDLE}。'


def ic_config():
    base = (app_local() if windows() else Path(os.environ.get('XDG_STATE_HOME') or Path.home() / '.local/state'))
    return Path(os.environ.get('IMAGECRAFT_HOME') or base / 'imagecraft').expanduser() / 'config.json'


def comfy_root():
    path = ic_config()
    if not path.is_file():
        return 'MISS', f'尚未绑定；见 {IC}。'
    cfg = read_object(path)
    root = Path(cfg.get('comfy_root', ''))
    if not root.is_absolute() or not root.is_dir():
        return 'MISS', f'绑定目录不存在或不是绝对路径；见 {IC}。'
    if cfg.get('schema') != 'imagecraft.config/1' or cfg.get('machine') != platform.node():
        return 'MISS', f'配置版本或机器不匹配，请重新绑定；见 {IC}。'
    return 'OK', '绑定目录存在，未检查服务、权重或推理。'


def tool(name, hint):
    return ('OK', '在 PATH 中。') if which(name) else ('MISS', f'找不到 {name}；{hint}')


def meshcraft_dir():
    return app_local() / 'Programs/meshcraft' if windows() else Path.home() / '.local/bin'


def meshcraft_exe(name):
    binary = f'{name}.exe' if windows() else name
    local = meshcraft_dir() / binary
    if local.is_file():
        return str(local)
    return (which(binary) if windows() else None) or which(name)


def sculta_probe():
    exe = (which('sculta-3d.cmd') or which('sculta-3d.exe') or which('sculta.exe') if windows() else None) or which('sculta-3d') or which('sculta')
    if exe:
        return known_version(exe, '--version', 'sculta-3d', f'见 {MC}。')
    npx = (which('npx.cmd') if windows() else None) or which('npx')
    if npx:
        return 'INFO', f'未全局安装；npx 可用，首次运行 npx -y sculta-3d 会拉取约 0.8 MB WASM；见 {MC}。'
    return 'MISS', f'找不到 sculta-3d 或 npx；见 {MC}。'


def local_python():
    if python_on_path():
        return 'OK', f'当前解释器 {platform.python_version()}；PATH 中有非商店占位项。'
    return 'INFO', f'当前解释器 {platform.python_version()}；PATH 无可确认的 Python，请使用解释器完整路径。'


def probes(env_file, key_index=None):
    return {
        'local': {
            'os': lambda: ('INFO', f'{platform.system()} {platform.release()} {platform.machine()}'),
            'python': local_python,
            'node': lambda: tool('node', f'按 {GPT} 准备 Codex 所需的 Node。'),
            'uv': lambda: tool('uv', f'按 {COLAB} 安装 uv。'),
            'ffmpeg': lambda: tool('ffmpeg', '按 soundgen/SKILL.md 核对产物，或从 ffmpeg.org 安装。'),
            'gpu': gpu_probe,
        },
        'gemini': {
            'cli': lambda: known_version(gemini_exe(), 'version', 'gemini-api', f'见 {SETUP}。'),
            'credential': gemini_credential,
            'environment': gemini_env,
            'env_file': lambda: gemini_env_file(env_file, key_index),
        },
        'colab': {
            'uv': lambda: tool('uv', f'按 {COLAB} 安装 uv。'),
            'uvx': lambda: tool('uvx', f'按 {COLAB} 安装 uv。'),
            'token': colab_token,
        },
        'gpt': {
            'cli': lambda: known_version(codex_exe(), '--version', 'Codex', f'见 {GPT}。'),
            'login': codex_login,
        },
        'docvision': {
            'entry': lambda: present(SKILLS / 'docvision/scripts/docvision.py', False, '入口存在。', DV),
            'core_env': lambda: dv_env('core'),
            'mineru_env': lambda: dv_env('mineru'),
            'paddle_env': lambda: dv_env('paddle'),
            'models': dv_models,
            'paddle_token_file': dv_credentials,
        },
        'imagecraft': {
            'binding': lambda: present(ic_config(), False, '配置文件存在。', IC),
            'comfy_root': comfy_root,
        },
        'meshcraft': {
            'sculta': sculta_probe,
            'hullyeah': lambda: known_version(meshcraft_exe('hullyeah'), '--version', 'hullyeah', f'见 {MC} 按需安装。'),
            'bonedry': lambda: known_version(meshcraft_exe('bonedry'), '--version', 'bonedry', f'见 {MC} 按需安装。'),
        },
    }


def route_rows(groups, require_file=False):
    def ok(group, item):
        return groups.get(group, {}).get(item, {}).get('status') == 'OK'

    def route(id_, task, choices):
        available, missing = [], []
        for name, ready, condition in choices:
            (available if ready else missing).append(name + ('：' + condition if condition else ''))
        return dict(id=id_, task=task, available=available, missing=missing)

    gemini_cli = ok('gemini', 'cli')
    direct = not require_file and ok('gemini', 'credential')
    gemini = gemini_cli and (direct or ok('gemini', 'env_file'))
    if gemini_cli and direct:
        gemini_need = '仍需上传授权及预算'
    elif gemini:
        gemini_need = '需用 gemini_env.py 加载文件中的 key，并确认上传与预算'
    else:
        gemini_need = '需确认 CLI 与 API key'
    entry = ok('docvision', 'entry')
    core = entry and ok('docvision', 'core_env')
    ocr = entry and ok('docvision', 'models') and (ok('docvision', 'mineru_env') or ok('docvision', 'paddle_env'))
    paddle = entry and ok('docvision', 'paddle_token_file')
    comfy = ok('imagecraft', 'comfy_root')
    gpt = ok('gpt', 'cli') and ok('gpt', 'login')
    colab = ok('colab', 'uvx') and ok('colab', 'token')
    sculta_item = groups.get('meshcraft', {}).get('sculta', {})
    sculta_direct = sculta_item.get('status') == 'OK'
    sculta_npx = sculta_item.get('status') == 'INFO' and 'npx 可用' in sculta_item.get('detail', '')
    hullyeah = ok('meshcraft', 'hullyeah')
    bonedry = ok('meshcraft', 'bonedry')
    return [
        route('read', '读 PDF、扫描件和截图', [
            ('数字 PDF 文字层', core, '仅数字版' if core else '需确认 docvision core'),
            ('本机 OCR', ocr, '需单页验收' if ocr else '需确认 OCR 环境和模型'),
            ('PaddleOCR API 复核', paddle, '需核对 token、额度及上传授权' if paddle else '需确认凭据文件')]),
        route('figures', '看懂图表、架构图', [
            ('打开原图', False, '需确认当前会话能看图'), ('Gemini 分析', gemini, gemini_need)]),
        route('image', '生成图片', [
            ('代码绘制', True, '适合精确或可编辑的图'),
            ('本机 ComfyUI', comfy, '需确认显存、权重和服务' if comfy else '需确认绑定、显卡和权重'),
            ('GPT 订阅', gpt, '需核对额度及上传授权' if gpt else '需确认 ChatGPT 登录'),
            ('Gemini 图片', gemini, gemini_need)]),
        route('mesh3d', '轻量 3D 建模、烘焙与动画', [
            ('Sculta 建模', sculta_direct or sculta_npx,
             '已全局就绪' if sculta_direct else ('首次 npx -y sculta-3d 会拉取约 0.8 MB WASM' if sculta_npx else '需确认 Node/npx 或全局 sculta-3d')),
            ('Hullyeah 展 UV 与烘焙 AO', hullyeah, '' if hullyeah else '按 meshcraft/SKILL.md 按需安装'),
            ('BoneDry 骨骼与机构动画', bonedry, '' if bonedry else '按 meshcraft/SKILL.md 按需安装')]),
        route('video', '生成视频片段', [('Gemini 视频', gemini, gemini_need), ('本机视频模型', False, '未接入')]),
        route('music', '配乐', [('已有授权音乐', False, '需确认素材和许可'), ('Gemini 音乐', gemini, gemini_need)]),
        route('speech', '旁白和语音', [('video-craft 本机语音', False, '需确认已部署'), ('Gemini 语音', gemini, gemini_need)]),
        route('transcribe', '音视频转写', [('Gemini 转写', gemini, gemini_need)]),
        route('gpu', '借 GPU 跑脚本', [('Colab', colab, '需确认余额及 GPU 配额' if colab else '需确认 uvx 与登录')]),
    ]


def inventory(groups, env_file=None, key_index=None):
    report = {}
    for group, checks in probes(env_file, key_index).items():
        if group not in groups:
            continue
        report[group] = {}
        for id_, check in checks.items():
            try:
                status, detail = check()
            except Exception as exc:
                # Exception messages can include paths, secrets, or subprocess output.
                status, detail = 'INFO', f'探测未完成（{type(exc).__name__}）；其他检查继续。'
            report[group][id_] = dict(status=status, detail=detail)
    routes = route_rows(report, require_file=env_file is not None or key_index is not None)
    return dict(schema='capability-kit.inventory/1', groups=report, routes=routes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', help='comma-separated groups: ' + ', '.join(GROUPS))
    parser.add_argument('--env-file', type=Path, help='use this file instead of ~/.config/gemini-api/.env')
    parser.add_argument('--key-index', type=int, help='check GEMINI_API_KEYn by positive number')
    parser.add_argument('--json', action='store_true', help='output capability-kit.inventory/1')
    args = parser.parse_args()
    only = [name.strip() for name in args.only.split(',')] if args.only is not None else GROUPS
    unknown = set(only).difference(GROUPS)
    if unknown:
        parser.error('--only accepts: ' + ', '.join(GROUPS))
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    data = inventory(only, args.env_file, args.key_index)
    if args.json:
        print(json.dumps(data, ensure_ascii=False, indent=2))
    else:
        for group, checks in data['groups'].items():
            print(f'== {group} ==')
            for name, item in checks.items():
                print(f"[{item['status']}] {name} — {item['detail']}")
        print('== 现在能做什么（未检查的条件不算就绪） ==')
        for row in data['routes']:
            print(f"{row['task']}：候选 {'；'.join(row['available']) or '无'}；待确认 {'；'.join(row['missing']) or '无'}。")
    return 0


if __name__ == '__main__':
    sys.exit(main())
