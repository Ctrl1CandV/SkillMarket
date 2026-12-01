"""Blind frontend taste calibration gallery: inspect captured web screenshots and rate them.

    python -X utf8 -I taste_web.py build <manifest.json> <out_dir>
    python -X utf8 -I taste_web.py serve <out_dir> [--port 8772]
"""
import argparse
import http.server
import json
from pathlib import Path
import random

PAGE = r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>前端审美校准画廊 · Stage 0</title>
<style>
:root{
  --bg:#f5f4f0;--surface:#ffffff;--surface2:#efede8;--ink:#161614;--ink2:#57544d;--ink3:#858077;
  --line:#e2dfd8;--line2:#cbc7be;
  --r4:#c2410c;--r3:#1f6f50;--r2:#6b7280;--r1:#991b1b;
}
@media (prefers-color-scheme:dark){
  :root{
    --bg:#121211;--surface:#1b1a18;--surface2:#242320;--ink:#f0efe9;--ink2:#a8a49b;--ink3:#76726a;
    --line:#2c2b27;--line2:#3e3c36;
  }
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 system-ui,"PingFang SC","Microsoft YaHei UI",sans-serif;-webkit-font-smoothing:antialiased}
header{
  position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 92%,transparent);
  backdrop-filter:blur(10px);border-bottom:1px solid var(--line);
  padding:12px 24px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;
}
header h1{margin:0;font-size:16px;font-weight:650;letter-spacing:-0.01em}
.stats{color:var(--ink2);font-size:13px;font-variant-numeric:tabular-nums}
#saved{font-size:12px;color:var(--r3);margin-left:auto}
.filters{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pill{
  font:inherit;font-size:12.5px;border:1px solid var(--line2);background:transparent;color:var(--ink2);
  border-radius:99px;padding:4px 12px;cursor:pointer;transition:all .15s ease;
}
.pill:hover{border-color:var(--ink);color:var(--ink)}
.pill.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.hint{width:100%;font-size:12.5px;color:var(--ink3);margin-top:-4px}

main{max-width:1180px;margin:0 auto;padding:22px 24px 80px;display:grid;gap:24px}
.card{
  background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;
  box-shadow:0 1px 2px rgba(0,0,0,.04);transition:border-color .15s ease,opacity .15s ease;
}
.card.rated{border-color:var(--line2)}
.card-head{
  display:flex;justify-content:space-between;align-items:center;gap:12px;
  padding:10px 16px;border-bottom:1px solid var(--line);font-size:12.5px;color:var(--ink2);
}
.badge{
  display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:99px;
  background:var(--surface2);color:var(--ink2);font-size:12px;
}
.head-actions{display:flex;gap:10px;align-items:center}
.head-actions a,.head-actions button{
  font:inherit;font-size:12px;color:var(--ink2);background:none;border:0;cursor:pointer;
  text-decoration:none;padding:2px 6px;border-radius:5px;
}
.head-actions a:hover,.head-actions button:hover{background:var(--surface2);color:var(--ink)}

.shot-wrap{
  position:relative;background:#0d0d0d;cursor:zoom-in;overflow:hidden;
  aspect-ratio:16/10;display:flex;align-items:center;justify-content:center;
}
.shot-wrap img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block}
.fold-switch{
  position:absolute;right:12px;bottom:12px;display:flex;gap:4px;
  background:rgba(16,16,16,.76);backdrop-filter:blur(8px);padding:3px;border-radius:8px;
  border:1px solid rgba(255,255,255,.14);
}
.fold-switch button{
  font:inherit;font-size:12px;color:#d6d3cd;background:transparent;border:0;
  padding:4px 10px;border-radius:6px;cursor:pointer;
}
.fold-switch button.on{background:#fff;color:#111;font-weight:600}

.controls{padding:14px 16px;display:grid;gap:10px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.rate-btn{
  font:inherit;font-size:13.5px;font-weight:500;padding:6px 15px;border-radius:8px;
  border:1px solid var(--line2);background:var(--surface);color:var(--ink);cursor:pointer;
  transition:transform .1s ease,background .12s ease,border-color .12s ease;
}
.rate-btn:active{transform:scale(.97)}
.rate-btn.on[data-r="4"]{background:var(--r4);color:#fff;border-color:var(--r4)}
.rate-btn.on[data-r="3"]{background:var(--r3);color:#fff;border-color:var(--r3)}
.rate-btn.on[data-r="2"]{background:var(--r2);color:#fff;border-color:var(--r2)}
.rate-btn.on[data-r="1"]{background:var(--r1);color:#fff;border-color:var(--r1)}

.sep{width:1px;height:20px;background:var(--line);margin:0 4px}
.tag{
  font:inherit;font-size:12px;padding:3px 10px;border-radius:99px;
  border:1px solid var(--line);background:transparent;color:var(--ink2);cursor:pointer;
}
.tag:hover{border-color:var(--ink2);color:var(--ink)}
.tag.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.tag.neg.on{background:var(--r1);color:#fff;border-color:var(--r1)}

input.note{
  width:100%;font:inherit;font-size:13px;padding:7px 11px;border-radius:8px;
  border:1px solid var(--line);background:var(--surface2);color:var(--ink);
}
input.note:focus{outline:2px solid var(--ink);outline-offset:-1px;background:var(--surface)}

.reveal{
  display:none;padding:10px 16px 14px;border-top:1px dashed var(--line);
  font-size:12.5px;color:var(--ink2);background:var(--surface2);
}
.card.rated .reveal{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}
.reveal strong{color:var(--ink)}
.reveal a{color:var(--ink);text-underline-offset:2px}

dialog#lightbox{
  max-width:95vw;max-height:94vh;padding:0;border:1px solid rgba(255,255,255,.16);
  border-radius:10px;background:#0a0a0a;overflow:auto;
}
dialog#lightbox::backdrop{background:rgba(0,0,0,.82);backdrop-filter:blur(4px)}
dialog#lightbox img{display:block;max-width:94vw;height:auto}
.lb-bar{
  position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;
  padding:8px 14px;background:rgba(12,12,12,.9);color:#e5e5e5;font-size:13px;
}
.lb-bar button{font:inherit;background:#262626;color:#fff;border:0;padding:4px 12px;border-radius:6px;cursor:pointer}
</style>
</head>
<body>
<header>
  <h1>前端审美校准画廊</h1>
  <div class="filters" id="filters"></div>
  <span class="stats" id="prog"></span>
  <span id="saved"></span>
  <div class="hint">点大图可 1:1 放大看细节；右下角可切“首屏 / 下滑一屏”；网站名和出处在打分后揭晓（也可随时点右上角去原站体验交互）。结果自动保存到 ratings.json。</div>
</header>
<main id="list"></main>

<dialog id="lightbox">
  <div class="lb-bar"><span id="lb-cap"></span><button id="lb-close">关闭 (Esc)</button></div>
  <img id="lb-img" src="" alt="">
</dialog>

<script>
const ITEMS = __ITEMS__;
const FOCUS_IDS = new Set(__FOCUS__);
const POS_TAGS = ["排版高级","色彩/光影","首屏惊艳","空间/交互有意思","克制耐看","完成度高"];
const NEG_TAGS = ["像学生管理系统","太素像没做完","花哨/炫技","太暗压抑","信息太乱"];
const TRACKS = [
  ["focus","精选 24 条（推荐先评）"],
  ["all","全部 48 条"],
  ["unrated","未打分"],
  ["workbench","工具与工作台"],
  ["system","系统与数据看板"],
  ["showcase","落地页与展示"],
  ["editorial","阅读与图鉴"],
];
let activeFilter = FOCUS_IDS.size ? "focus" : "all";
let R = {};
let timer = null;

async function load(){
  try { R = await (await fetch("ratings.json", { cache: "no-store" })).json(); }
  catch { R = {}; }
  renderFilters();
  render();
}

function save(){
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const res = await fetch("save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(R)
      });
      document.getElementById("saved").textContent = res.ok
        ? "已保存 " + new Date().toLocaleTimeString()
        : "保存失败";
    } catch {
      document.getElementById("saved").textContent = "保存失败（本地服务未运行）";
    }
  }, 220);
}

function filtered(){
  if (activeFilter === "focus") return ITEMS.filter(it => FOCUS_IDS.has(it.id));
  if (activeFilter === "all") return ITEMS;
  if (activeFilter === "unrated") return ITEMS.filter(it => !(R[it.id] && R[it.id].r));
  return ITEMS.filter(it => it.track === activeFilter);
}

function updateStats(){
  const rated = ITEMS.filter(it => R[it.id] && R[it.id].r);
  const focusItems = ITEMS.filter(it => FOCUS_IDS.has(it.id));
  const focusRated = focusItems.filter(it => R[it.id] && R[it.id].r);
  const wow = rated.filter(it => R[it.id].r === 4).length;
  const bad = rated.filter(it => R[it.id].r === 1).length;
  document.getElementById("prog").textContent =
    `精选 ${focusRated.length}/${focusItems.length} · 全部 ${rated.length}/${ITEMS.length} · 惊艳 ${wow} · 反感 ${bad}`;
}

function renderFilters(){
  const box = document.getElementById("filters");
  box.innerHTML = "";
  TRACKS.forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "pill" + (activeFilter === key ? " on" : "");
    b.textContent = label;
    b.onclick = () => { activeFilter = key; renderFilters(); render(); window.scrollTo(0, 0); };
    box.appendChild(b);
  });
}

const lb = document.getElementById("lightbox");
const lbImg = document.getElementById("lb-img");
const lbCap = document.getElementById("lb-cap");
document.getElementById("lb-close").onclick = () => lb.close();
lb.onclick = (e) => { if (e.target === lb) lb.close(); };

function openZoom(src, cap){
  lbImg.src = src;
  lbCap.textContent = cap;
  lb.showModal();
}

function render(){
  const list = document.getElementById("list");
  list.innerHTML = "";
  const arr = filtered();
  arr.forEach((it, idx) => {
    const r = R[it.id] || {};
    const card = document.createElement("article");
    card.className = "card" + (r.r ? " rated" : "");
    const m = it.metrics || {};
    const metaChip = [
      it.track_label,
      m.isDark === true ? "深色" : m.isDark === false ? "浅色" : null,
      m.scaleRatio ? `标题/正文 ${m.scaleRatio}×` : null
    ].filter(Boolean).join(" · ");

    card.innerHTML = `
      <div class="card-head">
        <div><span class="badge">#${idx + 1} · ${metaChip}</span></div>
        <div class="head-actions">
          <button type="button" class="zoom-btn">放大原图</button>
          <a href="${it.url}" target="_blank" rel="noopener">打开原站体验 ↗</a>
        </div>
      </div>
      <div class="shot-wrap">
        <img src="${it.hero_img}" loading="lazy" alt="样本 ${idx + 1}">
        ${it.scroll_img ? `
          <div class="fold-switch">
            <button type="button" data-fold="hero" class="on">首屏</button>
            <button type="button" data-fold="scroll">下滑一屏</button>
          </div>` : ""}
      </div>
      <div class="controls">
        <div class="row">
          ${[["4","惊艳"],["3","不错"],["2","无感"],["1","反感"]].map(([v, l]) =>
            `<button type="button" class="rate-btn ${r.r == v ? "on" : ""}" data-r="${v}">${l}</button>`
          ).join("")}
          <span class="sep"></span>
          ${POS_TAGS.map(t => `<button type="button" class="tag ${(r.tags||[]).includes(t)?"on":""}">${t}</button>`).join("")}
          ${NEG_TAGS.map(t => `<button type="button" class="tag neg ${(r.tags||[]).includes(t)?"on":""}">${t}</button>`).join("")}
        </div>
        <input class="note" placeholder="一句话感受（例如：哪里打动你，或哪里让你觉得土/像后台）" value="${(r.note||"").replace(/"/g,"&quot;")}">
      </div>
      <div class="reveal">
        <div><strong>${it.title}</strong> · ${it.why || ""}</div>
        <div><a href="${it.url}" target="_blank" rel="noopener">${it.url}</a></div>
      </div>
    `;

    const img = card.querySelector(".shot-wrap img");
    let currentSrc = it.hero_img;
    let currentFold = "首屏";
    card.querySelector(".shot-wrap").onclick = (e) => {
      if (e.target.closest(".fold-switch")) return;
      openZoom(currentSrc, `#${idx + 1} · ${it.track_label}（${currentFold}）`);
    };
    card.querySelector(".zoom-btn").onclick = () =>
      openZoom(currentSrc, `#${idx + 1} · ${it.track_label}（${currentFold}）`);

    card.querySelectorAll(".fold-switch button").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const f = btn.dataset.fold;
        currentSrc = f === "scroll" ? it.scroll_img : it.hero_img;
        currentFold = f === "scroll" ? "下滑一屏" : "首屏";
        img.src = currentSrc;
        card.querySelectorAll(".fold-switch button").forEach(x => x.classList.toggle("on", x === btn));
      };
    });

    card.querySelectorAll(".rate-btn").forEach(btn => {
      btn.onclick = () => {
        R[it.id] = { ...(R[it.id] || {}), r: Number(btn.dataset.r), at: Date.now() };
        card.classList.add("rated");
        card.querySelectorAll(".rate-btn").forEach(x => x.classList.toggle("on", x === btn));
        updateStats();
        save();
      };
    });

    card.querySelectorAll(".tag").forEach(btn => {
      btn.onclick = () => {
        const cur = R[it.id] || {};
        const set = new Set(cur.tags || []);
        set.has(btn.textContent) ? set.delete(btn.textContent) : set.add(btn.textContent);
        R[it.id] = { ...cur, tags: [...set] };
        btn.classList.toggle("on");
        save();
      };
    });

    card.querySelector(".note").oninput = (e) => {
      R[it.id] = { ...(R[it.id] || {}), note: e.target.value };
      save();
    };

    list.appendChild(card);
  });
  updateStats();
}

load();
</script>
</body>
</html>
"""


DEFAULT_FOCUS = [
    "t1-linear", "t1-raycast", "t1-vercel", "t1-zed", "t1-cal", "t1-craft",
    "t2-stripe", "t2-mercury", "t2-wise", "t2-plausible", "t2-posthog", "t2-feishu-base",
    "t3-apple-mba", "t3-daylight", "t3-te", "t3-basement", "t3-things", "t3-rauno",
    "t4-pudding", "t4-ciechanowski", "t4-stripe-press", "t4-anthropic-research", "t4-letterform", "t4-sspai",
]


def build(args):
    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    items = [it for it in manifest if it.get("status") == "ok" and not it.get("excluded")]
    random.Random(20261201).shuffle(items)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    keep = ["id", "track", "track_label", "title", "url", "why", "hero_img", "scroll_img", "metrics"]
    payload = [{k: it.get(k) for k in keep} for it in items]
    data = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    focus_json = json.dumps(DEFAULT_FOCUS, ensure_ascii=False)
    html = PAGE.replace("__ITEMS__", data).replace("__FOCUS__", focus_json)
    (out / "index.html").write_text(html, encoding="utf-8")
    print(f"Built gallery with {len(items)} verified sites ({len(DEFAULT_FOCUS)} focus) -> {out / 'index.html'}")


def serve(args):
    root = Path(args.out).resolve()

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(root), **kw)

        def do_POST(self):
            if self.path != "/save":
                self.send_error(404)
                return
            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length)
            try:
                data = json.loads(body)
            except ValueError:
                self.send_error(400)
                return
            (root / "ratings.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            self.send_response(204)
            self.end_headers()

        def log_message(self, *a):
            pass

    print(f"http://localhost:{args.port}/  (ratings -> {root / 'ratings.json'})", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", args.port), H).serve_forever()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build")
    b.add_argument("manifest")
    b.add_argument("out")
    s = sub.add_parser("serve")
    s.add_argument("out")
    s.add_argument("--port", type=int, default=8772)
    args = ap.parse_args()
    {"build": build, "serve": serve}[args.cmd](args)


if __name__ == "__main__":
    main()
