"""Process metrics for the 2026-11-30 stage-0 runs (no judgement of the picture; safe to report before the blind pick).

    python -X utf8 -I metrics_1130.py <eval_root>      # writes <eval_root>/metrics.json and prints a table

Per run: minutes, tool calls, image views (unique), renders, edits after the first look, skill pages read, example files
read (and whole scene.js reads), example-shell functions in the work, whether the plan notes answer the two questions
(what the viewer must see / the running world), and the final.mp4 duration, size and audio.
"""
import json
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

IMG = re.compile(r"\.(png|jpe?g|webp)$", re.I)
SHELL = re.compile(r"drawChapterTitle|drawStageBackground")
CODE = {".js", ".mjs", ".ts", ".py", ".html"}


def calls(session: Path):
    for line in session.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            o = json.loads(line)
        except ValueError:
            continue
        m = o.get("message") or {}
        if isinstance(m.get("content"), list):
            for p in m["content"]:
                if p.get("type") == "toolCall":
                    yield p["name"], p.get("arguments") or {}
        if m.get("role") == "assistant" and m.get("usage"):
            yield "_usage", m["usage"]


def probe(f: Path):
    if not f.is_file():
        return {}
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
                        "-of", "json", str(f)], capture_output=True, text=True)
    j = json.loads(r.stdout or "{}")
    v = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), {})
    return {"dur": round(float(j.get("format", {}).get("duration", 0)), 1), "res": f"{v.get('width')}x{v.get('height')}",
            "audio": any(s.get("codec_type") == "audio" for s in j.get("streams", []))}


def one(run: Path):
    meta = json.loads((run / "log/run.json").read_text(encoding="utf-8"))
    t = lambda k: datetime.fromisoformat(meta[k]) if meta.get(k) else None
    out = {"run": run.name, "min": round((t("end") - t("start")).total_seconds() / 60, 1) if t("end") else None,
           "calls": 0, "img": 0, "img_u": set(), "renders": 0, "edits_after_look": 0, "skill_pages": 0,
           "ex_files": 0, "ex_scene_whole": 0, "tokens": 0}
    looked = False
    for sess in sorted((run / "log").glob("session*.jsonl")):
        for name, a in calls(sess):
            if name == "_usage":
                out["tokens"] += a.get("totalTokens", 0) or 0
                continue
            out["calls"] += 1
            path = str(a.get("path", "")).replace("\\", "/")
            if name == "read" and IMG.search(path):
                out["img"] += 1
                out["img_u"].add(path)
                looked = True
            if name == "read" and "video-craft/" in path and "/examples/" not in path:
                out["skill_pages"] += 1
            if name == "read" and "/examples/" in path:
                out["ex_files"] += 1
                if path.endswith("scene.js") and not a.get("limit"):
                    out["ex_scene_whole"] += 1
            if name == "bash" and re.search(r"render|ffmpeg", str(a.get("command", ""))):
                out["renders"] += 1
            if name in ("write", "edit") and looked and not IMG.search(path):
                out["edits_after_look"] += 1
    out["img_u"] = len(out["img_u"])
    task = run / "task"
    code = [p for p in task.rglob("*") if p.suffix in CODE and "node_modules" not in p.parts and p.is_file()]
    out["shell_fn"] = sum(bool(SHELL.search(p.read_text(encoding="utf-8", errors="replace"))) for p in code)
    notes = " ".join(p.read_text(encoding="utf-8", errors="replace") for p in task.rglob("*.md")
                     if p.name not in ("REQUEST.md", "ENV.md") and "node_modules" not in p.parts)
    out["two_q"] = ("本体" in notes) + ("世界" in notes)
    out.update(probe(task / "output/final.mp4"))
    return out


def main():
    root = Path(sys.argv[1])
    rows = [one(r) for r in sorted((root / "runs").iterdir()) if (r / "log/run.json").is_file()]
    (root / "metrics.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    keys = ["run", "min", "calls", "img", "img_u", "renders", "edits_after_look", "skill_pages", "ex_files",
            "ex_scene_whole", "shell_fn", "two_q", "dur", "audio", "tokens"]
    print("\t".join(keys))
    for r in rows:
        print("\t".join(str(r.get(k, "")) for k in keys))


if __name__ == "__main__":
    main()
