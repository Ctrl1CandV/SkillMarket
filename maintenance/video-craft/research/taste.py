"""Blind taste screening page: the user watches highlight segments and rates them; ratings land in a file.

    python -X utf8 -I taste.py build <items.json> <out_dir> [--focus ids.json]   # writes out_dir/index.html (+ items.json copy)
    python -X utf8 -I taste.py serve <out_dir> [--port 8765]     # http://localhost:8765 ; POST /save -> ratings.json

items.json: a list of {"id", "title", "creator", "year", "group", "url", "t0", "t1", "why"}. YouTube and Bilibili
urls play inline from t0 (YouTube also stops at t1); other urls open in a new tab. Order is shuffled with a fixed
seed, and title, creator and why stay hidden until the item is rated, so fame does not steer the score.
--focus takes a JSON list of ids: the page then opens on just those, in that order, with a switch to show all.
"""
import argparse
import http.server
import json
from pathlib import Path
import random
import shutil

PAGE = r"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>片段打分</title>
<style>
:root{--bg:#f4f2ee;--ink:#1d1d1b;--mute:#76726a;--line:#d9d5cc;--card:#fff;--a:#c2410c;--b:#2f6f4f;--c:#8a8579}
@media (prefers-color-scheme:dark){:root{--bg:#141413;--ink:#ecebe6;--mute:#9a968c;--line:#33312d;--card:#1d1c1a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
header b{font-size:17px}#prog{color:var(--mute)}#saved{color:var(--b);font-size:13px}
main{max-width:920px;margin:0 auto;padding:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:0 0 18px;overflow:hidden}
.card.done{opacity:.72}.top{display:flex;justify-content:space-between;padding:10px 14px;color:var(--mute);font-size:13px}
.frame{aspect-ratio:16/9;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff}
.frame iframe{width:100%;height:100%;border:0}.frame span{font-size:15px;opacity:.85}
.row{display:flex;gap:8px;flex-wrap:wrap;padding:12px 14px;align-items:center}
button{font:inherit;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:7px;padding:6px 14px;cursor:pointer}
button.on[data-r="3"]{background:var(--a);color:#fff;border-color:var(--a)}button.on[data-r="2"]{background:var(--b);color:#fff;border-color:var(--b)}
button.on[data-r="1"]{background:var(--c);color:#fff;border-color:var(--c)}
.tag{font-size:13px;padding:3px 10px}.tag.on{background:var(--ink);color:var(--bg)}
input.note{flex:1;min-width:200px;font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:7px;background:transparent;color:var(--ink)}
.reveal{display:none;padding:0 14px 12px;font-size:14px;color:var(--mute)}.done .reveal{display:block}
.reveal a{color:inherit}
</style></head><body>
<header><b>片段打分</b><button id="mode" style="display:none"></button><span id="prog"></span><span id="saved"></span>
<span style="color:var(--mute);font-size:13px">点黑框播放（从标好的时间开始）。看完点一档；好在哪可多选，可写一句。作品名打完分才显示。</span></header>
<main id="list"></main>
<script>
const ITEMS = __ITEMS__;
const FOCUS = __FOCUS__;
let mode = FOCUS.length ? "focus" : "all";
const TAGS = ["画面","动效","声音","剪辑节奏","创意","文字排版"];
let R = {};
async function load(){ try{ R = await (await fetch("ratings.json",{cache:"no-store"})).json(); }catch(e){ R = {}; } render(); }
let timer=null;
function save(){ clearTimeout(timer); timer=setTimeout(async()=>{
  try{ const r=await fetch("save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(R)});
       document.getElementById("saved").textContent = r.ok ? "已保存 "+new Date().toLocaleTimeString() : "保存失败"; }
  catch(e){ document.getElementById("saved").textContent="保存失败（服务没开？）"; } },300); }
function embed(it){
  const yt = it.url.match(/(?:v=|youtu\.be\/)([\w-]{11})/), bv = it.url.match(/(BV\w{10})/);
  const s = Math.floor(it.t0||0), e = Math.ceil(it.t1||0);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?start=${s}${e>s?`&end=${e}`:""}&autoplay=1&rel=0`;
  if (bv) return `https://player.bilibili.com/player.html?bvid=${bv[1]}&t=${s}&autoplay=1&high_quality=1&danmaku=0`;
  return null;
}
function direct(it){  // the original page at t0, for videos whose owner disabled embedding
  const yt = it.url.match(/(?:v=|youtu\.be\/)([\w-]{11})/), bv = it.url.match(/(BV\w{10})/), s = Math.floor(it.t0||0);
  if (yt) return `https://www.youtube.com/watch?v=${yt[1]}&t=${s}s`;
  if (bv) return `https://www.bilibili.com/video/${bv[1]}/?t=${s}`;
  return it.url;
}
function fmt(t){ t=Math.round(t||0); return Math.floor(t/60)+":"+String(t%60).padStart(2,"0"); }
function shown(){ return mode==="focus" ? FOCUS.map(id=>ITEMS.find(it=>it.id===id)).filter(Boolean) : ITEMS; }
function prog(){ const n=ITEMS.filter(it=>(R[it.id]||{}).r).length, f=FOCUS.filter(id=>(R[id]||{}).r).length;
  document.getElementById("prog").textContent = mode==="focus" ? `重点 ${f} / ${FOCUS.length} 已打分（全部 ${n} / ${ITEMS.length}）` : `${n} / ${ITEMS.length} 已打分`;
  const m=document.getElementById("mode"); if(FOCUS.length){ m.style.display=""; m.textContent = mode==="focus" ? "看全部" : "只看重点";
    m.onclick=()=>{ mode = mode==="focus" ? "all" : "focus"; render(); window.scrollTo(0,0); }; } }
function render(){
  const list=document.getElementById("list"); list.innerHTML="";
  shown().forEach((it,i)=>{
    const r=R[it.id]||{}; const c=document.createElement("div"); c.className="card"+(r.r?" done":"");
    c.innerHTML=`<div class="top"><span>${mode==="focus"?"重点 ":"#"}${i+1}</span><span>${fmt(it.t0)}–${fmt(it.t1)}${it.t1>it.t0?`（约 ${Math.round(it.t1-it.t0)} 秒）`:""} · <a href="${direct(it)}" target="_blank" rel="noopener" style="color:inherit">播不了就点这里在原站看</a></span></div>
      <div class="frame"><span>▶ 点击播放</span></div>
      <div class="row">${[["3","惊艳"],["2","不错"],["1","一般"]].map(([v,l])=>`<button data-r="${v}" class="${r.r==v?"on":""}">${l}</button>`).join("")}
        <span style="width:8px"></span>${TAGS.map(t=>`<button class="tag ${(r.tags||[]).includes(t)?"on":""}">${t}</button>`).join("")}</div>
      <div class="row"><input class="note" placeholder="一句话（可空）" value="${(r.note||"").replace(/"/g,"&quot;")}"></div>
      <div class="reveal">${it.title} · ${it.creator||""} · ${it.year||""} ｜ <a href="${it.url}" target="_blank" rel="noopener">原片</a><br>${it.why||""}</div>`;
    const fr=c.querySelector(".frame");
    fr.onclick=()=>{ const u=embed(it); if(!u){ window.open(it.url,"_blank"); return; }
      fr.onclick=null; fr.innerHTML=`<iframe src="${u}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`; };
    c.querySelectorAll("button[data-r]").forEach(b=>b.onclick=()=>{ R[it.id]={...(R[it.id]||{}),r:+b.dataset.r,at:Date.now()};
      c.classList.add("done"); c.querySelectorAll("button[data-r]").forEach(x=>x.classList.toggle("on",x===b)); prog(); save(); });
    c.querySelectorAll("button.tag").forEach(b=>b.onclick=()=>{ const o=R[it.id]||{}; const t=new Set(o.tags||[]);
      t.has(b.textContent)?t.delete(b.textContent):t.add(b.textContent); R[it.id]={...o,tags:[...t]}; b.classList.toggle("on"); save(); });
    c.querySelector(".note").oninput=e=>{ R[it.id]={...(R[it.id]||{}),note:e.target.value}; save(); };
    list.appendChild(c);
  });
  prog();
}
load();
</script></body></html>"""


def build(args):
    items = json.loads(Path(args.items).read_text(encoding="utf-8"))
    random.Random(20261130).shuffle(items)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    shutil.copy(args.items, out / "items.json") if Path(args.items).resolve() != (out / "items.json").resolve() else None
    keep = ["id", "title", "creator", "year", "url", "t0", "t1", "why"]
    data = json.dumps([{k: it.get(k) for k in keep} for it in items], ensure_ascii=False)
    ids = {it["id"] for it in items}
    focus = [i for i in json.loads(Path(args.focus).read_text(encoding="utf-8")) if i in ids] if args.focus else []
    page = PAGE.replace("__ITEMS__", data.replace("</", "<\\/")).replace("__FOCUS__", json.dumps(focus))
    (out / "index.html").write_text(page, encoding="utf-8")
    print(f"{len(items)} items, {len(focus)} in focus -> {out / 'index.html'}")


def serve(args):
    root = Path(args.out).resolve()

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(root), **kw)

        def do_POST(self):
            if self.path != "/save":
                self.send_error(404)
                return
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            try:
                data = json.loads(body)
            except ValueError:
                self.send_error(400)
                return
            (root / "ratings.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
            self.send_response(204)
            self.end_headers()

        def log_message(self, *a):
            pass

    print(f"http://localhost:{args.port}/  (ratings -> {root / 'ratings.json'})", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", args.port), H).serve_forever()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build")
    b.add_argument("items")
    b.add_argument("out")
    b.add_argument("--focus")
    s = sub.add_parser("serve")
    s.add_argument("out")
    s.add_argument("--port", type=int, default=8765)
    args = ap.parse_args()
    {"build": build, "serve": serve}[args.cmd](args)


if __name__ == "__main__":
    main()
