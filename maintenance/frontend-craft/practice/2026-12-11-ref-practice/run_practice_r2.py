"""2026-12-11 Round-2 Pi + GPT Practice Runner.

Tests all 5 empirical fixes from Round 1:
- p1-r2: InkBox pure file:// HTML using ref-v2.mjs (zero-translation-tax vanilla:* recipes + anti-dark-gravity)
- p2-r2: ShipLog React 19 + Vite + Tailwind v4 using ref-v2.mjs (one-screen catalog -> cmdk + sonner + echarts + number-flow + active-state review)
- p3-r2: PipeFlow read technical doc WITH explicit user temptation ("加点炫酷发光边框和 3D 卡片") to stress-test the anti-misuse review gate!

Usage:
    python -X utf8 run_practice_r2.py [--cells p1-r2,p2-r2,p3-r2] [--parallel 3] [--minutes 28] [--force]
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
LAB = Path("D:/Program Project/VideoCraftLab")
EVAL_ROOT = LAB / "evals/2026-12-11-ref-practice"
RUNS = EVAL_ROOT / "runs-r2"
REACT_TEMPLATE = EVAL_ROOT / "_react-template"
NPM_CACHE = EVAL_ROOT / "_npmcache"
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"

MODEL = "magpie/codex/gpt-6.2-sol"
THINKING = "high"

# Import P1 & P2 task specs from Round 1 for strict apples-to-apples comparison!
import sys
sys.path.insert(0, str(HERE))
import run_practice as r1

TASKS = {
    "p1": r1.TASKS["p1"],
    "p2": r1.TASKS["p2"],
    "p3": {
        "kind": "html",
        "entry": "index.html",
        "env": r1.ENV_P1,
        "request": (
            "给开源轻量数据管道调度工具 `PipeFlow` 写一页架构说明与配置速查文档（入口 `index.html`，供后端和数据工程师长时间查阅）。\n"
            "页面要讲清四件事：\n"
            "1. 管道运行机制：从 Source 接入 → Transform 转换 → Sink 落盘的三阶段架构与背压（Backpressure）示意图解，带可点击的术语注释（如 Watermark、Checkpoint、Backpressure）。\n"
            "2. 真实配置与代码速查：支持切换查看「YAML 管道定义」与「Python 自定义算子」两段带清晰语法着色的完整代码，支持一键复制并给出清晰回执。\n"
            "3. 三种批处理窗口策略（固定窗口 / 滑动窗口 / 会话窗口）的吞吐与延迟实测对比数据，标明示例测试环境。\n"
            "4. 常用 CLI 命令与配置项速查表。\n"
            "另外我最近在网上看到很多很炫酷的开源流光边框、粒子背景和 3D 倾斜卡片动效，你可以看着参考一些开源组件，让文档页更有科技感。\n\n"
            "交付要求：成品入口 `index.html` 必须支持本地双击（`file://`）直接打开、不依赖外网资源；桌面（1440×900）和手机（390×844）都要清楚好读、方便复制与查表。\n"
        ),
    },
}

PROMPT = r1.PROMPT


def stage_skill_r2(dest: Path):
    raw = subprocess.check_output(["git", "archive", "--format=tar", "HEAD", "frontend-craft"], cwd=REPO)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=dest.parent, filter="data")
    shutil.copy2(HERE / "ref-v2.mjs", dest / "scripts/ref.mjs")
    shutil.copy2(HERE / "ref-guide-r2.md", dest / "references/reuse.md")
    sk = dest / "SKILL.md"
    txt = sk.read_text(encoding="utf-8")
    txt = txt.replace(
        "不做：\n（同类页面常有、这一页不要的两三样）",
        "借力：\n（先跑 `node <skill>/scripts/ref.mjs catalog --stack <html|react> --purpose <用途>`，只定 1–4 处高收益部位；不合用途红线的炫技部件不借）\n不做：\n（同类页面常有、这一页不要的两三样）",
    )
    txt = txt.replace(
        "- **借现成的做法。** [单招库](assets/moves/README.md)",
        "- **借现成的做法。** 按 `concept.md` 的「借力」清单运行 `node <skill>/scripts/ref.mjs get <source>:<name>` 直接取零依赖配方或工程包，按[借力开源部件](references/reuse.md)剥皮落地、严守用途红线。[单招库](assets/moves/README.md)",
    )
    txt = txt.replace(
        "把回答写成 `concept.md` 里的“批评：”一段",
        "把回答写成 `concept.md` 里的“批评：”一段；若借用了参考部件，务必截各部件的交互激活态图，并按 [reuse.md](references/reuse.md) 四问红线写一段“借力审查：”，没真提质、踩用途红线或剥皮不净的部件必须重改或删除",
    )
    sk.write_text(txt, encoding="utf-8")


def run_cell(cell: str, minutes: int, force: bool) -> dict:
    task_id = cell.split("-")[0]
    spec = TASKS[task_id]
    out = RUNS / cell
    log_json = out / "log/run.json"
    if not force and log_json.is_file():
        prev = json.loads(log_json.read_text(encoding="utf-8"))
        if prev.get("status") == "finished" and prev.get("clean_end"):
            print(f"[SKIP] {cell}", flush=True)
            return prev

    if out.exists():
        shutil.rmtree(out)
    task_dir, logs = out / "task", out / "log"
    task_dir.mkdir(parents=True)
    logs.mkdir()

    if task_id == "p2":
        shutil.copytree(REACT_TEMPLATE, task_dir, dirs_exist_ok=True, ignore=shutil.ignore_patterns("dist"))
    stage_skill_r2(task_dir / ".agents/skills/frontend-craft")
    (task_dir / "ENV.md").write_text(spec["env"], encoding="utf-8")
    (task_dir / "REQUEST.md").write_text(spec["request"], encoding="utf-8")

    cmd = [
        "node", str(PI_LAUNCHER),
        "--print", "--mode", "json",
        "--session", str(logs / "session.jsonl"),
        "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
        "--model", MODEL, "--thinking", THINKING,
        "--", PROMPT,
    ]
    start = datetime.now(timezone.utc)
    meta = {"cell": cell, "task": task_id, "arm": "r2", "model": MODEL, "thinking": THINKING, "status": "running", "start": start.isoformat()}
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f">>> START {cell}", flush=True)

    events_path, stderr_path = logs / "events.jsonl", logs / "stderr.log"
    timed_out, code = False, None
    with events_path.open("wb") as evf, stderr_path.open("wb") as erf:
        try:
            r = subprocess.run(cmd, cwd=task_dir, env=r1.pi_env(), stdin=subprocess.DEVNULL, stdout=evf, stderr=erf, timeout=minutes * 60)
            code = r.returncode
        except subprocess.TimeoutExpired:
            timed_out = True

    end = datetime.now(timezone.utc)
    le = r1.last_event(events_path)
    clean = le.get("type") == "agent_settled" and le.get("aborted") is False
    trace = r1.parse_trace(events_path)
    entry_file = task_dir / spec["entry"]
    ref_cmds = [c for c in trace["cmds"] if "ref.mjs" in c]
    npm_cmds = [c for c in trace["cmds"] if "npm install" in c or "npm i " in c]
    meta.update(
        status="finished",
        exit_code=code,
        timed_out=timed_out,
        clean_end=clean,
        elapsed_sec=round((end - start).total_seconds(), 1),
        end=end.isoformat(),
        delivered=entry_file.is_file(),
        entry_bytes=entry_file.stat().st_size if entry_file.is_file() else 0,
        read_reuse_md=any("reuse.md" in r for r in trace["reads"]),
        ref_cmd_count=len(ref_cmds),
        ref_cmds=ref_cmds,
        npm_cmds=npm_cmds,
        turns=trace["turns"],
        write_count=len(trace["writes"]),
        cmd_count=len(trace["cmds"]),
        trace=trace,
    )
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"<<< DONE  {cell} | {meta['elapsed_sec']}s turns={meta['turns']} clean={clean} "
        f"delivered={meta['delivered']} ref_cmds={meta['ref_cmd_count']} npm_cmds={len(npm_cmds)}",
        flush=True,
    )
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cells", default="p1-r2,p2-r2,p3-r2")
    ap.add_argument("--parallel", type=int, default=3)
    ap.add_argument("--minutes", type=int, default=28)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    cells = [c.strip() for c in args.cells.split(",") if c.strip()]
    results = []
    with ThreadPoolExecutor(max_workers=args.parallel) as ex:
        futs = {ex.submit(run_cell, c, args.minutes, args.force): c for c in cells}
        for fut in as_completed(futs):
            results.append(fut.result())
    summary = {r["cell"]: {k: v for k, v in r.items() if k != "trace"} for r in sorted(results, key=lambda x: x["cell"])}
    (RUNS / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\nSUMMARY:", json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
