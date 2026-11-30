"""Run pi agents in parallel to collect excellent videos and designs (study phase, 2026-11-29).

Usage:
    python collect.py <out_root> [--model openai-codex/gpt-6.2-sol] [--jobs 4] [--minutes 60] [--only a,b]
                      [--briefs BRIEFS.md] [--spec SPEC.md]

Each section of BRIEFS.md (## name) becomes one agent. An agent works in <out_root>/<name>/ with SPEC.md and BRIEF.md,
has web tools (pi-web-access is a package, so extensions stay on), and writes works.jsonl + notes.md there.
Text and links only: the spec forbids downloading videos.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"
PROXY = "http://127.0.0.1:7897"  # the session-injected proxy fails TLS on this machine; the system proxy works
PROMPT = ("请先阅读当前目录的 SPEC.md（采集规范）和 BRIEF.md（你的分工），然后联网检索、逐条核对，"
          "按规范在当前目录写出 works.jsonl 和 notes.md。中途不要停下来问问题，自己判断后做完。")


def briefs(path):
    text = Path(path).read_text(encoding="utf-8")
    parts = re.split(r"^## +(\S+)\s*$", text, flags=re.M)
    return {parts[i]: parts[i + 1].strip() for i in range(1, len(parts), 2)}


def run(name, brief, root: Path, model, minutes, spec):
    work, logs = root / name, root / name / "log"
    logs.mkdir(parents=True, exist_ok=True)
    (work / "SPEC.md").write_text(Path(spec).read_text(encoding="utf-8"), encoding="utf-8")
    (work / "BRIEF.md").write_text(f"# 你的分工：{name}\n\n{brief}\n", encoding="utf-8")
    cmd = ["node", str(PI_LAUNCHER), "--print", "--mode", "json", "--session", str(logs / "session.jsonl"),
           "--no-context-files", "--no-skills", "--model", model, "--", PROMPT]
    env = dict(os.environ, HTTPS_PROXY=PROXY, HTTP_PROXY=PROXY, https_proxy=PROXY, http_proxy=PROXY, PYTHONIOENCODING="utf-8")
    meta = {"name": name, "model": model, "start": datetime.now(timezone.utc).isoformat()}
    timed_out, code = False, None
    with (logs / "events.jsonl").open("wb") as out, (logs / "stderr.log").open("wb") as err:
        try:
            code = subprocess.run(cmd, cwd=work, env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=err,
                                  timeout=minutes * 60).returncode
        except subprocess.TimeoutExpired:
            timed_out = True
    rows, bad = 0, 0
    wj = work / "works.jsonl"
    if wj.is_file():
        for line in wj.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.strip():
                try:
                    json.loads(line)
                    rows += 1
                except ValueError:
                    bad += 1
    meta.update(end=datetime.now(timezone.utc).isoformat(), exit_code=code, timed_out=timed_out, works=rows, bad_lines=bad,
                notes=(work / "notes.md").is_file())
    (logs / "run.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[{name}] exit={code} timeout={timed_out} works={rows} bad={bad}", flush=True)
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("out", type=Path)
    ap.add_argument("--model", default="openai-codex/gpt-6.2-sol")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--minutes", type=int, default=60)
    ap.add_argument("--only", default="")
    ap.add_argument("--briefs", default=str(HERE / "BRIEFS.md"))
    ap.add_argument("--spec", default=str(HERE / "SPEC.md"))
    args = ap.parse_args()
    todo = briefs(args.briefs)
    if args.only:
        keep = set(args.only.split(","))
        todo = {k: v for k, v in todo.items() if k in keep}
    root = args.out.resolve()
    root.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        metas = list(pool.map(lambda kv: run(kv[0], kv[1], root, args.model, args.minutes, args.spec), todo.items()))
    (root / "collect.json").write_text(json.dumps(metas, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
