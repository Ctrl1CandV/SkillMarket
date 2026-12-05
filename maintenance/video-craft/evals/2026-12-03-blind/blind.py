"""把三臂成片打乱成盲评页。
用法：python -X utf8 blind.py    （只比其中几臂时设环境变量 BLIND_ARMS=noskill,new）
输出（都在 VideoCraftLab/evals/2026-12-03-blind/ 下）：
  blind/index.html、blind/<题目>-<X|Y|Z>.mp4   给评审看
  blind-key.json                               对应关系，评完再打开
  blind-facts.json                             时长、分辨率、帧率、有无音轨、耗时（不含画面描述）
"""
import html
import json
import os
from pathlib import Path
import random
import shutil
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run_blind as rb  # noqa: E402

ROOT = rb.RUNS.parent
OUT = ROOT / f"blind{rb.SFX}"
ARMS = os.environ.get("BLIND_ARMS", "noskill,old,new").split(",")
LABELS = ["X", "Y", "Z"][: len(ARMS)]


def probe(mp4: Path) -> dict:
    raw = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate", "-of", "json", str(mp4),
    ])
    info = json.loads(raw)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    return {
        "seconds": round(float(info["format"]["duration"]), 2),
        "megabytes": round(int(info["format"]["size"]) / 1e6, 1),
        "size": f'{v.get("width")}x{v.get("height")}',
        "fps": v.get("r_frame_rate"),
        "audio": any(s["codec_type"] == "audio" for s in info["streams"]),
    }


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rng = random.SystemRandom()
    key, facts, body = {}, {}, []
    for task, request in rb.s.TASKS.items():
        order = ARMS[:]
        rng.shuffle(order)
        key[task] = dict(zip(LABELS, order))
        cells = []
        for label, arm in zip(LABELS, order):
            run = rb.RUNS / f"{task}-{arm}"
            src = run / "task/output/final.mp4"
            meta = json.loads((run / "log/run.json").read_text(encoding="utf-8")) if (run / "log/run.json").is_file() else {}
            fact = {"delivered": src.is_file(), "network_error_at_end": rb.network_failed(run), "resumed": bool(meta.get("resumed")), "timed_out": bool(meta.get("timed_out"))}
            if meta.get("start") and meta.get("end"):
                from datetime import datetime
                fact["minutes"] = round((datetime.fromisoformat(meta["end"]) - datetime.fromisoformat(meta["start"])).total_seconds() / 60, 1)
            if src.is_file():
                shutil.copyfile(src, OUT / f"{task}-{label}.mp4")
                fact.update(probe(src))
                cells.append(f'<div class="cell"><h3>{label}</h3><video controls preload="metadata" src="{task}-{label}.mp4"></video></div>')
            else:
                cells.append(f'<div class="cell"><h3>{label}</h3><p>没有交付成片</p></div>')
            facts[f"{task}-{label}"] = fact
        body.append(f'<h2>{task}</h2><p class="q">{html.escape(request)}</p><div class="row">{"".join(cells)}</div>')
    page = (
        '<!doctype html><meta charset="utf-8"><title>视频盲评 2026-12-03</title>'
        '<style>body{font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;margin:24px;background:#f4f4f2;color:#222}'
        'h2{margin:40px 0 4px}p.q{max-width:70em;color:#555;margin:0 0 12px}'
        f'.row{{display:grid;grid-template-columns:repeat({len(ARMS)},1fr);gap:16px}}'
        '.cell{background:#fff;border:1px solid #ddd;padding:10px}'
        '.cell h3{margin:0 0 8px}video{width:100%;background:#000}</style>'
        f'<h1>视频盲评</h1><p class="q">每题 {len(ARMS)} 个版本，顺序已打乱。每题请选一个最好的和一个最差的，愿意的话写一句原因；'
        '也可以留意不同题目之间是不是长得像。</p>' + "".join(body)
    )
    (OUT / "index.html").write_text(page, encoding="utf-8")
    (ROOT / f"blind-key{rb.SFX}.json").write_text(json.dumps(key, ensure_ascii=False, indent=2), encoding="utf-8")
    (ROOT / f"blind-facts{rb.SFX}.json").write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(facts, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
