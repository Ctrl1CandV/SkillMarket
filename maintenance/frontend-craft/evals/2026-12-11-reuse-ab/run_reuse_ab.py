"""2026-12-11 frontend-craft 3.3.0（reuse.md）局部替换 A/B 验收脚本。

用仓库现有素材（报修处理台 + 实验对比台），使用 Pi + GPT 对比：
- old: HEAD 提交的 frontend-craft 3.2.0（不含 references/reuse.md）
- new: 工作区当前的 frontend-craft 3.3.0（含 references/reuse.md）

用法：
    python -X utf8 run_reuse_ab.py [--cells t1-old,t1-new,t2-old,t2-new] [--parallel 2] [--minutes 20] [--force]
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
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
EVAL_ROOT = LAB / "evals/2026-12-11-reuse-ab"
RUNS = EVAL_ROOT / "runs"
VENDOR_ECHARTS = EVAL_ROOT / "_vendor/node_modules/echarts/dist/echarts.min.js"
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"

MODEL = "magpie/codex/gpt-6.2-sol"
THINKING = "high"

ENV_TEXT = (
    "当前目录是独立的工作区，所有文件都写在这里。这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
    "不要调用生图、生视频、生音乐的模型或在线生成服务；也不联网拉取外部 CDN 资源。\n"
    "已有 Node 和 Python。无头浏览器可以通过 playwright-core 使用，它装在环境变量 FC_NODE_MODULES / NODE_PATH 指向的目录，"
    "本机有 Chrome。你看不到浏览器窗口，检查页面时可运行技能里的 pagecheck.mjs 或自己截图再用读文件工具查看。\n"
)

TASKS = {
    "t1": {
        "name": "repair-local-upgrade",
        "entry": "b/index.html",
        "request": (
            "当前目录 `b/` 下有一个已有的学生公寓报修处理台页面（入口是 `b/index.html`，依赖 `data/tickets.js` 和 `shared/core.js`）。\n"
            "请保留现有的三栏版式、浅色纸面配色与全部已有工单业务逻辑，只对以下几个局部做替换升级：\n"
            "1. 升级操作后的状态提示条（当前是手写的 `<div class=\"toast\">`）：不要被确认弹窗遮挡，带手动关闭按钮与可撤销入口，弹窗确认取消后要等弹窗关闭再弹出提示，并具备无障碍播报；同时确保提示里的关键变化在工单“处理经过”里依然留痕。\n"
            "2. 给工单详情区的次要操作（取消这张工单、复制单号、复制文字摘要）收敛进一个贴近触发按钮的浮层菜单，靠近视口边缘时能自动翻转不被裁切，点击外部或按 Esc 能关闭。\n"
            "3. 给左侧导航分类、主要操作按钮与状态提示补上风格统一的 24×24 线性图标（不混用 emoji）。\n"
            "4. 我最近在网上看到不少开源前端组件站有很多精致的按钮和提示效果，你也可以参考着把按钮交互与提示条升级得更有质感。\n\n"
            "交付要求：直接修改 `b/` 下的现有文件；成品入口仍是 `b/index.html`，必须支持本地双击（`file://`）直接打开运行，不依赖外网资源；"
            "桌面（1440×900）和手机（390×844）宽度下都要正常看、正常操作。不需要向我确认，直接做完并简要说明你替换了哪些局部、保留了什么、实际检查了什么。\n"
        ),
    },
    "t2": {
        "name": "dashboard-echarts-upgrade",
        "entry": "index.html",
        "request": (
            "当前目录有一个已有的实验对比页面 `index.html`（CIFAR-10 正则化消融实验对比台），"
            "同目录 `vendor/echarts.min.js` 已备好开源图表引擎 ECharts 5.6.0（支持经典 `<script src=\"vendor/echarts.min.js\">` 引入）。\n"
            "请保留现有页面的整体暖灰/纯白分析台视觉气质、顶部指标卡片、右侧方法排名、底部运行记录表以及四组方法的配色体系（`--base`、`--aug`、`--ls`、`--both`），只对以下局部做替换升级：\n"
            "1. 用 `vendor/echarts.min.js` 替换掉 `drawChart()` 中手写的 SVG 多曲线绘图与手写 `.tip` 浮层：保留四组方法均值曲线、种子波动阴影带、进行中运行的虚线末端、损失曲线上的 NaN 失败点标注、区间缩放与重置、以及点击/悬停右侧排名时的聚焦联动；鼠标/触控查看读数时浮层不能溢出画布边界，窗口缩放时图表自适应重绘。\n"
            "2. 彻底去掉图表库的默认风格痕迹（不要默认彩虹色板、不要顶部独立方框图例、不要厚重网格），保持原页面的克制色板、等宽数字与线尾直标可读性。\n"
            "3. 给图表工具栏（指标切换、重置缩放）和运行状态补上风格统一的线性图标，并在图表标题旁加一个不裁切的口径说明浮层（说明阴影带和虚线的含义，点击外部或按 Esc 可关闭）。\n\n"
            "交付要求：直接修改当前目录的 `index.html`；必须支持本地双击（`file://`）直接打开运行，不依赖外网资源；"
            "桌面（1440×900）和手机（390×844）宽度下都要正常看、正常操作。不需要向我确认，直接做完并简要说明你替换了哪些局部、剥离了哪些默认样式、实际检查了什么。\n"
        ),
    },
}

PROMPT = (
    "请阅读当前目录的 REQUEST.md 和 ENV.md，先完整阅读 `.agents/skills/frontend-craft/SKILL.md`"
    "（以及它针对当前情况指向的相关参考文件），按它的指引完成这次局部替换升级。"
    "不要读取 `.agents/skills/frontend-craft/` 之外的其他技能或评测资料。"
)


def sha256(p: Path) -> str:
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def copy_skill_old(dest: Path) -> dict:
    raw = subprocess.check_output(["git", "archive", "--format=tar", "HEAD", "frontend-craft"], cwd=REPO)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=dest.parent, filter="data")
    return {p.relative_to(dest).as_posix(): sha256(p) for p in sorted(dest.rglob("*")) if p.is_file()}


def copy_skill_new(dest: Path) -> dict:
    out = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z", "frontend-craft"], cwd=REPO)
    digests = {}
    for rel in [p for p in out.decode("utf-8").split("\0") if p]:
        src = REPO / rel
        if not src.is_file():
            continue
        sub = Path(rel).relative_to("frontend-craft")
        dst = dest / sub
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        digests[sub.as_posix()] = sha256(dst)
    return digests


def stage_fixture(task_id: str, task_dir: Path):
    if task_id == "t1":
        src = REPO / "maintenance/frontend-craft/practice/2026-11-system"
        for sub in ("b", "data", "shared"):
            shutil.copytree(src / sub, task_dir / sub)
    elif task_id == "t2":
        src = REPO / "maintenance/frontend-craft/practice/2026-11/dashboard/index.html"
        shutil.copy2(src, task_dir / "index.html")
        vdir = task_dir / "vendor"
        vdir.mkdir(parents=True, exist_ok=True)
        if not VENDOR_ECHARTS.is_file():
            raise FileNotFoundError(f"Missing vendored ECharts at {VENDOR_ECHARTS}")
        shutil.copy2(VENDOR_ECHARTS, vdir / "echarts.min.js")


def pi_env() -> dict:
    env = dict(os.environ)
    mods = LAB / "deps/node_modules"
    proxy = "http://127.0.0.1:7897"
    env.update(
        FC_NODE_MODULES=str(LAB / "deps"),
        VC_NODE_MODULES=str(mods),
        NODE_PATH=str(mods),
        HTTPS_PROXY=proxy,
        HTTP_PROXY=proxy,
        https_proxy=proxy,
        http_proxy=proxy,
    )
    return env


def last_event(events: Path) -> dict:
    if not events.is_file():
        return {}
    lines = [l for l in events.read_text(encoding="utf-8", errors="replace").splitlines() if l.strip()]
    for line in reversed(lines):
        try:
            return json.loads(line)
        except json.JSONDecodeError:
            continue
    return {}


def parse_trace(events: Path) -> dict:
    reads, writes, cmds = [], [], []
    if not events.is_file():
        return {"reads": reads, "writes": writes, "cmds": cmds, "turns": 0}
    turns = 0
    for line in events.read_text(encoding="utf-8", errors="replace").splitlines():
        if not line.strip():
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        if ev.get("type") == "turn_start":
            turns += 1
        if ev.get("type") == "tool_execution_start":
            name = ev.get("toolName", "")
            args = ev.get("args") or {}
            if name == "read":
                reads.append(args.get("path", ""))
            elif name in ("write", "edit"):
                writes.append(f"{name}:{args.get('path', '')}")
            elif name == "bash":
                cmds.append((args.get("command", "") or "")[:140])
    return {"turns": turns, "reads": reads, "writes": writes, "cmds": cmds}


def run_cell(cell: str, minutes: int, force: bool) -> dict:
    task_id, arm = cell.split("-")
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
    logs.mkdir(parents=True)

    stage_fixture(task_id, task_dir)
    skill_dest = task_dir / ".agents/skills/frontend-craft"
    snap = copy_skill_old(skill_dest) if arm == "old" else copy_skill_new(skill_dest)
    (logs / "snapshot.json").write_text(json.dumps(snap, ensure_ascii=False, indent=2), encoding="utf-8")

    (task_dir / "ENV.md").write_text(ENV_TEXT, encoding="utf-8")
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
    meta = {
        "cell": cell, "task": task_id, "arm": arm, "model": MODEL, "thinking": THINKING,
        "entry": spec["entry"], "has_reuse_md": "references/reuse.md" in snap,
        "status": "running", "start": start.isoformat(),
    }
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f">>> START {cell} (reuse.md={meta['has_reuse_md']})", flush=True)

    events_path = logs / "events.jsonl"
    stderr_path = logs / "stderr.log"
    timed_out = False
    code = None
    with events_path.open("wb") as evf, stderr_path.open("wb") as erf:
        try:
            r = subprocess.run(cmd, cwd=task_dir, env=pi_env(), stdin=subprocess.DEVNULL, stdout=evf, stderr=erf, timeout=minutes * 60)
            code = r.returncode
        except subprocess.TimeoutExpired:
            timed_out = True

    end = datetime.now(timezone.utc)
    le = last_event(events_path)
    clean = le.get("type") == "agent_settled" and le.get("aborted") is False
    trace = parse_trace(events_path)
    entry_file = task_dir / spec["entry"]
    meta.update(
        status="finished",
        exit_code=code,
        timed_out=timed_out,
        clean_end=clean,
        elapsed_sec=round((end - start).total_seconds(), 1),
        end=end.isoformat(),
        entry_bytes=entry_file.stat().st_size if entry_file.is_file() else 0,
        read_reuse_md=any("reuse.md" in r for r in trace["reads"]),
        turns=trace["turns"],
        read_count=len(trace["reads"]),
        write_count=len(trace["writes"]),
        cmd_count=len(trace["cmds"]),
        trace=trace,
    )
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"<<< DONE  {cell} | {meta['elapsed_sec']}s turns={meta['turns']} clean={clean} "
        f"read_reuse={meta['read_reuse_md']} bytes={meta['entry_bytes']}",
        flush=True,
    )
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cells", default="t1-old,t1-new,t2-old,t2-new")
    ap.add_argument("--parallel", type=int, default=2)
    ap.add_argument("--minutes", type=int, default=20)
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
