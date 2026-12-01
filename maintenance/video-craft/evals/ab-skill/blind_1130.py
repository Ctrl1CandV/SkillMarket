"""Blind pair page for the 2026-11-30 stage-0 runs.

    python -X utf8 -I blind_1130.py <eval_root>            # writes <eval_root>/blind-1130/{index.html, P01-X.mp4, ..., SEALED_KEY.json}
    python -X utf8 -I blind_1130.py <eval_root> --drop P05,P11   # hide pairs from the existing page (no reshuffle; picks kept)
    python -X utf8 -I ../../research/taste.py serve <eval_root>/blind-1130 --port 8771   # picks -> ratings.json

Each pair shows the request and two films side by side (X left, Y right; sides shuffled with a fixed seed). The page
names no arm, model or skill revision; the key stays in SEALED_KEY.json until the user has picked.
"""
import json
from pathlib import Path
import random
import shutil
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_ab import TASKS  # noqa: E402

TASK_NAMES = ("moon", "bsearch", "drift", "teardown")


def pairs(runs: Path):
    out = []
    for t in TASK_NAMES:  # main question: the experimental skill against the current one
        for r in (1, 2):
            out.append((t, f"{t}-cur-r{r}", f"{t}-expA-r{r}"))
    for t in TASK_NAMES:  # floor check: the experimental skill against no skill
        out.append((t, f"{t}-noskill-r2", f"{t}-expA-r2"))
    for t, r in (("moon", 1), ("moon", 2), ("bsearch", 1)):  # side model
        out.append((t, f"B-{t}-cur-r{r}", f"B-{t}-expB-r{r}"))
    return [p for p in out if all((runs / n / "task/output/final.mp4").is_file() for n in p[1:])]


PAGE = r"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>盲选对比</title><style>
:root{--bg:#f4f2ee;--ink:#1d1d1b;--mute:#76726a;--line:#d9d5cc;--card:#fff;--a:#2f6f4f}
@media (prefers-color-scheme:dark){:root{--bg:#141413;--ink:#ecebe6;--mute:#9a968c;--line:#33312d;--card:#1d1c1a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;gap:16px;flex-wrap:wrap;align-items:center}
#saved{color:var(--a);font-size:13px}main{max-width:1500px;margin:0 auto;padding:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:0 0 22px;padding:12px 14px}
.req{color:var(--mute);font-size:14px;margin:4px 0 10px}.vids{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media (max-width:800px){.vids{grid-template-columns:1fr}}
.vids div{position:relative}.vids b{position:absolute;left:8px;top:6px;color:#fff;background:#000a;padding:0 8px;border-radius:5px;z-index:2}
video{width:100%;background:#000;border-radius:6px;aspect-ratio:16/9}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
button{font:inherit;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:7px;padding:6px 14px;cursor:pointer}
button.on{background:var(--ink);color:var(--bg)}.tag{font-size:13px;padding:3px 10px}
input.note{flex:1;min-width:240px;font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:7px;background:transparent;color:var(--ink)}
</style></head><body><header><b>盲选对比</b><span id="prog"></span><span id="saved"></span>
<span style="color:var(--mute);font-size:13px">每组是同一个委托的两支成片，左 X 右 Y。看完选更好的一支（可选“差不多”），好在哪可多选，可写一句。</span></header>
<main id="list"></main><script>
const PAIRS = __PAIRS__; const TAGS=["画面","动效","声音","节奏","创意","讲得清楚","字幕排版","完成度"];
let R={}; let timer=null;
async function load(){ try{ R=await (await fetch("ratings.json",{cache:"no-store"})).json(); }catch(e){ R={}; } render(); }
function save(){ clearTimeout(timer); timer=setTimeout(async()=>{ try{ const r=await fetch("save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(R)});
  document.getElementById("saved").textContent=r.ok?"已保存 "+new Date().toLocaleTimeString():"保存失败"; }catch(e){ document.getElementById("saved").textContent="保存失败（服务没开？）"; } },300); }
function prog(){ document.getElementById("prog").textContent=`${PAIRS.filter(p=>(R[p.id]||{}).pick).length} / ${PAIRS.length} 已选`; }
function render(){ const L=document.getElementById("list"); L.innerHTML="";
  PAIRS.forEach(p=>{ const r=R[p.id]||{}; const c=document.createElement("div"); c.className="card";
    c.innerHTML=`<b>${p.id}</b><div class="req">委托：${p.req}</div><div class="vids"><div><b>X</b><video src="${p.id}-X.mp4" controls preload="metadata"></video></div><div><b>Y</b><video src="${p.id}-Y.mp4" controls preload="metadata"></video></div></div>
    <div class="row">${[["X","X 更好"],["same","差不多"],["Y","Y 更好"]].map(([v,l])=>`<button data-p="${v}" class="${r.pick==v?"on":""}">${l}</button>`).join("")}<span style="width:8px"></span>
    ${TAGS.map(t=>`<button class="tag ${(r.tags||[]).includes(t)?"on":""}">${t}</button>`).join("")}</div>
    <div class="row"><input class="note" placeholder="一句话（可空）" value="${(r.note||"").replace(/"/g,"&quot;")}"></div>`;
    c.querySelectorAll("button[data-p]").forEach(b=>b.onclick=()=>{ R[p.id]={...(R[p.id]||{}),pick:b.dataset.p,at:Date.now()}; c.querySelectorAll("button[data-p]").forEach(x=>x.classList.toggle("on",x===b)); prog(); save(); });
    c.querySelectorAll("button.tag").forEach(b=>b.onclick=()=>{ const o=R[p.id]||{}; const t=new Set(o.tags||[]); t.has(b.textContent)?t.delete(b.textContent):t.add(b.textContent); R[p.id]={...o,tags:[...t]}; b.classList.toggle("on"); save(); });
    c.querySelector(".note").oninput=e=>{ R[p.id]={...(R[p.id]||{}),note:e.target.value}; save(); };
    L.appendChild(c); }); prog(); }
load();
</script></body></html>"""


def drop(out: Path, ids):
    """Hide pairs from an already built page; the key and the picks stay as they are."""
    html = (out / "index.html").read_text(encoding="utf-8")
    start = html.index("const PAIRS = ") + len("const PAIRS = ")
    end = html.index("; const TAGS")
    page = [p for p in json.loads(html[start:end]) if p["id"] not in ids]
    (out / "index.html").write_text(html[:start] + json.dumps(page, ensure_ascii=False) + html[end:], encoding="utf-8")
    for pid in ids:
        for lab in "XY":
            (out / f"{pid}-{lab}.mp4").unlink(missing_ok=True)
    print(f"{len(page)} pairs left; dropped {sorted(ids)}")


def main():
    root = Path(sys.argv[1])
    if "--drop" in sys.argv:
        return drop(root / "blind-1130", set(sys.argv[sys.argv.index("--drop") + 1].split(",")))
    runs, out = root / "runs", root / "blind-1130"
    out.mkdir(exist_ok=True)
    rnd = random.Random(20261201)
    ps = pairs(runs)
    rnd.shuffle(ps)
    key, page = {}, []
    for i, (task, a, b) in enumerate(ps, 1):
        pid = f"P{i:02d}"
        x, y = (a, b) if rnd.random() < 0.5 else (b, a)
        for lab, run in (("X", x), ("Y", y)):
            shutil.copy2(runs / run / "task/output/final.mp4", out / f"{pid}-{lab}.mp4")
        key[pid] = {"X": x, "Y": y}
        page.append({"id": pid, "req": TASKS[task].split("交付可直接播放")[0]})
    (out / "SEALED_KEY.json").write_text(json.dumps(key, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "index.html").write_text(PAGE.replace("__PAIRS__", json.dumps(page, ensure_ascii=False)), encoding="utf-8")
    print(f"{len(ps)} pairs -> {out}")


if __name__ == "__main__":
    main()
