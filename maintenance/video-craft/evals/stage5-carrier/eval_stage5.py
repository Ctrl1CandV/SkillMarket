"""Mechanical automated grader for Stage-5 carrier experiments (video-craft).

Usage:
    python -X utf8 eval_stage5.py <runs_dir> [--out <report_dir>]
"""
import argparse
from datetime import datetime
import json
import re
import sys
from pathlib import Path
import numpy as np
import librosa
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(REPO_ROOT / "maintenance/video-craft/research"))
import study

KIT = REPO_ROOT / "video-craft/kit"
PY = sys.executable
FFMPEG = study.FFMPEG

COPY_BANS_PROMO = [
    "Kroma", "Nori", "MODUL", "Aera", "OP-GRID", "BotArena", "两清", "开场提前十五分",
    "YOUR BRAND", "UNIT-04", "GRID ENGINE 04",
]
COPY_BANS_LESSON = [
    "九枚硬币", "斜拉极值", "光纤全反射", "det=0", "临界态已越过",
]


def parse_events(log_dir: Path) -> dict:
    tools = 0
    reads = []
    images = 0
    for name in ("events.jsonl", "events-resume.jsonl"):
        p = log_dir / name
        if not p.is_file():
            continue
        for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            if not line.startswith("{"):
                continue
            try:
                ev = json.loads(line)
            except Exception:
                continue
            if ev.get("type") == "tool_execution_start":
                tools += 1
                tname = ev.get("toolName", "")
                args = ev.get("args") or {}
                if tname == "read":
                    path = str(args.get("path", "")).replace("\\", "/")
                    reads.append(path)
                    if path.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                        images += 1
    skill_reads = sorted({r.split("video-craft/")[-1] for r in reads if "video-craft/" in r})
    return {"tool_calls": tools, "images_read": images, "skill_reads": skill_reads}


def check_vo_breath(task_dir: Path) -> dict:
    wavs = sorted(task_dir.rglob("vo/*.wav"))
    if not wavs:
        wavs = sorted(p for p in task_dir.rglob("*.wav") if "take" not in p.name and "_audio" not in p.name)
    if not wavs:
        return {"vo_files": 0, "max_lead_s": None, "clean_onset": False}
    leads = []
    for w in wavs:
        try:
            y, sr = librosa.load(str(w), sr=24000, mono=True)
            hop, win = int(sr * 0.01), int(sr * 0.02)
            rms = [20 * np.log10(np.sqrt(np.mean(y[i:i + win] ** 2)) + 1e-9) for i in range(0, max(1, len(y) - win), hop)]
            onset = 0
            for h in range(max(0, len(rms) - 6)):
                if np.mean(rms[h:h + 6]) > -22.0 and rms[h] > -24.0:
                    onset = h
                    break
            leads.append(round(onset * 0.01, 2))
        except Exception:
            pass
    max_lead = max(leads) if leads else None
    return {
        "vo_files": len(wavs),
        "leads_s": leads,
        "max_lead_s": max_lead,
        "clean_onset": (max_lead is not None and max_lead <= 0.30),
    }


def compute_bright_pct(keys_dir: Path, sheet_path: Path) -> float:
    imgs = sorted(keys_dir.glob("*.jpg")) if keys_dir.is_dir() else []
    if imgs:
        vals = []
        for p in imgs:
            arr = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32)
            luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
            vals.append(float(np.mean(luma >= 155.0)))
        return round(float(np.mean(vals)), 3)
    if not sheet_path.is_file():
        return 0.0
    arr = np.asarray(Image.open(sheet_path).convert("RGB"), dtype=np.float32)
    luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
    return round(float(np.mean(luma >= 155.0)), 3)


def eval_run(run_dir: Path, eval_dir: Path) -> dict:
    meta = json.loads((run_dir / "log/run.json").read_text(encoding="utf-8"))
    task = meta["task"]
    arm = meta["arm"]
    name = meta["name"]
    task_dir = run_dir / "task"
    vid = task_dir / "output/final.mp4"

    t0 = datetime.fromisoformat(meta["start"])
    t1 = datetime.fromisoformat(meta["end"])
    wall_min = round((t1 - t0).total_seconds() / 60.0, 2)
    proc = parse_events(run_dir / "log")

    rec = {
        "name": name, "task": task, "arm": arm, "rep": meta["rep"], "model": meta["model"],
        "wall_min": wall_min, "delivered": vid.is_file() and vid.stat().st_size > 20_000,
        **proc,
    }
    if not rec["delivered"]:
        rec["score"] = 0
        rec["checks"] = {}
        return rec

    d = eval_dir / name
    d.mkdir(parents=True, exist_ok=True)
    info = study.probe(vid)
    info.update(id=name, title=name, group="promo" if task == "boltbench" else "lesson", source=str(vid))
    (d / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")

    # shots + lesson check
    study.sh([PY, "-X", "utf8", str(KIT / "shotlist.py"), str(vid), "--json", str(d / "shots.json")], timeout=180)
    lesson_clean = None
    if task == "doppler":
        rl = study.sh([PY, "-X", "utf8", str(KIT / "shotlist.py"), str(vid), "--mode", "lesson"], timeout=180)
        ltxt = rl.stdout + rl.stderr
        (d / "lesson_check.txt").write_text(ltxt, encoding="utf-8")
        lesson_clean = ("nothing flagged" in ltxt.lower()) or ("dead" not in ltxt.lower() and "static" not in ltxt.lower())

    # 6x8 contact sheet
    step = max(1.0, info["duration"] / 48)
    study.sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-i", str(vid), "-vf",
              f"fps=1/{step:.3f},scale=320:-2,tile=6x8:padding=4:margin=4", "-frames:v", "1", "-q:v", "4",
              str(d / "sheet.jpg")], timeout=120)
    # keys
    keys = d / "keys"
    keys.mkdir(exist_ok=True)
    shots = json.loads((d / "shots.json").read_text(encoding="utf-8")).get("shots", [])
    for i, s in enumerate(shots[:24]):
        tm = (s["t0"] + s["t1"]) / 2
        study.sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-ss", f"{tm:.3f}", "-i", str(vid), "-frames:v", "1",
                  "-vf", "scale=960:-2", "-q:v", "4", str(keys / f"{i:02d}_{tm:07.2f}s.jpg")], timeout=60)
    bright_pct = compute_bright_pct(keys, d / "sheet.jpg")

    # Audio DSP
    wav = d / "_audio.wav"
    study.sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-i", str(vid), "-vn", "-ac", "2", "-ar", "44100", str(wav)], timeout=120)
    y, sr = librosa.load(str(wav), sr=44100, mono=True)
    wav.unlink(missing_ok=True)
    n_sec = max(1, int(len(y) // sr))
    bins = [20 * np.log10(np.sqrt(np.mean(y[i * sr:(i + 1) * sr] ** 2)) + 1e-9) for i in range(n_sec)]
    body_rms = max(bins[:-3]) if len(bins) > 3 else max(bins)
    tail_rms = float(np.mean(bins[-2:])) if len(bins) >= 2 else bins[-1]
    tail_drop_db = round(float(tail_rms - body_rms), 1)

    study.analyze(d)
    facts = json.loads((d / "facts.json").read_text(encoding="utf-8"))
    pal = facts.get("palette", [])
    lumas = [0.2126 * int(h[1:3], 16) + 0.7152 * int(h[3:5], 16) + 0.0722 * int(h[5:7], 16) for h, _ in pal]
    luma_span = round(max(lumas) - min(lumas)) if lumas else 0
    spm = round(facts["shots"] / max(0.1, info["duration"] / 60.0), 1)

    # Inspect generated code in task_dir
    code_text = ""
    for f in sorted(task_dir.rglob("*.js")) + sorted(task_dir.rglob("*.mjs")) + sorted(task_dir.rglob("*.html")):
        if "node_modules" in f.parts or "video-craft" in f.parts:
            continue
        code_text += "\n" + f.read_text(encoding="utf-8", errors="ignore")

    rec.update(
        dur=info["duration"], fps=info["fps"], mb=info["mb"],
        shots=facts["shots"], spm=spm, med_s=facts["median_s"],
        luma_span=luma_span, bright_pct=bright_pct, tail_drop_db=tail_drop_db,
    )

    if task in ("boltbench", "stride"):
        has_macro = bool(re.search(r"macroFocus|throughScreen|scale\s*\(\s*[^1,\)]|lerp\([^)]*1\.[6-9]|lerp\([^)]*2\.[0-9]|zoom|camScale", code_text))
        copied = [w for w in COPY_BANS_PROMO if re.search(rf"(?<![A-Za-z0-9_]){re.escape(w)}(?![A-Za-z0-9_])", code_text)]
        checks = {
            "fps_60": info["fps"] >= 55,
            "macro_ui": has_macro,
            "bright_or_contrast": bright_pct >= 0.40 or luma_span >= 150,
            "tail_drop": tail_drop_db <= -10.0,
            "no_skin_copy": len(copied) == 0,
        }
        rec["copied_hits"] = copied
    elif task == "wavelength":
        first_s = round(shots[0]["len"], 2) if shots else info["duration"]
        copied = [w for w in COPY_BANS_PROMO if re.search(rf"(?<![A-Za-z0-9_]){re.escape(w)}(?![A-Za-z0-9_])", code_text)]
        checks = {
            "fps_60": info["fps"] >= 55,
            "fast_hook": first_s <= 2.5 or spm >= 18.0,
            "bright_or_contrast": bright_pct >= 0.40 or luma_span >= 150,
            "tail_drop": tail_drop_db <= -10.0,
            "no_skin_copy": len(copied) == 0,
        }
        rec["first_s"] = first_s
        rec["copied_hits"] = copied
    else:
        uses_shell = bool(re.search(r"\b(drawChapterTitle|drawStageBackground)\s*\(", code_text))
        has_waves = bool(re.search(r"(wave|front|ring|circle|arc\s*\()", code_text, re.I)) and bool(re.search(r"(doppler|freq|pitch|lambda|speed|vel|ambulance|siren|救护车|波前|频率)", code_text, re.I))
        has_crossing = bool(re.search(r"(approach|recede|pass|before|after|接近|远离|经过|开过|擦身)", code_text, re.I))
        vo_info = check_vo_breath(task_dir)
        copied = [w for w in COPY_BANS_LESSON if w in code_text]
        checks = {
            "no_stem_shell": not uses_shell,
            "bright_stage": bright_pct >= 0.40,
            "continuous_physics": has_waves and bool(lesson_clean) and has_crossing,
            "clean_vo": vo_info["vo_files"] >= 2 and vo_info["clean_onset"],
            "no_skin_copy": len(copied) == 0,
        }
        rec["vo_info"] = vo_info
        rec["lesson_clean"] = lesson_clean
        rec["copied_hits"] = copied

    rec["checks"] = checks
    rec["score"] = sum(1 for v in checks.values() if v)
    return rec


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("runs_dir", type=Path)
    ap.add_argument("--out", type=Path)
    args = ap.parse_args()

    out_dir = args.out or (args.runs_dir.parent.parent / f"eval-{args.runs_dir.name}")
    out_dir.mkdir(parents=True, exist_ok=True)

    results = []
    for run_dir in sorted(args.runs_dir.iterdir()):
        if not (run_dir / "log/run.json").is_file():
            continue
        rec = eval_run(run_dir, out_dir)
        results.append(rec)
        chk = " ".join(f"{k}={'Y' if v else 'N'}" for k, v in rec.get("checks", {}).items())
        print(
            f"{rec['name']:32s} | deliv={int(rec['delivered'])} {rec['wall_min']:4.1f}m | "
            f"fps={rec.get('fps', 0):2.0f} sh={rec.get('shots', 0):2d}({rec.get('spm', 0):4.1f}/m) "
            f"dL={rec.get('luma_span', 0):3d} bri={rec.get('bright_pct', 0):.2f} drop={rec.get('tail_drop_db', 0):+5.1f}dB | "
            f"score={rec['score']}/5 [{chk}]"
        )

    # Aggregate by arm & by task
    arms = {}
    for r in results:
        a = arms.setdefault(r["arm"], {"n": 0, "delivered": 0, "by_task": {}, "all_scores": []})
        a["n"] += 1
        a["delivered"] += int(r["delivered"])
        a["all_scores"].append(r["score"])
        a["by_task"].setdefault(r["task"], []).append(r["score"])

    print("\n=== ARM SUMMARY ===")
    summary = {}
    for arm, st in sorted(arms.items()):
        avg_all = round(float(np.mean(st["all_scores"])), 2) if st["all_scores"] else 0.0
        task_avgs = {t: round(float(np.mean(sc)), 2) for t, sc in sorted(st["by_task"].items())}
        summary[arm] = {"n": st["n"], "delivered": st["delivered"], "avg_all": avg_all, "by_task": task_avgs}
        tstr = "  ".join(f"{t}={v:.2f}" for t, v in task_avgs.items())
        print(f"{arm:20s} | deliv={st['delivered']}/{st['n']} | TOTAL={avg_all:.2f}/5 | {tstr}")

    (out_dir / "stage5_metrics.json").write_text(
        json.dumps({"summary": summary, "runs": results}, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
