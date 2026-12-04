"""Install the official Gemini API CLI (gemini-api) from its GitHub release.

Use this when the official install script fails (for example, on older
Windows PowerShell it can stop with "New-Guid" or "Expand-Archive" errors).
It downloads the release archive for this OS/CPU, checks it against the
release's checksums.txt, unpacks it and, on Windows, adds the folder to the
user PATH.

Usage:
    python -I install_gemini_api.py                 # latest release
    python -I install_gemini_api.py --version v0.5.1
    python -I install_gemini_api.py --no-path       # do not touch PATH
    python -I install_gemini_api.py --allow-unverified  # only when checksums are unavailable
"""
import argparse
import hashlib
import json
import os
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

REPO = "google-gemini/gemini-api-cli"
UA = {"User-Agent": "gemini-api-installer"}


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def asset_name():
    system = {"Windows": "Windows", "Linux": "Linux", "Darwin": "Darwin"}.get(platform.system())
    machine = platform.machine().lower()
    arch = {"amd64": "x86_64", "x86_64": "x86_64", "arm64": "arm64", "aarch64": "arm64"}.get(machine)
    if not system or not arch:
        sys.exit(f"Unsupported platform: {platform.system()} {platform.machine()}")
    ext = "zip" if system == "Windows" else "tar.gz"
    return f"gemini-api_{system}_{arch}.{ext}"


def default_dest():
    if platform.system() == "Windows":
        return Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData/Local") / "Programs" / "gemini-api"
    return Path.home() / ".local" / "bin"


def safe_extract(archive, dest):
    dest = dest.resolve()
    if archive.suffix == ".zip":
        with zipfile.ZipFile(archive) as z:
            for name in z.namelist():
                if not (dest / name).resolve().is_relative_to(dest):
                    sys.exit(f"Refusing unsafe path in archive: {name}")
            z.extractall(dest)
    else:
        with tarfile.open(archive) as t:
            t.extractall(dest, filter="data")


def add_user_path_windows(folder):
    script = (
        "$d = '" + str(folder).replace("'", "''") + "'; "
        "$p = [Environment]::GetEnvironmentVariable('PATH','User'); "
        "if (-not $p) { $p = '' }; "
        "if (($p -split ';') -notcontains $d) { "
        "[Environment]::SetEnvironmentVariable('PATH', ($p.TrimEnd(';') + ';' + $d).TrimStart(';'), 'User'); "
        "'added' } else { 'present' }"
    )
    out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                         capture_output=True, text=True, timeout=60)
    return out.stdout.strip() or out.stderr.strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", help="release tag, e.g. v0.5.1 (default: latest)")
    ap.add_argument("--dest", type=Path, default=default_dest())
    ap.add_argument("--no-path", action="store_true")
    ap.add_argument("--allow-unverified", action="store_true",
                    help="continue only if checksums.txt is missing or unavailable; never ignore a mismatch")
    args = ap.parse_args()
    if sys.version_info < (3, 9) or (platform.system() != "Windows" and not hasattr(tarfile, "data_filter")):
        sys.exit("Use Python 3.9+ on Windows, or Python 3.12+ (tarfile data filter) on macOS/Linux.")

    api = f"https://api.github.com/repos/{REPO}/releases/"
    release = json.loads(fetch(api + (f"tags/{args.version}" if args.version else "latest")))
    tag = release["tag_name"]
    assets = {a["name"]: a["browser_download_url"] for a in release.get("assets", [])}
    name = asset_name()
    if name not in assets:
        sys.exit(f"{tag} has no asset {name}; available: {', '.join(sorted(assets))}")

    sums = None
    problem = "release has no checksums.txt"
    if "checksums.txt" in assets:
        try:
            sums = fetch(assets["checksums.txt"]).decode("utf-8-sig")
        except OSError as exc:
            problem = f"could not download checksums.txt ({type(exc).__name__})"
        except UnicodeDecodeError:
            sys.exit("Invalid checksums.txt encoding; not installing.")
    if sums is None:
        if not args.allow_unverified:
            sys.exit(f"{problem}; not installing. Retry or explicitly use --allow-unverified.")
        print(f"warning: {problem}; installing without verification", file=sys.stderr)

    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / name
        archive.write_bytes(fetch(assets[name]))
        if sums is not None:
            entries = [line.split(maxsplit=1) for line in sums.splitlines()]
            expected = [parts[0].lower() for parts in entries
                        if len(parts) == 2 and parts[1].lstrip("*") == name]
            got = hashlib.sha256(archive.read_bytes()).hexdigest()
            if expected != [got]:
                sys.exit(f"Missing, ambiguous or mismatched checksum for {name}; not installing.")
            print(f"checksum ok ({got[:12]}...)")
        args.dest.mkdir(parents=True, exist_ok=True)
        safe_extract(archive, args.dest)

    exe = args.dest / ("gemini-api.exe" if platform.system() == "Windows" else "gemini-api")
    if not exe.exists():
        sys.exit(f"Archive unpacked but {exe} not found; inspect {args.dest}")
    if platform.system() != "Windows":
        exe.chmod(0o755)
    version = subprocess.run([str(exe), "version"], capture_output=True, text=True, timeout=30)
    print(f"installed {tag}: {exe}")
    print((version.stdout or version.stderr).strip())

    if platform.system() == "Windows" and not args.no_path:
        print(f"user PATH: {add_user_path_windows(args.dest)}")
        print("New terminals will find gemini-api; in the current shell use the full path above.")
    elif shutil.which("gemini-api") is None:
        print(f"Add {args.dest} to PATH, or call the full path above.")


if __name__ == "__main__":
    main()
