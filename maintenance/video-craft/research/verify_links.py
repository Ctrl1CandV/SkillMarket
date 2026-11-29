"""Check every YouTube / Bilibili / Vimeo watch_url via public oEmbed and view APIs: does it exist, does the title match.

Usage: python -X utf8 -I verify_links.py <catalog.jsonl> <out.json>
"""
import json, sys, re, urllib.request, urllib.parse, difflib
from concurrent.futures import ThreadPoolExecutor
PROXY = "http://127.0.0.1:7897"
op = urllib.request.build_opener(urllib.request.ProxyHandler({"http": PROXY, "https": PROXY}))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"}
def get(url):
    try:
        r = op.open(urllib.request.Request(url, headers=UA), timeout=25)
        return r.status, json.loads(r.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        return str(type(e).__name__), None
def norm(s): return re.sub(r"[\W_]+", "", str(s or "").lower())
def check(w):
    u = w["watch_url"]; h = urllib.parse.urlparse(u).netloc.lower()
    out = {"id": w["id"], "agent": w["found_by"][0], "url": u, "claimed": w["title"]}
    if "youtube" in h or "youtu.be" in h:
        st, j = get("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(u, safe=""))
        out.update(kind="yt", status=st, actual=(j or {}).get("title"), author=(j or {}).get("author_name"))
    elif "bilibili" in h:
        m = re.search(r"(BV\w+)", u)
        if not m: out.update(kind="bili", status="nobv"); return out
        st, j = get("https://api.bilibili.com/x/web-interface/view?bvid=" + m.group(1))
        d = (j or {}).get("data") or {}
        out.update(kind="bili", status=st if (j or {}).get("code", -1) == 0 else f"code{(j or {}).get('code')}",
                   actual=d.get("title"), author=(d.get("owner") or {}).get("name"), views=(d.get("stat") or {}).get("view"))
    elif "vimeo" in h:
        vid = re.search(r"(\d{5,})", u)
        st, j = get("https://vimeo.com/api/oembed.json?url=" + urllib.parse.quote("https://vimeo.com/" + (vid.group(1) if vid else ""), safe=""))
        out.update(kind="vimeo", status=st, actual=(j or {}).get("title"), author=(j or {}).get("author_name"))
    else:
        return None
    a, c = norm(out.get("actual")), norm(out["claimed"])
    out["sim"] = round(difflib.SequenceMatcher(None, a, c).ratio(), 2) if a else 0
    out["contains"] = bool(a and c and (c in a or a in c))
    return out
rows = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8") if l.strip()]
with ThreadPoolExecutor(8) as p:
    res = [r for r in p.map(check, [w for w in rows if w.get("watch_url")]) if r]
json.dump(res, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
import collections
print("by status:", collections.Counter((r["kind"], r.get("status")) for r in res))
bad = [r for r in res if r.get("status") != 200]
weak = [r for r in res if r.get("status") == 200 and not r["contains"] and r["sim"] < 0.5]
print("not ok:", len(bad)); [print("  ", r["agent"], r["id"], r.get("status"), r["url"]) for r in bad]
print("title mismatch?:", len(weak)); [print("  ", r["agent"], r["id"], r["sim"], "| claimed:", r["claimed"][:60], "| actual:", str(r.get("actual"))[:60], "|", r.get("author")) for r in weak]
