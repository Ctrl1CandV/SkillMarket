"""Run gemini-api with one key from ~/.config/gemini-api/.env or an explicit file."""
import argparse
import os
import re
import stat
import subprocess
import sys
from pathlib import Path

KEY = re.compile(r'(?:AIza[A-Za-z0-9_-]{26,}|AQ\.[A-Za-z0-9_.-]{27,})\Z')
ASSIGNMENT = re.compile(r'(?:export\s+)?GEMINI_API_KEY([1-9][0-9]*)?\s*=\s*(.*)')


def global_file():
    return Path.home() / '.config/gemini-api/.env'


def file_keys(path, *, allow_empty=False):
    """Index 0 represents the original, unnumbered GEMINI_API_KEY."""
    if not stat.S_ISREG(path.stat().st_mode):
        raise ValueError('需要普通文件')
    keys = {}
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        match = ASSIGNMENT.fullmatch(line.strip())
        if not match:
            continue
        index = int(match[1] or 0)
        if index in keys:
            raise ValueError('同一个 Gemini key 变量有多条赋值')
        value = match[2].strip()
        if value.startswith(('"', "'")) and len(value) >= 2 and value.endswith(value[0]):
            value = value[1:-1]
        if not KEY.fullmatch(value):
            raise ValueError('Gemini key 格式不正确')
        keys[index] = value
    if not keys and not allow_empty:
        raise ValueError('缺少 Gemini key 赋值')
    return keys


def select_index(keys, index):
    if index is None:
        return min(keys)
    if index <= 0 or index not in keys:
        raise ValueError('没有指定编号的 Gemini key')
    return index


def file_key(path, index=None):
    keys = file_keys(path)
    return keys[select_index(keys, index)]


def key_environment(path, index):
    env = {k: v for k, v in os.environ.items() if not re.fullmatch(r'GEMINI_API_KEY[0-9]+', k)}
    env['GEMINI_API_KEY'] = file_key(path, index)
    return env


def import_keys(source):
    """User-initiated local import. Preserve the original file and any existing default."""
    incoming = file_keys(source)
    target = global_file()
    if target.is_symlink():
        raise ValueError('不写入链接')
    exists = target.exists()
    if exists and os.name != 'nt' and target.stat().st_mode & 0o077:
        raise ValueError('全局文件权限过宽')
    existing = file_keys(target, allow_empty=True) if exists else {}
    if any(i in existing and existing[i] != value for i, value in incoming.items()):
        raise ValueError('同名变量已有不同值')
    new = sorted(incoming.keys() - existing.keys())
    if new:
        target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        lines = [f'GEMINI_API_KEY{i or ""}={incoming[i]}\n' for i in new]
        # Append rather than replace: keep Windows ACLs, comments and unrelated settings.
        flags = os.O_WRONLY | os.O_APPEND | getattr(os, 'O_NOFOLLOW', 0)
        if not exists:
            flags |= os.O_CREAT | os.O_EXCL
        with os.fdopen(os.open(target, flags, 0o600), 'ab') as stream:
            prefix = '\n' if stream.tell() else ''
            stream.write((prefix + ''.join(lines)).encode('utf-8'))
    return len(new)


def gemini_exe():
    # A project-local executable must not receive a user's shared key on Windows.
    name = 'gemini-api.exe' if os.name == 'nt' else 'gemini-api'
    local = Path(os.environ.get('LOCALAPPDATA') or Path.home() / 'AppData/Local')
    default = local / 'Programs/gemini-api' if os.name == 'nt' else Path.home() / '.local/bin'
    folders = [Path(item.strip('"')) for item in os.get_exec_path()]
    for folder in [default, *folders]:
        exe = folder / name
        if not folder.is_absolute() or not exe.is_file() or not os.access(exe, os.X_OK):
            continue
        if exe.resolve().parent != Path.cwd().resolve():
            return str(exe)
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--key-index', type=int, help='select GEMINI_API_KEYn by positive number')
    parser.add_argument('--import-from', type=Path, help='add missing Gemini keys locally and exit; never overwrite')
    parser.add_argument('args', nargs=argparse.REMAINDER, help='[env_file] -- <gemini-api command>')
    args = parser.parse_args()
    if args.import_from is not None:
        if args.args or args.key_index is not None:
            parser.error('use --import-from FILE alone')
        try:
            count = import_keys(args.import_from)
        except (OSError, ValueError):
            parser.error('import failed; check file format, permissions and conflicting key names')
        print(f'Added {count} Gemini key(s) to ~/.config/gemini-api/.env.')
        return 0

    # Keep the original "file -- command" and "file command" forms.
    if not args.args:
        parser.error('supply [env_file] -- <gemini-api command>')
    first, *command = args.args
    path = global_file() if first == '--' else Path(first)
    if first != '--' and command[:1] == ['--']:
        command = command[1:]
    if not command:
        parser.error('supply a gemini-api subcommand')
    try:
        env = key_environment(path, args.key_index)
    except (OSError, ValueError):
        parser.error('cannot load the selected Gemini key; see gemini-setup.md')
    exe = gemini_exe()
    if not exe:
        parser.error('gemini-api not found; see gemini-setup.md')
    return subprocess.call([exe, *command], env=env)


if __name__ == '__main__':
    sys.exit(main())
