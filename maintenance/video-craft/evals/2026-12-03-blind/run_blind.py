"""2026-12-03 三臂盲评素材：不带技能 / 旧版 1.5.1 / 去锚定后的 1.6.0，两个新题目。

复用 stage6-wild/run_stage6.py 的运行方式（独立工作区、git archive 技能快照、串行）。
用法：
    python -X utf8 run_blind.py [--arms noskill,old,new] [--tasks porthole,market] [--minutes 35]
输出：D:/Program Project/VideoCraftLab/evals/2026-12-03-blind/runs/<task>-<arm>/
换模型时设环境变量 BLIND_TAG=<名字>，产物放到 runs-<名字>/，盲评页放到 blind-<名字>/。
同一臂要多跑几次时也用 BLIND_TAG 分开存放。
"""
import argparse
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stage6-wild"))
import run_stage6 as s  # noqa: E402

SFX = f"-{os.environ['BLIND_TAG']}" if os.environ.get("BLIND_TAG") else ""
RUNS = s.LAB / f"evals/2026-12-03-blind/runs{SFX}"
# old = 1.5.1 所在提交；new 默认取 HEAD，要试未提交的版本时用 BLIND_NEW_REF 指定一个快照提交
REFS = {"noskill": None, "old": "75d09dc", "new": os.environ.get("BLIND_NEW_REF", "HEAD")}

s.TASKS = {
    "porthole": (
        "请做一支约 30 秒的有声科普动画，给对工程好奇的中学生讲清楚：为什么客机的舷窗都是圆角的。"
        "早期方形舷窗的尖角会让应力集中，机舱反复增压后裂纹从角上开始；改成圆角后，应力沿着弧线分散开。"
        "要有自然的中文旁白。" + s.TAIL
    ),
    "market": (
        "请为虚构的社区周末市集「南巷早市」制作一支约 20 秒的开市预告短片。"
        "每周六早上七点到十一点，三十多个摊位：当季蔬果、现磨豆浆、手作面包、旧书交换。"
        "受众是住在附近的年轻家庭。要有配乐和环境音效。" + s.TAIL
    ),
}

NET = ("fetch failed", "econnreset", "socket", "etimedout", "timed out", "network")


def network_failed(run: Path) -> bool:
    text = ""
    for f in (run / "log").glob("stderr*.log"):
        text += f.read_text(encoding="utf-8", errors="replace").lower()
    # --mode json 下网络错误写在事件流末尾而不是 stderr
    for f in (run / "log").glob("events*.jsonl"):
        with f.open("rb") as fh:
            fh.seek(max(0, f.stat().st_size - 4000))
            text += fh.read().decode("utf-8", errors="replace").lower()
    return any(k in text for k in NET)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", default="openai-codex/gpt-6.2-sol")
    ap.add_argument("--tasks", default="porthole,market")
    ap.add_argument("--arms", default="noskill,old,new")
    ap.add_argument("--minutes", type=int, default=35)
    args = ap.parse_args()
    RUNS.mkdir(parents=True, exist_ok=True)
    for task in [x for x in args.tasks.split(",") if x]:
        for arm in [x for x in args.arms.split(",") if x]:
            for attempt in range(1, 4):
                s.run_one(task, arm, REFS[arm], args.model, args.minutes, RUNS, True)
                run = RUNS / f"{task}-{arm}"
                meta = json.loads((run / "log/run.json").read_text(encoding="utf-8"))
                if meta.get("final_bytes") or not network_failed(run):
                    break
                # 网络中断且没有成片：改掉 finished 标记后整条重跑
                meta["status"] = f"network-failed-attempt-{attempt}"
                (run / "log/run.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
