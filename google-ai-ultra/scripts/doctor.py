"""Read-only health check for the google-ai-ultra skill.

Checks gemini-api, the API key's *shape* (never its value), the official skill,
uv, and whether a Colab login token is actually stored. Makes no paid request.

Usage:
    python -I doctor.py                       # full check
    python -I doctor.py --env-file .env       # also inspect a .env file
    python -I doctor.py --skip-colab          # skip the slower Colab token check
"""
import argparse
import json
import os
import platform
import re
import shutil
import subprocess
from pathlib import Path

SECRET = re.compile(r"AIza[0-9A-Za-z_\-]{20,}|AQ\.[0-9A-Za-z_\-\.]{20,}|ya29\.[0-9A-Za-z_\-\.]+")
NAME_PREFIX = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*=")
COLAB_VERSION = os.environ.get("COLAB_CLI_VERSION", "0.8.0")
COLAB_SCOPES = 6  # openid, userinfo.email, userinfo.profile, colaboratory, drive.file, cloud-platform


def run(cmd, timeout=30, env=None):
    try:
        p = subprocess.run(cmd, capture_output=True, timeout=timeout, env=env)
    except (OSError, subprocess.TimeoutExpired) as e:
        return None, str(e)
    raw = p.stdout + p.stderr
    for enc in ("utf-8", "utf-16-le", "gbk"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", "replace")
    return p.returncode, SECRET.sub("<redacted>", text.replace("\x00", "").strip())


def show(label, ok, detail=""):
    mark = {True: "OK  ", False: "MISS", None: "INFO"}[ok]
    line = f"[{mark}] {label}"
    if detail:
        line += " -- " + detail.splitlines()[0][:170]
    print(line)


def describe_key(value):
    """Shape of a key without revealing it."""
    value = value.strip()
    if NAME_PREFIX.match(value):
        return False, f"value still contains a NAME= prefix ({value.split('=')[0]}=...); strip it"
    kind = "AIza" if value.startswith("AIza") else "AQ." if value.startswith("AQ.") else "unknown prefix"
    ok = kind != "unknown prefix" and len(value) >= 30 and not re.search(r"\s", value)
    return ok, f"length={len(value)}, prefix={kind}"


def find_gemini_api():
    exe = shutil.which("gemini-api")
    if exe:
        return exe, True
    if platform.system() == "Windows" and os.environ.get("LOCALAPPDATA"):
        p = Path(os.environ["LOCALAPPDATA"]) / "Programs" / "gemini-api" / "gemini-api.exe"
    else:
        p = Path.home() / ".local" / "bin" / "gemini-api"
    return (str(p), False) if p.exists() else (None, False)


def check_gemini_api():
    exe, on_path = find_gemini_api()
    if not exe:
        show("gemini-api installed", False, "run scripts/install_gemini_api.py (see SKILL.md step 1)")
        return
    code, out = run([exe, "version"])
    show("gemini-api installed", code == 0, out)
    if not on_path:
        show("gemini-api on PATH", None, f"not in this shell's PATH yet; call {exe}")
    code, out = run([exe, "whoami"])
    cred_lines = [ln.strip() for ln in out.splitlines() if re.search(r"--(api-key|access-token)\b", ln)]
    # whoami prints the source in brackets: [unset], [env], [keyring], [config], [flag]...
    is_set = any(re.search(r"\[\s*(?!unset\b)[a-z-]+\s*\]", ln) for ln in cred_lines)
    show("gemini-api credential", code == 0 and is_set,
         "; ".join(cred_lines) or out or "no credential found")


def check_key_env(env_file):
    val = os.environ.get("GEMINI_API_KEY")
    if val:
        ok, detail = describe_key(val)
        show("GEMINI_API_KEY in environment", ok, detail)
    else:
        show("GEMINI_API_KEY in environment", None, "not set (fine if stored with gemini-api configure)")
    if os.environ.get("GOOGLE_API_KEY") and not val:
        show("GOOGLE_API_KEY", None, "set, but gemini-api does NOT read it")
    if os.environ.get("GEMINI_ACCESS_TOKEN", "").startswith(("AIza", "AQ.")):
        show("GEMINI_ACCESS_TOKEN", False, "holds an API key; this gives a misleading 401, move it to GEMINI_API_KEY")
    if env_file:
        path = Path(env_file)
        if not path.is_file():
            show(f".env file {path}", False, "not found")
            return
        lines = [ln.strip() for ln in path.read_text(encoding="utf-8", errors="replace").splitlines()
                 if ln.strip() and not ln.strip().startswith("#")]
        seen = False
        for ln in lines:
            m = re.match(r"^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$", ln)
            name, value = (m.group(1), m.group(2)) if m else (None, ln)
            value = value.strip().strip('"').strip("'")
            looks_like_key = value.startswith(("AIza", "AQ."))
            if name == "GEMINI_API_KEY":
                ok, detail = describe_key(value)
                show(".env GEMINI_API_KEY", ok, detail)
                seen = True
            elif looks_like_key:
                _, detail = describe_key(value)
                where = f"variable {name}" if name else "a bare value"
                show(f".env key stored as {where}", False, detail + "; write it as GEMINI_API_KEY=<key>")
                seen = True
        if not seen:
            show(f".env {path.name}", False, "no GEMINI_API_KEY line found")


def check_skills():
    roots = [Path.home() / ".claude" / "skills", Path.home() / ".agents" / "skills",
             Path.home() / ".pi" / "agent" / "skills"]
    found = [str(r / "gemini-api-cli") for r in roots if (r / "gemini-api-cli" / "SKILL.md").is_file()]
    show("official skill gemini-api-cli", bool(found) or None,
         found[0] if found else "optional; npx skills add google-gemini/gemini-skills --skill gemini-api-cli --global")


def check_colab(skip):
    uvx = shutil.which("uvx")
    show("uv / uvx", bool(uvx), uvx or "install uv: https://docs.astral.sh/uv/")
    if platform.system() != "Windows":
        exe = shutil.which("colab")
        code, out = run([exe, "version"]) if exe else (None, "not installed: uv tool install google-colab-cli")
        show("colab installed", code == 0, out)
        if code == 0:
            print("       verify login with: colab whoami")
        return
    if skip or not uvx:
        return
    probe = (
        "import json, keyring\n"
        "t = keyring.get_password('google-colab-cli', 'oauth_token')\n"
        "r = {'present': bool(t)}\n"
        "if t:\n"
        "    try:\n"
        "        d = json.loads(t)\n"
        "        s = d.get('scopes') or d.get('scope') or []\n"
        "        s = s.split() if isinstance(s, str) else s\n"
        "        r.update(scopes=len(s), refresh_token=bool(d.get('refresh_token')))\n"
        "    except Exception as e:\n"
        "        r['parse_error'] = type(e).__name__\n"
        "print(json.dumps(r))\n"
    )
    env = dict(os.environ, PYTHON_KEYRING_BACKEND="keyrings.alt.Windows.EncryptedKeyring")
    code, out = run([uvx, "--from", f"google-colab-cli=={COLAB_VERSION}", "--with", "keyrings.alt",
                     "python", "-c", probe], timeout=300, env=env)
    last = next((ln for ln in reversed(out.splitlines()) if ln.startswith("{")), "")
    try:
        r = json.loads(last)
    except ValueError:
        show(f"colab {COLAB_VERSION} via uvx", False, out or "uvx failed")
        return
    show(f"colab {COLAB_VERSION} via uvx", True, "runs")
    if not r.get("present"):
        show("colab login token stored", False,
             "none; the user must sign in once in their own terminal (see SKILL.md step 3)")
    else:
        full = r.get("scopes", 0) >= COLAB_SCOPES and r.get("refresh_token")
        show("colab login token stored", bool(full),
             f"scopes={r.get('scopes')}, refresh_token={r.get('refresh_token')}"
             + ("" if full else "; incomplete consent, see references/troubleshooting.md"))


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("--env-file")
    ap.add_argument("--skip-colab", action="store_true")
    a = ap.parse_args()
    print("== google-ai-ultra doctor (read-only) ==")
    check_gemini_api()
    check_key_env(a.env_file)
    check_skills()
    check_colab(a.skip_colab)
    print("Billing: https://aistudio.google.com/billing ; Colab compute units: colab usage")
