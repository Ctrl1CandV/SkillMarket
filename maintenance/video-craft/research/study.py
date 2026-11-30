"""Fetch the shortlist for frame-level study, extract small study files, and delete the videos afterwards.

    python -X utf8 -I study.py fetch  <shortlist.json> <root> [--only id,id] [--max-gb 12]
    python -X utf8 -I study.py purge  <root> [--only id,id]      # delete video.mp4, keep the study files
    python -X utf8 -I study.py status <root>                     # what is on disk
    python -X utf8 -I study.py analyze <root>                    # recompute facts.json (no video needed)

For each work, <root>/<id>/ gets:
  video.mp4     <=1080p, works over 20 min only their first 10 min (clip_s in the shortlist). Deleted by purge.
  info.json     source url, title, duration, resolution, fps, file size
  shots.json    cut list from video-craft/kit/shotlist.py; shots.txt is its report
  sheet.jpg     contact sheet, one 320 px frame every few seconds (about 48 frames)
  keys/         one 960 px frame at the middle of each shot (at most 80, the longest shots when there are more)
  songmap/      for MVs: tempo, beats, sections from kit/songmap.py
The videos are for private study only: they stay on this machine and never go into the repo.
Storage rule (user, 2026-11-30): delete the videos once they have been studied; only the small files stay.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

PY = sys.executable
KIT = Path(__file__).resolve().parents[3] / "video-craft" / "kit"
PROXY = "http://127.0.0.1:7897"
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"


def sh(cmd, **kw):
    return subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8",
                          errors="replace", **kw)


def dir_gb(p):
    return sum(f.stat().st_size for f in Path(p).rglob("*") if f.is_file()) / 1e9


def download(w, d):
    out = d / "video.mp4"
    if out.is_file():
        return True, "cached"
    cmd = [PY, "-m", "yt_dlp", "--proxy", PROXY, "--no-playlist", "--no-progress", "-f",
           "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b", "--merge-output-format", "mp4",
           "--ffmpeg-location", str(Path(FFMPEG).parent), "-o", str(d / "video.%(ext)s")]
    if w.get("section"):  # [start, end] seconds, when the link holds more than the work (a whole event stream)
        cmd += ["--download-sections", f"*{w['section'][0]}-{w['section'][1]}", "--force-keyframes-at-cuts"]
    elif w["clip_s"] and w["length_s"] and w["clip_s"] < w["length_s"]:
        cmd += ["--download-sections", f"*0-{w['clip_s']}", "--force-keyframes-at-cuts"]
    if "vimeo.com" in w["watch_url"]:
        cmd += ["--referer", "https://vimeo.com/"]
    r = sh(cmd + [w["watch_url"]], timeout=3600)
    if not out.is_file():
        cand = sorted(d.glob("video.*"))
        cand = [c for c in cand if c.suffix in (".mkv", ".webm", ".mp4")]
        if cand:
            cand[0].rename(out)
    return out.is_file(), (r.stderr or r.stdout)[-600:]


def probe(path):
    j = json.loads(sh([FFPROBE, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)]).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    num, _, den = v.get("avg_frame_rate", "0/1").partition("/")
    return {"duration": round(float(j["format"]["duration"]), 2), "width": v["width"], "height": v["height"],
            "fps": round(float(num) / float(den or 1), 3), "vcodec": v["codec_name"],
            "audio": any(s["codec_type"] == "audio" for s in j["streams"]), "mb": round(path.stat().st_size / 1e6, 1)}


def extract(w, d, info):
    vid = d / "video.mp4"
    if not (d / "shots.json").is_file():
        r = sh([PY, "-X", "utf8", str(KIT / "shotlist.py"), str(vid), "--json", str(d / "shots.json")], timeout=3600)
        (d / "shots.txt").write_text(r.stdout + r.stderr, encoding="utf-8")
    if not (d / "sheet.jpg").is_file():
        step = max(1.0, info["duration"] / 48)
        sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-i", str(vid), "-vf",
            f"fps=1/{step:.3f},scale=320:-2,tile=6x8:padding=4:margin=4", "-frames:v", "1", "-q:v", "4",
            str(d / "sheet.jpg")], timeout=1800)
    keys = d / "keys"
    if not keys.is_dir() and (d / "shots.json").is_file():
        keys.mkdir()
        shots = json.loads((d / "shots.json").read_text(encoding="utf-8"))
        shots = shots.get("shots", shots) if isinstance(shots, dict) else shots
        pick = sorted(sorted(shots, key=lambda s: -s["len"])[:80], key=lambda s: s["t0"])
        for i, s in enumerate(pick):
            t = (s["t0"] + s["t1"]) / 2
            sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(vid), "-frames:v", "1",
                "-vf", "scale=960:-2", "-q:v", "4", str(keys / f"{i:02d}_{t:07.2f}s.jpg")], timeout=120)
    if w["group"] != "lesson" and info["audio"] and not (d / "songmap" / "songmap.json").is_file():
        wav = d / "_audio.wav"
        sh([FFMPEG, "-nostdin", "-v", "error", "-y", "-i", str(vid), "-vn", "-ac", "2", "-ar", "44100", str(wav)], timeout=600)
        sh([PY, "-X", "utf8", str(KIT / "songmap.py"), str(wav), str(d / "songmap")], timeout=1800)
        wav.unlink(missing_ok=True)
    analyze(d)


def analyze(d):
    """facts.json: measured numbers the study notes cite (palette, cut rhythm, cuts against the music)."""
    from PIL import Image
    shots = json.loads((d / "shots.json").read_text(encoding="utf-8"))
    shots = shots.get("shots", shots) if isinstance(shots, dict) else shots
    lens = sorted(s["len"] for s in shots)
    facts = {"shots": len(shots), "median_s": lens[len(lens) // 2] if lens else None,
             "under_1s": sum(1 for x in lens if x < 1), "over_6s": sum(1 for x in lens if x > 6)}
    keys = sorted((d / "keys").glob("*.jpg"))
    if keys:
        def top(img, n):
            q = img.convert("RGB").quantize(colors=n, method=Image.Quantize.MEDIANCUT)
            pal, counts = q.getpalette(), sorted(q.getcolors(), reverse=True)
            tot = sum(c for c, _ in counts)
            return [["#%02x%02x%02x" % tuple(pal[3 * i:3 * i + 3]), round(c / tot, 3)] for c, i in counts]
        small = [Image.open(k).convert("RGB").resize((96, 54)) for k in keys]
        # The overall palette comes from the contact sheet, sampled evenly in time; keys are one per shot,
        # so a film with few shots would be ruled by whichever shots happen to exist.
        tiles = small
        info = json.loads((d / "info.json").read_text(encoding="utf-8")) if (d / "info.json").is_file() else None
        if info and (d / "sheet.jpg").is_file():
            sh_img = Image.open(d / "sheet.jpg").convert("RGB")
            tw, th = 320, (sh_img.height - 36) // 8  # tile=6x8, padding 4, margin 4 (see extract)
            n = min(48, int(info["duration"] / max(1.0, info["duration"] / 48)))
            tiles = [sh_img.crop((4 + (i % 6) * (tw + 4), 4 + (i // 6) * (th + 4),
                                  4 + (i % 6) * (tw + 4) + tw, 4 + (i // 6) * (th + 4) + th)).resize((96, 54))
                     for i in range(n)]
        sheet = Image.new("RGB", (96, 54 * len(tiles)))
        for i, im in enumerate(tiles):
            sheet.paste(im, (0, 54 * i))
        facts["palette"] = top(sheet, 8)
        facts["key_palettes"] = {k.name: top(im, 4) for k, im in zip(keys, small)}
    sm = d / "songmap" / "songmap.json"
    if sm.is_file():
        song = json.loads(sm.read_text(encoding="utf-8"))
        cuts = [s["t0"] for s in shots[1:]]
        def near(grid, tol):
            import bisect
            hit = 0
            for c in cuts:
                i = bisect.bisect_left(grid, c)
                if any(0 <= j < len(grid) and abs(grid[j] - c) <= tol for j in (i - 1, i)):
                    hit += 1
            return round(hit / len(cuts), 3) if cuts else None
        beat = 60 / song["bpm"] if song.get("bpm") else None
        facts.update(bpm=song.get("bpm"), tempo=song.get("tempo"),
                     cuts_on_beat=near(song.get("beats", []), 0.07),  # within about two frames
                     cuts_on_downbeat=near(song.get("downbeats", []), 0.07),
                     chance_on_beat=round(min(1, 0.14 / beat), 3) if beat else None)
        if beat and song.get("beats") and len(cuts) > 2:
            # A video cut to the grid but offset from the detected beats scores low on cuts_on_beat.
            # beat_phase_r near 1 means the cuts keep one phase against the beat (cut to the music);
            # near 0 means they ignore it. beat_offset_ms is that phase; shot_len_whole_beats is the
            # share of inner shots whose length is a whole number of beats (within 0.15 beat).
            import cmath
            import math
            ph = [cmath.exp(2j * math.pi * (((c - song["beats"][0]) / beat) % 1)) for c in cuts]
            m = sum(ph) / len(ph)
            inner = [s["len"] / beat for s in shots[1:-1]]
            facts.update(beat_phase_r=round(abs(m), 2), beat_offset_ms=round(cmath.phase(m) / (2 * math.pi) * beat * 1000),
                         shot_len_whole_beats=round(sum(abs(x - round(x)) < 0.15 for x in inner) / len(inner), 2) if inner else None)
        facts.update(
                     sections=[[s["t0"], s["t1"], s["label"], s["character"]] for s in song.get("sections", [])])
    (d / "facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=1), encoding="utf-8")


def fetch(args):
    root = Path(args.root)
    root.mkdir(parents=True, exist_ok=True)
    # design pages are browsed, not downloaded; Vimeo refuses anonymous downloads and we do not log in
    works = [w for w in json.loads(Path(args.shortlist).read_text(encoding="utf-8"))
             if w["group"] != "design-browse" and "vimeo.com" not in (w["watch_url"] or "")]
    if args.only:
        keep = set(args.only.split(","))
        works = [w for w in works if w["id"] in keep]
    log = []
    for w in works:
        if dir_gb(root) > args.max_gb:
            print(f"stop: {root} holds more than {args.max_gb} GB; study and purge before fetching more", flush=True)
            break
        d = root / w["id"]
        d.mkdir(exist_ok=True)
        ok, msg = download(w, d)
        rec = {"id": w["id"], "group": w["group"], "ok": ok}
        if ok:
            info = probe(d / "video.mp4")
            info.update(id=w["id"], title=w["title"], url=w["watch_url"], group=w["group"], clip_s=w["clip_s"])
            (d / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
            extract(w, d, info)
            rec.update(mb=info["mb"], h=info["height"], dur=info["duration"])
        else:
            rec["error"] = msg.strip().splitlines()[-1] if msg.strip() else "no file"
        log.append(rec)
        print(json.dumps(rec, ensure_ascii=False), flush=True)
    (root / "fetch_log.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")


def purge(args):
    root = Path(args.root)
    keep = set(args.only.split(",")) if args.only else None
    freed = 0
    for v in root.glob("*/video.*"):
        if keep is None or v.parent.name in keep:
            freed += v.stat().st_size
            v.unlink()
    for p in root.glob("*/*.part"):
        freed += p.stat().st_size
        p.unlink()
    print(f"freed {freed / 1e9:.2f} GB; {root} now {dir_gb(root):.2f} GB")


def reanalyze(args):
    for d in sorted(Path(args.root).iterdir()):
        if (d / "shots.json").is_file():
            analyze(d)
    print("facts.json rewritten")


def status(args):
    root = Path(args.root)
    vids = list(root.glob("*/video.mp4"))
    print(f"{root}: {dir_gb(root):.2f} GB total, {len(vids)} videos ({sum(v.stat().st_size for v in vids) / 1e9:.2f} GB), "
          f"{sum(1 for _ in root.glob('*/sheet.jpg'))} contact sheets")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    f = sub.add_parser("fetch")
    f.add_argument("shortlist")
    f.add_argument("root")
    f.add_argument("--only", default="")
    f.add_argument("--max-gb", type=float, default=12)
    p = sub.add_parser("purge")
    p.add_argument("root")
    p.add_argument("--only", default="")
    s = sub.add_parser("status")
    s.add_argument("root")
    a = sub.add_parser("analyze")  # recompute facts.json from the small files; needs no video
    a.add_argument("root")
    args = ap.parse_args()
    {"fetch": fetch, "purge": purge, "status": status, "analyze": reanalyze}[args.cmd](args)


if __name__ == "__main__":
    main()
