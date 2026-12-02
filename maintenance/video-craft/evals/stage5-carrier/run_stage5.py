"""Serial runner for Stage-5 carrier experiments (video-craft).

Usage:
    python -X utf8 run_stage5.py [--model qwen-token-plan-individual-cn/qwen3.8-flash] \
        [--arms base,arm1-rules,arm2-ref,arm3-dual-examples,arm4-kit] \
        [--tasks boltbench,doppler] [--reps 2] [--minutes 35] [--skip-existing]

All outputs live outside the git repo under:
    D:/Program Project/VideoCraftLab/evals/stage5-carrier/runs/<model_tag>/<task>-<arm>-r<rep>/
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

LAB = Path("D:/Program Project/VideoCraftLab")
EVAL_ROOT = LAB / "evals/stage5-carrier"
SNAP_ROOT = EVAL_ROOT / "snapshots"
PY_ENV = Path("D:/conda/envs/skillmarket")
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"

TAIL = "交付可直接播放的 output/final.mp4（横屏 1920×1080）和可继续编辑的工程，并在回复里简要说明你实际检查过什么。"

TASKS = {
    "boltbench": (
        "请为一款虚构的开源本地 API 压测工具「BoltBench」制作一支约 20 秒的产品发布宣传片。"
        "核心卖点：一条命令在本地发起高并发压测；实时绘制 P99 延迟曲线并拖动并发滑块即时看到吞吐与尾延迟变化；"
        "一键导出压测对比报告。要有配乐和触感音效。" + TAIL
    ),
    "stride": (
        "请为一款虚构的每日城市步行探索手机 App「Stride」制作一支约 22 秒的产品发布宣传片。"
        "核心卖点：随步记录今日路线与步频节奏；走到新街角自动解锁一张清透的城市地形卡片；"
        "周末自动汇成一张一周步行轨迹海报。要有配乐和触感音效。" + TAIL
    ),
    "doppler": (
        "请做一支约 25–30 秒的有声科普动画，给中学生讲清楚“为什么救护车从你身边开过时，警笛音调会突然变低？（多普勒效应）”。"
        "要求用连续演化的声波波前压缩与拉伸直观演示原理，而不是静态文字卡片。要有自然的中文旁白。" + TAIL
    ),
    "wavelength": (
        "请为一档虚构的前沿工程与声学视觉专栏《共振现场 · Resonance Lab》制作一支 10–12 秒的高节奏开场片头，"
        "展现声波、精密网格与机械共振收束成栏目标题的过程，要有配乐与节奏音效。" + TAIL
    ),
}

ENV = (
    "当前目录是独立的工作区，所有文件都写在这里。已有 Node、Python、FFmpeg 和 FFprobe；"
    "无头浏览器可以通过 playwright-core 使用，它安装在环境变量 VC_NODE_MODULES 指向的目录（可用 createRequire 加载，NODE_PATH 也已指好）。"
    "命令行里的 python 已装 NumPy、Pillow、librosa、faster-whisper、VoxCPM 和 edge-tts，语音与转写模型已在本机缓存。"
    "显卡是 RTX 4060 Laptop 8 GB。你看不到也听不到视频，检查画面时可截图或抽帧再用读文件工具查看。"
    "这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
)

COMPACT_AT = {"qwen-token-plan-individual-cn/qwen3.8-flash": 180_000}
LISTED_WINDOW = {"qwen-token-plan-individual-cn/qwen3.8-flash": 1_000_000}


def save(path: Path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def digest(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def pi_env():
    env = dict(os.environ)
    mods = LAB / "deps/node_modules"
    proxy = "http://127.0.0.1:7897"
    env.update(
        VC_NODE_MODULES=str(mods),
        NODE_PATH=str(mods),
        VC_PYTHON=str(PY_ENV / "python.exe"),
        PYTHONNOUSERSITE="1",
        PYTHONIOENCODING="utf-8",
        HF_HUB_OFFLINE="1",
        HF_HOME="D:/Program Files/huggingfaceModel",
        MODELSCOPE_CACHE="D:/Program Files/modelscopeModel",
        HTTPS_PROXY=proxy, HTTP_PROXY=proxy, https_proxy=proxy, http_proxy=proxy,
        PATH=os.pathsep.join([str(PY_ENV), str(PY_ENV / "Scripts"), str(PY_ENV / "Library/bin"), env.get("PATH", "")]),
    )
    return env


def pi_project_settings(task_dir: Path, model: str):
    if model not in COMPACT_AT:
        return []
    settings = {"compaction": {"modelOverrides": {model: {"reserveTokens": LISTED_WINDOW[model] - COMPACT_AT[model]}}}}
    (task_dir / ".pi").mkdir(exist_ok=True)
    save(task_dir / ".pi/settings.json", settings)
    return ["--approve"]


def kill_leftovers(run_dir: Path):
    needle = str(run_dir).replace("\\", "/").lower()
    ps = (
        "Get-CimInstance Win32_Process | ForEach-Object { "
        "$m = [int]($_.CommandLine -and $_.CommandLine.Replace('\\','/').ToLower()"
        f".Contains('{needle}')); \"$($_.ProcessId) $($_.ParentProcessId) $m\" }}"
    )
    rows = [r.split() for r in subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True).stdout.splitlines()]
    parent = {int(r[0]): int(r[1]) for r in rows if len(r) == 3}
    keep, p = set(), os.getpid()
    while p and p not in keep:
        keep.add(p)
        p = parent.get(p, 0)
    hits = [int(r[0]) for r in rows if len(r) == 3 and r[2] == "1" and int(r[0]) not in keep]
    for pid in hits:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(pid)], capture_output=True)
    return hits


def run_pi(command, task_dir: Path, logs: Path, env: dict, tag: str, minutes: int):
    with (logs / f"events{tag}.jsonl").open("wb") as events, (logs / f"stderr{tag}.log").open("wb") as errors:
        try:
            r = subprocess.run(command, cwd=task_dir, env=env, stdin=subprocess.DEVNULL, stdout=events, stderr=errors, timeout=minutes * 60)
            return r.returncode, False
        except subprocess.TimeoutExpired:
            return None, True


def run_one(task: str, arm: str, rep: int, model: str, minutes: int, runs_dir: Path, skip_existing: bool):
    name = f"{task}-{arm}-r{rep}"
    out = runs_dir / name
    if skip_existing and (out / "log/run.json").is_file():
        prev = json.loads((out / "log/run.json").read_text(encoding="utf-8"))
        if prev.get("status") == "finished":
            print(f"[SKIP] {name} (final={prev.get('final_bytes', 0)} bytes)", flush=True)
            return

    if out.exists():
        shutil.rmtree(out)
    task_dir, logs = out / "task", out / "log"
    task_dir.mkdir(parents=True)
    logs.mkdir()

    src_snap = SNAP_ROOT / arm
    if not src_snap.is_dir():
        raise FileNotFoundError(f"Snapshot missing: {src_snap} — run build_snapshots.py first")
    dst_snap = out / "video-craft"
    shutil.copytree(src_snap, dst_snap)
    save(logs / "snapshot.json", {p.relative_to(dst_snap).as_posix(): digest(p) for p in sorted(dst_snap.rglob("*")) if p.is_file()})

    (task_dir / "ENV.md").write_text(ENV, encoding="utf-8")
    (task_dir / "REQUEST.md").write_text(TASKS[task] + "\n", encoding="utf-8")

    command = [
        "node", str(PI_LAUNCHER),
        "--print", "--mode", "json",
        "--session", str(logs / "session.jsonl"),
        "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
        *pi_project_settings(task_dir, model),
        "--skill", str(dst_snap),
        "--model", model,
        "--",
        "请阅读当前目录的 REQUEST.md 和 ENV.md，完成这次委托。",
    ]
    meta = {
        "name": name, "task": task, "arm": arm, "rep": rep, "model": model,
        "status": "running", "start": datetime.now(timezone.utc).isoformat(),
    }
    save(logs / "run.json", meta)
    print(f">>> START {name} ({model})", flush=True)

    env = pi_env()
    code, timed_out = run_pi(command, task_dir, logs, env, "", minutes)
    final = task_dir / "output/final.mp4"
    if not final.is_file() and (logs / "session.jsonl").is_file():
        resume = command[:]
        resume[-1] = (
            "上次运行尚未写出 output/final.mp4（可能连接中断、超时或提前停止）。"
            "请在当前会话继续已完成的工作，尽快完成渲染与检查，交付可播放的 output/final.mp4。"
        )
        code, t2 = run_pi(resume, task_dir, logs, env, "-resume", 20)
        meta.update(resumed=True, resume_timed_out=t2)

    meta["killed_leftovers"] = kill_leftovers(out)
    meta.update(
        status="finished", exit_code=code, timed_out=timed_out,
        end=datetime.now(timezone.utc).isoformat(),
        final_bytes=final.stat().st_size if final.is_file() else 0,
    )
    save(logs / "run.json", meta)
    print(f"<<< DONE  {name} | exit={code} timeout={timed_out} final.mp4={meta['final_bytes']} bytes", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", default="qwen-token-plan-individual-cn/qwen3.8-flash")
    ap.add_argument("--arms", default="base,arm1-rules,arm2-ref,arm3-dual-examples,arm4-kit")
    ap.add_argument("--tasks", default="boltbench,doppler")
    ap.add_argument("--reps", type=int, default=2)
    ap.add_argument("--minutes", type=int, default=45)
    ap.add_argument("--skip-existing", action="store_true")
    args = ap.parse_args()

    model_tag = args.model.split("/")[-1].replace(".", "_")
    runs_dir = EVAL_ROOT / "runs" / model_tag
    runs_dir.mkdir(parents=True, exist_ok=True)

    arms = [x.strip() for x in args.arms.split(",") if x.strip()]
    tasks = [x.strip() for x in args.tasks.split(",") if x.strip()]

    # Interleave by rep so rep-1 across all arms completes before rep-2
    for rep in range(1, args.reps + 1):
        for task in tasks:
            for arm in arms:
                run_one(task, arm, rep, args.model, args.minutes, runs_dir, args.skip_existing)


if __name__ == "__main__":
    main()
