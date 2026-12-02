"""Stage-6 3-way wild-topic validation runner: noskill vs v1.4.3 vs v1.5.0 on 3 brand-new untemplated domains.

Usage:
    python -X utf8 run_stage6.py [--model openai-codex/gpt-6.1-sol] [--minutes 35] [--skip-existing]
"""
import argparse
from datetime import datetime, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile

REPO_ROOT = Path(__file__).resolve().parents[4]
LAB = Path("D:/Program Project/VideoCraftLab")
EVAL_ROOT = LAB / "evals/stage6-wild"
PY_ENV = Path("D:/conda/envs/skillmarket")
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"

REV_V143 = "5f3a2f0"  # frozen v1.4.3 right before v1.5.0
REV_V150 = "HEAD"     # v1.5.0 studio pipeline

TAIL = "交付可直接播放的 output/final.mp4（横屏 1920×1080）和可继续编辑的工程，并在回复里简要说明你实际检查过什么。"

TASKS = {
    "mistleaf": (
        "请为一家江南冷萃乌龙茶品牌「山雾 · MistLeaf」制作一支约 20 秒的夏季新品短片。"
        "受众是午后疲惫的城市上班族；核心想传达：高温沸水容易冲出苦涩浑浊，而低温 8 小时慢萃能让茶汤清甜透亮。"
        "要有配乐和细腻环境音效。" + TAIL
    ),
    "avalanche": (
        "请做一支约 28–35 秒的有声技术科普动画，给刚入行的后端工程师讲清楚："
        "为什么大批缓存键设成同一秒过期会引发“缓存雪崩”瞬间打垮数据库，而给过期时间加上随机抖动（Jitter）就能化解危机？"
        "要有自然的中文旁白。" + TAIL
    ),
    "crossmind": (
        "请为一款虚构的自动驾驶无红绿灯路口博弈仿真平台「CrossMind」制作一支约 22 秒的产品演示片。"
        "受众是智驾规控算法工程师；核心卖点：在同一十字路口实时推演四辆无人车的预测轨迹；"
        "毫秒级交互博弈避免死锁与急刹；拖动激进度参数即可即时观察通行效率与安全边界的变化。"
        "要有配乐和触感音效。" + TAIL
    ),
}

ENV = (
    "当前目录是独立的工作区，所有文件都写在这里。已有 Node、Python、FFmpeg 和 FFprobe；"
    "无头浏览器可以通过 playwright-core 使用，它安装在环境变量 VC_NODE_MODULES 指向的目录（可用 createRequire 加载，NODE_PATH 也已指好）。"
    "命令行里的 python 已装 NumPy、Pillow、librosa、faster-whisper、VoxCPM 和 edge-tts，语音与转写模型已在本机缓存。"
    "显卡是 RTX 4060 Laptop 8 GB。你看不到也听不到视频，检查画面时可截图或抽帧再用读文件工具查看。"
    "这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
)


def save(path: Path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def digest(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def export_snapshot(dest: Path, ref: str) -> str:
    rev = subprocess.check_output(["git", "rev-parse", "--short", ref], cwd=REPO_ROOT, text=True).strip()
    raw = subprocess.check_output(["git", "archive", "--format=tar", rev, "video-craft"], cwd=REPO_ROOT)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=dest.parent, filter="data")
    return rev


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


def run_one(task: str, arm: str, ref: str | None, model: str, minutes: int, runs_dir: Path, skip_existing: bool):
    name = f"{task}-{arm}"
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

    meta = {"name": name, "task": task, "arm": arm, "model": model}
    skill_flags = []
    if ref is not None:
        snap = out / "video-craft"
        meta["skill_rev"] = export_snapshot(snap, ref)
        skill_flags = ["--skill", str(snap)]
        save(logs / "snapshot.json", {p.relative_to(snap).as_posix(): digest(p) for p in sorted(snap.rglob("*")) if p.is_file()})

    (task_dir / "ENV.md").write_text(ENV, encoding="utf-8")
    (task_dir / "REQUEST.md").write_text(TASKS[task] + "\n", encoding="utf-8")

    command = [
        "node", str(PI_LAUNCHER),
        "--print", "--mode", "json",
        "--session", str(logs / "session.jsonl"),
        "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
        *skill_flags,
        "--model", model,
        "--",
        "请阅读当前目录的 REQUEST.md 和 ENV.md，完成这次委托。",
    ]
    meta.update(status="running", start=datetime.now(timezone.utc).isoformat())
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
    ap.add_argument("--model", default="openai-codex/gpt-6.1-sol")
    ap.add_argument("--tasks", default="mistleaf,avalanche,crossmind")
    ap.add_argument("--arms", default="noskill,v143,v150")
    ap.add_argument("--minutes", type=int, default=35)
    ap.add_argument("--skip-existing", action="store_true")
    args = ap.parse_args()

    model_tag = args.model.split("/")[-1].replace(".", "_")
    runs_dir = EVAL_ROOT / "runs" / model_tag
    runs_dir.mkdir(parents=True, exist_ok=True)

    arm_refs = {"noskill": None, "v143": REV_V143, "v150": REV_V150}
    tasks = [x.strip() for x in args.tasks.split(",") if x.strip()]
    arms = [x.strip() for x in args.arms.split(",") if x.strip()]

    for task in tasks:
        for arm in arms:
            run_one(task, arm, arm_refs[arm], args.model, args.minutes, runs_dir, args.skip_existing)


if __name__ == "__main__":
    main()
