"""For award / list / press recognition: fetch source_url and see whether the page names the work (title or creator).

Usage: python -X utf8 -I verify_recognition.py <catalog.jsonl> <out.json>
Bilibili video pages are client-rendered, so their honors (排行榜, 入站必刷) need the view API instead; see JOURNAL 2026-11-30.
"""
import json, sys, re, urllib.request, urllib.parse, html, collections
from concurrent.futures import ThreadPoolExecutor
PROXY = "http://127.0.0.1:7897"
op = urllib.request.build_opener(urllib.request.ProxyHandler({"http": PROXY, "https": PROXY}))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36", "Accept-Language": "en,zh;q=0.8"}
cache = {}
def page(url):
    if url in cache: return cache[url]
    try:
        r = op.open(urllib.request.Request(url, headers=UA), timeout=30)
        raw = r.read(4_000_000); cs = r.headers.get_content_charset() or "utf-8"
        t = (r.status, html.unescape(raw.decode(cs, "replace")))
    except urllib.error.HTTPError as e: t = (e.code, "")
    except Exception as e: t = (type(e).__name__, "")
    cache[url] = t; return t
def n(s): return re.sub(r"[\W_]+", "", str(s or "").lower())
def tokens(w):
    out = set()
    for s in [w["title"], w.get("creator"), w.get("studio")]:
        for part in re.split(r"[／/|,，、:：()（）\-–—]+", str(s or "")):
            p = n(part)
            if len(p) >= 4 or (re.search(r"[\u3040-\u9fff]", p) and len(p) >= 2): out.add(p)
    return out
def check(job):
    w, r = job; st, txt = page(r["source_url"]); body = n(txt)
    toks = tokens(w); hit = sorted(t for t in toks if t in body)
    return {"id": w["id"], "agent": w["found_by"][0], "kind": r["kind"], "detail": r["detail"], "src": r["source_url"], "status": st,
            "title_hit": n(w["title"]) in body, "hits": hit}
rows = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8") if l.strip()]
jobs = [(w, r) for w in rows for r in (w.get("recognition") or []) if r.get("kind") != "views" and r.get("source_url")]
with ThreadPoolExecutor(8) as p: res = list(p.map(check, jobs))
json.dump(res, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
ok = [x for x in res if x["status"] == 200]
print("jobs", len(res), "fetched200", len(ok), "status:", collections.Counter(str(x["status"]) for x in res).most_common(8))
print("of fetched: title_hit", sum(x["title_hit"] for x in ok), "any_hit", sum(bool(x["hits"]) for x in ok), "no_hit", sum(not x["hits"] for x in ok))
print("no-hit by agent:", collections.Counter(x["agent"] for x in ok if not x["hits"]))
print("NO HIT (page fetched but never mentions title/creator):")
for x in ok:
    if not x["hits"]: print(" ", x["agent"], "|", x["id"], "|", x["detail"][:50], "|", x["src"])
print("works whose every non-views claim failed to fetch or match:")
byw = collections.defaultdict(list)
for x in res: byw[(x["agent"], x["id"])].append(x)
for k, xs in byw.items():
    if not any(x["status"] == 200 and x["hits"] for x in xs): print(" ", k, [str(x["status"]) for x in xs])
