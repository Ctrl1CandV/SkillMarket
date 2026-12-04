"""Run gemini-api with a literal API key from an explicitly selected project file."""
import argparse
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

KEY = re.compile(r'(?:AIza[A-Za-z0-9_-]{26,}|AQ\.[A-Za-z0-9_.-]{27,})\Z')
ASSIGNMENT = re.compile(r'^(?:export\s+)?GEMINI_API_KEY\s*=\s*(.*)$')


def file_key(path):
    """Parse one literal assignment, not a shell script; never print its value."""
    values = []
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        match = ASSIGNMENT.fullmatch(line.strip())
        if match:
            values.append(match[1].strip())
    if len(values) != 1:
        raise ValueError('缺少 GEMINI_API_KEY 赋值' if not values else '有多条 GEMINI_API_KEY 赋值')
    value = values[0]
    if value.startswith(('"', "'")) and len(value) >= 2 and value.endswith(value[0]):
        value = value[1:-1]
    if not KEY.fullmatch(value):
        raise ValueError('GEMINI_API_KEY 格式不像 API key')
    return value


def gemini_exe():
    path = (Path(os.environ.get('LOCALAPPDATA') or Path.home() / 'AppData/Local') / 'Programs/gemini-api/gemini-api.exe'
            if os.name == 'nt' else Path.home() / '.local/bin/gemini-api')
    return shutil.which('gemini-api') or (str(path) if path.is_file() else None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('env_file', type=Path)
    parser.add_argument('command', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = args.command[1:] if args.command[:1] == ['--'] else args.command
    if not command:
        parser.error('supply a gemini-api subcommand after the file')
    try:
        key = file_key(args.env_file)
    except (OSError, ValueError):
        parser.error('cannot load a valid GEMINI_API_KEY from the requested file; see gemini-setup.md')
    exe = gemini_exe()
    if not exe:
        parser.error('gemini-api not found; see gemini-setup.md')
    return subprocess.call([exe, *command], env=dict(os.environ, GEMINI_API_KEY=key))


if __name__ == '__main__':
    sys.exit(main())
