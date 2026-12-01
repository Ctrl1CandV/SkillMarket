"""With-skill vs no-skill A/B runner for video-craft (layer-4 retrospective, 2026-11-28).

Usage:
    python run_ab.py <task> <arm: noskill|skill> <out_dir> [--model qwen-token-plan-individual-cn/qwen3.8-flash] [--minutes 90]

Same REQUEST.md and ENV.md in both arms; neither names a skill or a tool. The skill arm gets a git-archive snapshot of
video-craft at HEAD via --skill. Runs live outside the repo (VideoCraftLab/evals/...). Adapted from
../2026-11-26-stem-blind/run_blind.py for the 4060 laptop paths.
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

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[3]
LAB = Path("D:/Program Project/VideoCraftLab")
PY_ENV = Path("D:/conda/envs/skillmarket")
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"
SONG = LAB / "music/she-dreams-in-blue/song.mp3"

TAIL = "交付可直接播放的 output/final.mp4（横屏 1920×1080）和可继续编辑的工程，并在回复里简要说明你实际检查过什么。"

TASKS = {
    # lessons and explainers
    "ice": "请做一支 40–60 秒的科普短视频，给初中生讲清楚“为什么冰会浮在水上”。要有自然的中文旁白。" + TAIL,
    "sum": "请做一支 45–75 秒的讲题视频，给高一学生用图形直观地证明 1 + 2 + … + n = n(n+1)/2。要有自然的中文旁白。" + TAIL,
    # software and product promo
    "tomo": (
        "请为一款番茄钟 App「Tomo」做一支 25–35 秒的产品宣传片。它的三个卖点：一键开始 25 分钟专注；"
        "到点用柔和的声音提醒你休息；每周统计你专注了多少小时。要有配乐或音效。" + TAIL
    ),
    # music video
    "mv": (
        "song.mp3 是一首歌的副歌段落，30 秒（Josh Woodward《She Dreams in Blue》，CC BY 4.0，署名要求见 ATTRIBUTION.txt）。"
        "请为这 30 秒做一支 MV，画面要跟着音乐走，成片带原曲音轨。" + TAIL
    ),
    # opener
    "podcast": "请为一档讲城市历史的中文播客《旧城新声》做一个 8–12 秒的片头，要有声音。" + TAIL,
    # 2026-11-30 development set (stage-0 experiments A/B); never quote these in skill text
    "moon": "请做一支 40–60 秒的科普短视频，给小学高年级学生讲清楚“为什么月亮会有圆缺”。要有自然的中文旁白。" + TAIL,
    "bsearch": (
        "请做一支 45–75 秒的讲题视频，给刚学编程的大学生讲清楚：二分查找为什么每一步都能排除一半，"
        "在 1000 个有序数里最多要找几次。要有自然的中文旁白。" + TAIL
    ),
    "drift": (
        "请为一款离线优先的笔记 App「Drift」做一支 25–35 秒的产品宣传片。它的三个卖点：没网也能写，联网后自动同步；"
        "用双向链接把笔记连成一张网；一键把一页笔记导出成排好版的 PDF。要有配乐或音效。" + TAIL
    ),
    "teardown": "请为一档科技产品拆解评测节目《拆机实验室》做一个 8–12 秒的片头，要有声音。" + TAIL,
}

ENV = (
    "当前目录是独立的工作区，所有文件都写在这里。已有 Node、Python、FFmpeg 和 FFprobe；"
    "无头浏览器可以通过 playwright-core 使用，它安装在环境变量 VC_NODE_MODULES 指向的目录（可用 createRequire 加载，NODE_PATH 也已指好）。"
    "命令行里的 python 已装 NumPy、Pillow、librosa、faster-whisper、VoxCPM 和 edge-tts，语音与转写模型已在本机缓存。"
    "显卡是 RTX 4060 Laptop 8 GB。你看不到也听不到视频，检查画面时可截图或抽帧再用读文件工具查看。"
    "这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
)

# deepseek-flash was the side model until 2026-12-01 (too costly); qwen-token-plan-individual-cn/qwen3.8-flash replaces it
COMPACT_AT = {"deepseek/deepseek-flash": 180_000, "qwen-token-plan-individual-cn/qwen3.8-flash": 180_000}
LISTED_WINDOW = {"deepseek/deepseek-flash": 1_000_000, "qwen-token-plan-individual-cn/qwen3.8-flash": 1_000_000}


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def save(path: Path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def export_snapshot(dest: Path, ref: str = "HEAD") -> str:
    rev = subprocess.check_output(["git", "rev-parse", "--short", ref], cwd=REPO_ROOT, text=True).strip()
    raw = subprocess.check_output(["git", "archive", "--format=tar", rev, "video-craft"], cwd=REPO_ROOT)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=dest.parent, filter="data")
    return rev


def pi_project_settings(task: Path, model: str):
    if model not in COMPACT_AT:
        return []
    settings = {"compaction": {"modelOverrides": {model: {"reserveTokens": LISTED_WINDOW[model] - COMPACT_AT[model]}}}}
    (task / ".pi").mkdir(exist_ok=True)
    save(task / ".pi/settings.json", settings)
    return ["--approve"]


def pi_env():
    env = dict(os.environ)
    mods = LAB / "deps/node_modules"
    proxy = "http://127.0.0.1:7897"  # the session-injected proxy fails TLS on this machine; the system proxy works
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


def run_pi(command, task, logs, env, tag, minutes):
    with (logs / f"events{tag}.jsonl").open("wb") as events, (logs / f"stderr{tag}.log").open("wb") as errors:
        try:
            r = subprocess.run(command, cwd=task, env=env, stdin=subprocess.DEVNULL, stdout=events, stderr=errors, timeout=minutes * 60)
            return r.returncode, False
        except subprocess.TimeoutExpired:
            return None, True


def kill_leftovers(run_dir: Path):
    """Agents sometimes leave background servers (python -m http.server, node watchers) running; stop every process
    tree whose command line mentions this run's folder so files and ports are free for the next run."""
    needle = str(run_dir).replace("\\", "/").lower()
    ps = ("Get-CimInstance Win32_Process | ForEach-Object { $m = [int]($_.CommandLine -and $_.CommandLine.Replace('\\','/').ToLower()"
          f".Contains('{needle}')); \"$($_.ProcessId) $($_.ParentProcessId) $m\" }}")
    rows = [r.split() for r in subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True).stdout.splitlines()]
    parent = {int(r[0]): int(r[1]) for r in rows if len(r) == 3}
    # never kill ourselves or whatever launched us (a shell whose command line happens to contain the path)
    keep, p = set(), os.getpid()
    while p and p not in keep:
        keep.add(p)
        p = parent.get(p, 0)
    hits = [int(r[0]) for r in rows if len(r) == 3 and r[2] == "1" and int(r[0]) not in keep]
    for pid in hits:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(pid)], capture_output=True)
    return hits


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("task", choices=sorted(TASKS))
    ap.add_argument("arm", choices=["noskill", "skill"])
    ap.add_argument("out", type=Path)
    ap.add_argument("--model", default="qwen-token-plan-individual-cn/qwen3.8-flash")
    ap.add_argument("--minutes", type=int, default=90)
    ap.add_argument("--rev", default="HEAD", help="commit to snapshot video-craft from (pin it across a batch)")
    args = ap.parse_args()

    out = args.out.resolve()
    if out.exists() and any(out.iterdir()):
        ap.error(f"Output directory is not empty: {out}")
    task, logs = out / "task", out / "log"
    task.mkdir(parents=True)
    logs.mkdir()

    meta = {"task": args.task, "arm": args.arm, "model": args.model}
    skill_flags = []
    if args.arm == "skill":
        snapshot = out / "video-craft"
        meta["skill_rev"] = export_snapshot(snapshot, args.rev)
        skill_flags = ["--skill", str(snapshot)]
        save(logs / "snapshot.json", {p.relative_to(snapshot).as_posix(): digest(p) for p in sorted(snapshot.rglob("*")) if p.is_file()})

    (task / "ENV.md").write_text(ENV, encoding="utf-8")
    (task / "REQUEST.md").write_text(TASKS[args.task] + "\n", encoding="utf-8")
    if args.task == "mv":
        # 30 s chorus: 1:00-1:30 (sections 4-5 of the song map), short fades; -1.5 dB so the mp3 re-encode does not clip
        subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", "60", "-t", "30", "-i", str(SONG),
                        "-af", "volume=-1.5dB,afade=t=in:d=0.3,afade=t=out:st=29.5:d=0.5", "-c:a", "libmp3lame", "-q:a", "2",
                        str(task / "song.mp3")], check=True)
        shutil.copy(SONG.parent / "ATTRIBUTION.txt", task / "ATTRIBUTION.txt")

    command = [
        "node", str(PI_LAUNCHER),
        "--print", "--mode", "json",
        "--session", str(logs / "session.jsonl"),
        "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
        *pi_project_settings(task, args.model),
        *skill_flags,
        "--model", args.model,
        "--",
        "请阅读当前目录的 REQUEST.md 和 ENV.md，完成这次委托。",
    ]
    env = pi_env()
    meta.update(command=command, status="running", start=datetime.now(timezone.utc).isoformat())
    save(logs / "run.json", meta)

    code, timed_out = run_pi(command, task, logs, env, "", args.minutes)
    final = task / "output/final.mp4"
    if not final.is_file() and (logs / "session.jsonl").is_file():
        resume = command[:]
        resume[-1] = ("上次运行尚未写出 output/final.mp4（可能连接中断、超时或提前停止）。请在当前会话继续已完成的工作，"
                      "尽快完成渲染与检查，交付可播放的 output/final.mp4。")
        code, t2 = run_pi(resume, task, logs, env, "-resume", 30)
        meta.update(resumed=True, resume_timed_out=t2)

    meta["killed_leftovers"] = kill_leftovers(out)
    meta.update(status="finished", exit_code=code, timed_out=timed_out, end=datetime.now(timezone.utc).isoformat(),
                final_bytes=final.stat().st_size if final.is_file() else 0)
    save(logs / "run.json", meta)
    print(f"[{args.task} | {args.arm} | {args.model}] exit={code} timeout={timed_out} final.mp4={meta['final_bytes']} bytes", flush=True)


if __name__ == "__main__":
    main()
