"""Audit with-skill vs no-skill runs and build an anonymized blind pack.

Usage:
    python audit_ab.py <eval_root>      # eval_root contains runs/<task>-<arm>/

Writes <eval_root>/audit/summary.json (+ 4 frames per run) and <eval_root>/blind/:
  <task>-X.mp4, <task>-Y.mp4 (arms shuffled per task with a fixed seed), <task>-XY.jpg (frames, X on the left),
  SEALED_KEY.json. Adapted from ../2026-11-26-stem-blind/audit_runs.py.
"""
from datetime import datetime
import json
from pathlib import Path
import random
import re
import shutil
import subprocess
import sys


SKILL_PATH = re.compile(r"(?:video-craft/|(?<![\w/.-]))(SKILL\.md|(?:references|examples|kit)/[\w./-]+\.(?:md|js|mjs|html|json|css|py))")


def parse_events(paths):
    s = {"tool_calls": 0, "images_read": 0, "input_tokens": 0, "output_tokens": 0, "cost_usd": 0.0, "skill_files_read": []}
    for path in paths:
        if not path.is_file():
            continue
        for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            if not raw.startswith("{"):
                continue
            try:
                ev = json.loads(raw)
            except Exception:
                continue
            t = ev.get("type", "")
            if t == "tool_execution_start":
                s["tool_calls"] += 1
                args = ev.get("args") or {}
                p = str(args.get("path") or args.get("file_path") or "").replace("\\", "/")
                if ev.get("toolName") == "read" and p:
                    if re.search(r"\.(png|jpe?g|webp)$", p, re.I):
                        s["images_read"] += 1
                    m = re.search(r"/video-craft/(.+)$", p)
                    if m:
                        s["skill_files_read"].append(m.group(1))
                # models often read the skill with sed/cat/grep from inside the snapshot folder
                cmd = str(args.get("command") or "").replace("\\", "/")
                if ev.get("toolName") == "bash" and "video-craft" in cmd:
                    s["skill_files_read"] += SKILL_PATH.findall(cmd)
            elif t == "message_end":
                u = (ev.get("message") or {}).get("usage") or {}
                s["input_tokens"] += int(u.get("input", 0) or 0)
                s["output_tokens"] += int(u.get("output", 0) or 0)
                c = u.get("cost")
                s["cost_usd"] += float(c.get("total", 0) or 0) if isinstance(c, dict) else float(c or 0)
    s["cost_usd"] = round(s["cost_usd"], 4)
    s["skill_files_read"] = sorted(set(s["skill_files_read"]))
    s["read_inspiration"] = any("inspiration.md" in f for f in s["skill_files_read"])
    s["read_examples"] = sorted({f.split("/")[1] for f in s["skill_files_read"] if f.startswith("examples/") and f.count("/") >= 2})
    return s


def probe(mp4: Path):
    if not mp4.is_file():
        return {"exists": False}
    try:
        info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(mp4)], text=True, encoding="utf-8"))
    except subprocess.CalledProcessError as e:
        return {"exists": True, "corrupt": True, "error": str(e)}
    st = info.get("streams", [])
    v = next((x for x in st if x.get("codec_type") == "video"), {})
    a = next((x for x in st if x.get("codec_type") == "audio"), {})
    out = {"exists": True, "bytes": mp4.stat().st_size, "duration_s": round(float(info.get("format", {}).get("duration", 0) or 0), 2),
           "width": v.get("width"), "height": v.get("height"), "fps": v.get("r_frame_rate"), "acodec": a.get("codec_name")}
    if a:
        p = subprocess.run(["ffmpeg", "-nostdin", "-i", str(mp4), "-af", "ebur128=peak=true", "-f", "null", "-"],
                           capture_output=True, text=True, encoding="utf-8", errors="ignore")
        i, pk = re.findall(r"I:\s*(-?\d+\.\d+)\s*LUFS", p.stderr), re.findall(r"Peak:\s*(-?\d+\.\d+)\s*dBFS", p.stderr)
        out.update(lufs=float(i[-1]) if i else None, true_peak=float(pk[-1]) if pk else None)
    return out


def frames(mp4: Path, out: Path, dur: float):
    out.mkdir(parents=True, exist_ok=True)
    res = []
    for k, f in enumerate([0.12, 0.38, 0.64, 0.9]):
        ts = round(dur * f, 2)
        dst = out / f"f{k + 1}_t{ts:05.2f}.png"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(ts), "-i", str(mp4), "-frames:v", "1", "-vf", "scale=960:-2", str(dst)])
        if dst.is_file():
            res.append(dst)
    return res


def main():
    root = Path(sys.argv[1]).resolve()
    audit, blind = root / "audit", root / "blind"
    audit.mkdir(parents=True, exist_ok=True)
    blind.mkdir(parents=True, exist_ok=True)
    recs, by_task = [], {}
    for run in sorted((root / "runs").iterdir()):
        mf = run / "log/run.json"
        if not mf.is_file():
            continue
        m = json.loads(mf.read_text(encoding="utf-8"))
        wall = None
        if m.get("end"):
            wall = round((datetime.fromisoformat(m["end"]) - datetime.fromisoformat(m["start"])).total_seconds() / 60, 1)
        mp4 = run / "task/output/final.mp4"
        media = probe(mp4)
        fr = frames(mp4, audit / run.name, media["duration_s"]) if media.get("duration_s") else []
        rec = {"id": run.name, "task": m["task"], "arm": m["arm"], "model": m["model"], "skill_rev": m.get("skill_rev"),
               "status": m.get("status"), "timed_out": m.get("timed_out"), "resumed": m.get("resumed", False), "wall_minutes": wall,
               **parse_events([run / "log/events.jsonl", run / "log/events-resume.jsonl"]), "media": media, "frames": [str(f) for f in fr]}
        recs.append(rec)
        by_task.setdefault(m["task"], []).append((rec, mp4, fr))
    rng = random.Random(20261128)
    key = {}
    for task, items in sorted(by_task.items()):
        items = items[:]
        rng.shuffle(items)
        key[task] = {}
        for label, (rec, mp4, fr) in zip("XY", items):
            key[task][label] = rec["id"]  # run name (e.g. ice-skill, ice-skill-old): two skill revs of one task stay apart
            if mp4.is_file():
                shutil.copy2(mp4, blind / f"{task}-{label}.mp4")
        if len(items) == 2 and all(len(fr) == 4 for _, _, fr in items):
            # 4 rows (time) x 2 columns (X | Y)
            ins = []
            for f in items[0][2] + items[1][2]:
                ins += ["-i", str(f)]
            layout = "|".join(f"{c * 960}_{r * 540}" for r in range(4) for c in range(2))
            order = "".join(f"[{i}:v]" for r in range(4) for i in (r, 4 + r))
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex",
                            f"{order}xstack=inputs=8:layout={layout}:fill=black", str(blind / f"{task}-XY.jpg")])
    (audit / "summary.json").write_text(json.dumps(recs, ensure_ascii=False, indent=2), encoding="utf-8")
    (blind / "SEALED_KEY.json").write_text(json.dumps(key, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"audited {len(recs)} runs -> {audit / 'summary.json'}; blind pack -> {blind}")


if __name__ == "__main__":
    main()
