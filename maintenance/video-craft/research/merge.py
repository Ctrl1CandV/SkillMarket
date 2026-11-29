"""Merge the agents' works.jsonl into one catalog, drop duplicates, and print counts.

Usage:
    python merge.py <collect_root>

Writes <collect_root>/catalog.jsonl (one work per line, `found_by` lists the agents) and catalog.md (a table per category).
Duplicates: same normalized watch_url, or same normalized title + creator. Later copies add their recognition, techniques
and breakdowns to the first one.
"""
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlparse, parse_qs

CATS = ["lesson", "promo", "mv", "opener", "short", "design"]


def norm_url(u):
    if not u:
        return None
    p = urlparse(u.strip())
    host = p.netloc.lower().removeprefix("www.").removeprefix("m.")
    if host in ("youtube.com", "music.youtube.com") and p.path == "/watch":
        return "yt:" + (parse_qs(p.query).get("v") or [""])[0]
    if host == "youtu.be":
        return "yt:" + p.path.strip("/")
    if host == "bilibili.com":
        m = re.search(r"(BV\w+|av\d+)", p.path)
        if m:
            return "bili:" + m.group(1)
    return host + p.path.rstrip("/").lower()


def norm_text(s):
    return re.sub(r"[\W_]+", "", str(s or "").lower())


def main():
    root = Path(sys.argv[1])
    merged, by_key, bad = [], {}, 0
    for wj in sorted(root.glob("*/works.jsonl")):
        agent = wj.parent.name
        for line in wj.read_text(encoding="utf-8", errors="replace").splitlines():
            if not line.strip():
                continue
            try:
                w = json.loads(line)
            except ValueError:
                bad += 1
                continue
            keys = [k for k in (norm_url(w.get("watch_url")), "t:" + norm_text(w.get("title")) + "|" + norm_text(w.get("creator"))) if k]
            hit = next((by_key[k] for k in keys if k in by_key), None)
            if hit is None:
                w["found_by"] = [agent]
                merged.append(w)
                for k in keys:
                    by_key[k] = w
                continue
            hit["found_by"] = sorted(set(hit["found_by"]) | {agent})
            for field in ("recognition", "techniques", "breakdowns"):
                seen = {json.dumps(x, ensure_ascii=False, sort_keys=True) for x in hit.get(field) or []}
                for x in w.get(field) or []:
                    if json.dumps(x, ensure_ascii=False, sort_keys=True) not in seen:
                        hit.setdefault(field, []).append(x)
            hit["verified"] = bool(hit.get("verified")) or bool(w.get("verified"))
    with (root / "catalog.jsonl").open("w", encoding="utf-8") as f:
        for w in merged:
            f.write(json.dumps(w, ensure_ascii=False) + "\n")
    lines = [f"# 采集总表（{len(merged)} 条，去重后）", ""]
    for cat in CATS + sorted({w.get("category") for w in merged} - set(CATS) - {None}):
        rows = [w for w in merged if w.get("category") == cat]
        if not rows:
            continue
        ver = sum(1 for w in rows if w.get("verified"))
        lines += [f"## {cat}（{len(rows)} 条，已核对 {ver}）", "", "| 作品 | 作者 | 年 | 认可 | 观看 |", "|---|---|---|---|---|"]
        for w in sorted(rows, key=lambda w: (-(len(w.get("recognition") or [])), str(w.get("title")))):
            rec = "；".join(str(r.get("detail", ""))[:40] for r in (w.get("recognition") or [])[:2])
            url = w.get("watch_url") or ""
            lines.append(f"| {w.get('title')} | {w.get('creator')} | {w.get('year')} | {rec} | {url} |")
        lines.append("")
    (root / "catalog.md").write_text("\n".join(lines), encoding="utf-8")
    counts = {c: sum(1 for w in merged if w.get("category") == c) for c in CATS}
    print(json.dumps({"works": len(merged), "bad_lines": bad, "verified": sum(1 for w in merged if w.get("verified")),
                      "by_category": counts, "with_watch_url": sum(1 for w in merged if w.get("watch_url"))}, ensure_ascii=False))


if __name__ == "__main__":
    main()
