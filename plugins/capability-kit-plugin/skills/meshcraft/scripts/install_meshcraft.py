"""Install verified native Rust 3D CLI binaries (hullyeah, bonedry) for meshcraft.

Sculta runs zero-install via `npx -y sculta-3d` (~0.8 MB WASM) on Windows, macOS,
and Linux. This installer fetches the optional native binaries for Hullyeah
(mesh repair, ARAP UV packing, SDF-AO/ORM baking) and BoneDry (3D/2D rigging,
linkages, kinematics, animation) from their official GitHub Releases, verifies
each archive against the release SHA256SUMS file, unpacks only the CLI binary
into the user tool directory, and optionally adds that directory to Windows user
PATH.

Usage:
    python -I install_meshcraft.py                     # install pinned hullyeah + bonedry
    python -I install_meshcraft.py --only hullyeah     # install hullyeah only
    python -I install_meshcraft.py --only bonedry      # install bonedry only
    python -I install_meshcraft.py --latest            # use latest GitHub releases
    python -I install_meshcraft.py --check             # read-only local check (no network)
    python -I install_meshcraft.py --no-path           # do not modify Windows user PATH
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
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

UA = {"User-Agent": "capability-kit-meshcraft-installer"}

TOOLS = {
    "hullyeah": {
        "repo": "wrong-nebula/hullyeah",
        "default_tag": "v0.4.0",
        "checksums": ("SHA256SUMS-native.txt", "SHA256SUMS.txt"),
        "version_flag": "--version",
    },
    "bonedry": {
        "repo": "wrong-nebula/bonedry",
        "default_tag": "v0.2.0",
        "checksums": ("SHA256SUMS.txt",),
        "version_flag": "--version",
    },
}


def windows():
    return platform.system() == "Windows"


def default_dest():
    if windows():
        base = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData/Local")
        return Path(base) / "Programs" / "meshcraft"
    return Path.home() / ".local" / "bin"


def exe_name(tool):
    return f"{tool}.exe" if windows() else tool


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def resolve_latest_tag(repo):
    # Follow GitHub's web redirect /releases/latest -> /releases/tag/<tag> to avoid api.github.com 60/hr rate limits.
    req = urllib.request.Request(f"https://github.com/{repo}/releases/latest", headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        final_url = resp.geturl().rstrip("/")
    if "/releases/tag/" in final_url:
        return final_url.split("/releases/tag/", 1)[1]
    api_headers = dict(UA)
    tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if tok:
        api_headers["Authorization"] = f"Bearer {tok}"
    with urllib.request.urlopen(urllib.request.Request(f"https://api.github.com/repos/{repo}/releases/latest", headers=api_headers), timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))["tag_name"]


def platform_key():
    sys_name = platform.system()
    mach = platform.machine().lower()
    arch = {"amd64": "x86_64", "x86_64": "x86_64", "arm64": "arm64", "aarch64": "arm64"}.get(mach)
    if sys_name not in ("Windows", "Linux", "Darwin") or not arch:
        sys.exit(f"Unsupported platform: {sys_name} {platform.machine()}")
    return sys_name, arch


def candidate_assets(tool, tag):
    sys_name, arch = platform_key()
    if tool == "hullyeah":
        if sys_name == "Windows" and arch == "x86_64":
            return [f"hullyeah-{tag}-windows-x86_64.zip"]
        if sys_name == "Darwin" and arch == "arm64":
            return [f"hullyeah-{tag}-darwin-arm64-metal.tar.gz", f"hullyeah-{tag}-darwin-arm64.tar.gz"]
        if sys_name == "Linux" and arch == "x86_64":
            return [f"hullyeah-{tag}-linux-x86_64.tar.gz"]
        if sys_name == "Linux" and arch == "arm64":
            return [f"hullyeah-{tag}-linux-aarch64.tar.gz"]
    elif tool == "bonedry":
        if sys_name == "Windows" and arch == "x86_64":
            return ["bonedry-windows-x86_64.zip"]
        if sys_name == "Darwin" and arch == "arm64":
            return ["bonedry-macos-arm64.tar.gz"]
        if sys_name == "Darwin" and arch == "x86_64":
            return ["bonedry-macos-x86_64.tar.gz"]
        if sys_name == "Linux" and arch == "x86_64":
            return ["bonedry-linux-x86_64.tar.gz"]
        if sys_name == "Linux" and arch == "arm64":
            return ["bonedry-linux-arm64.tar.gz"]
    return []


def safe_extract(archive, dest):
    dest = dest.resolve()
    if archive.suffix == ".zip":
        with zipfile.ZipFile(archive) as zf:
            for member in zf.namelist():
                if not (dest / member).resolve().is_relative_to(dest):
                    sys.exit(f"Refusing unsafe path in archive: {member}")
            zf.extractall(dest)
    else:
        with tarfile.open(archive) as tf:
            tf.extractall(dest, filter="data")


def add_user_path_windows(folder):
    script = (
        "$d = '" + str(folder).replace("'", "''") + "'; "
        "$p = [Environment]::GetEnvironmentVariable('PATH','User'); "
        "if (-not $p) { $p = '' }; "
        "if (($p -split ';') -notcontains $d) { "
        "[Environment]::SetEnvironmentVariable('PATH', ($p.TrimEnd(';') + ';' + $d).TrimStart(';'), 'User'); "
        "'added' } else { 'present' }"
    )
    out = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
        capture_output=True, text=True, timeout=60,
    )
    return (out.stdout or out.stderr).strip()


def find_local_exe(tool, dest):
    candidate = dest / exe_name(tool)
    if candidate.is_file():
        return candidate
    found = shutil.which(exe_name(tool)) or shutil.which(tool)
    return Path(found) if found else None


def check_local(dest):
    sculta = shutil.which("sculta-3d") or shutil.which("sculta")
    npx = shutil.which("npx.cmd" if windows() else "npx") or shutil.which("npx")
    if sculta:
        print(f"[OK] sculta: {sculta}")
    elif npx:
        print(f"[INFO] sculta: zero-install via npx ({npx})")
    else:
        print("[MISS] sculta: neither sculta-3d nor npx found on PATH")
    for name in ("hullyeah", "bonedry"):
        exe = find_local_exe(name, dest)
        if not exe:
            print(f"[MISS] {name}: not found in {dest} or PATH")
            continue
        res = subprocess.run([str(exe), TOOLS[name]["version_flag"]], capture_output=True, text=True, timeout=15)
        ver = (res.stdout or res.stderr).strip().splitlines()[0] if (res.stdout or res.stderr).strip() else f"rc={res.returncode}"
        status = "OK" if res.returncode == 0 else "MISS"
        print(f"[{status}] {name}: {exe} ({ver})")


def install_one(tool, tag_override, use_latest, dest, allow_unverified):
    cfg = TOOLS[tool]
    repo = cfg["repo"]
    if tag_override:
        tag = tag_override
    elif use_latest:
        tag = resolve_latest_tag(repo)
    else:
        tag = cfg["default_tag"]

    base_dl = f"https://github.com/{repo}/releases/download/{tag}"
    candidates = candidate_assets(tool, tag)
    if not candidates:
        sys.exit(f"{tool} {tag} has no prebuilt asset mapping for {platform.system()} {platform.machine()}.")

    sums_text = None
    problem = f"{tool} {tag} has no checksums file"
    for sums_name in cfg["checksums"]:
        try:
            sums_text = fetch(f"{base_dl}/{sums_name}").decode("utf-8-sig")
            break
        except urllib.error.HTTPError as exc:
            problem = f"could not download {sums_name} (HTTP {exc.code})"
        except OSError as exc:
            problem = f"could not download {sums_name} ({type(exc).__name__})"
        except UnicodeDecodeError:
            sys.exit(f"Invalid {sums_name} encoding; refusing to install {tool}.")
    if sums_text is None:
        if not allow_unverified:
            sys.exit(f"{problem}; not installing {tool}. Retry or pass --allow-unverified.")
        print(f"warning: {problem}; installing {tool} without verification", file=sys.stderr)

    # Pick the first candidate listed in checksums (or first downloadable candidate if unverified).
    picked = None
    archive_bytes = None
    if sums_text is not None:
        available_in_sums = {
            parts[1].lstrip("*").strip()
            for line in sums_text.splitlines()
            for parts in [line.split(maxsplit=1)]
            if len(parts) == 2
        }
        picked = next((c for c in candidates if c in available_in_sums), None)
        if picked is None:
            sys.exit(f"{tool} {tag} checksums do not list any matching asset ({', '.join(candidates)}); available: {', '.join(sorted(available_in_sums))}")
        archive_bytes = fetch(f"{base_dl}/{picked}")
    else:
        for cand in candidates:
            try:
                archive_bytes = fetch(f"{base_dl}/{cand}")
                picked = cand
                break
            except urllib.error.HTTPError:
                continue
        if picked is None:
            sys.exit(f"{tool} {tag} has no downloadable asset matching {', '.join(candidates)}.")

    target_bin = exe_name(tool)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        archive = tmp_dir / picked
        archive.write_bytes(archive_bytes)
        if sums_text is not None:
            entries = [line.split(maxsplit=1) for line in sums_text.splitlines()]
            expected = [
                parts[0].lower()
                for parts in entries
                if len(parts) == 2 and parts[1].lstrip("*").strip() == picked
            ]
            got = hashlib.sha256(archive_bytes).hexdigest()
            if expected != [got]:
                sys.exit(f"Missing, ambiguous, or mismatched SHA-256 for {picked}; refusing to install {tool}.")
            print(f"{tool} {tag}: checksum ok ({got[:12]}...)")

        unpack_dir = tmp_dir / "unpack"
        unpack_dir.mkdir()
        safe_extract(archive, unpack_dir)

        matches = [p for p in unpack_dir.rglob(target_bin) if p.is_file() and p.name.lower() == target_bin.lower()]
        if len(matches) != 1:
            sys.exit(f"Expected 1 '{target_bin}' in {picked}, found {len(matches)}: {[str(m) for m in matches]}")

        dest.mkdir(parents=True, exist_ok=True)
        out_exe = dest / target_bin
        shutil.copy2(matches[0], out_exe)
        if not windows():
            out_exe.chmod(0o755)

    ver = subprocess.run([str(out_exe), cfg["version_flag"]], capture_output=True, text=True, timeout=30)
    if ver.returncode != 0:
        sys.exit(f"Installed {out_exe} but '{cfg['version_flag']}' failed (rc={ver.returncode}): {ver.stderr.strip()}")
    first_line = (ver.stdout or ver.stderr).strip().splitlines()[0]
    print(f"installed {tool} {tag}: {out_exe} ({first_line})")
    return out_exe


def main():
    ap = argparse.ArgumentParser(description="Install verified native Rust 3D tools for meshcraft.")
    ap.add_argument("--only", help="comma-separated subset: hullyeah, bonedry (default: both)")
    ap.add_argument("--hullyeah-version", help="pin Hullyeah release tag, e.g. v0.4.0")
    ap.add_argument("--bonedry-version", help="pin BoneDry release tag, e.g. v0.2.0")
    ap.add_argument("--latest", action="store_true", help="fetch GitHub latest releases instead of pinned tags")
    ap.add_argument("--dest", type=Path, default=default_dest(), help="install directory")
    ap.add_argument("--no-path", action="store_true", help="do not modify Windows user PATH")
    ap.add_argument("--allow-unverified", action="store_true",
                    help="continue only if release checksum file is missing; never ignore a mismatch")
    ap.add_argument("--check", action="store_true", help="read-only status check without downloading")
    args = ap.parse_args()

    if sys.version_info < (3, 9) or (not windows() and not hasattr(tarfile, "data_filter")):
        sys.exit("Use Python 3.9+ on Windows, or Python 3.12+ (tarfile data filter) on macOS/Linux.")

    if args.check:
        check_local(args.dest)
        return 0

    selected = [t.strip() for t in args.only.split(",")] if args.only else ["hullyeah", "bonedry"]
    unknown = set(selected).difference(TOOLS)
    if unknown:
        ap.error("--only accepts: " + ", ".join(TOOLS))

    overrides = {"hullyeah": args.hullyeah_version, "bonedry": args.bonedry_version}
    for tool in selected:
        install_one(tool, overrides[tool], args.latest, args.dest, args.allow_unverified)

    if windows() and not args.no_path:
        print(f"user PATH: {add_user_path_windows(args.dest)}")
        print("New terminals will find hullyeah/bonedry; in the current shell use the full path above.")
    elif not windows():
        print(f"Ensure {args.dest} is on PATH, or invoke binaries by full path.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
