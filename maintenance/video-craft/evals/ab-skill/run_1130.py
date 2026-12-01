"""Stage-0 experiments of 2026-11-30, run serially (GPU work one at a time), approved by the user the same day.

A (main): openai-codex/gpt-6.1-sol, 4 new tasks x {no skill, current skill 3ea0445, exp/1130-a} x 2 reps = 24 runs.
   exp/1130-a adds two must-answer questions before coding (what the viewer must see and when; the one world that runs
   through the film), borrowed decisions pinned to seconds, and a look-and-revise floor.
B (side): deepseek/deepseek-flash, moon + bsearch x {current skill 3ea0445, exp/1130-b} x 3 reps = 12 runs.
   exp/1130-b only changes how examples are read (brief and storyboard first, grep the one function, never the whole scene.js).
   Stopped at 7 of 12 runs on 2026-12-01: the DeepSeek balance ran out (402), and the user chose to use the 7 as they are
   (moon cur r1-2, moon expB r1-2, bsearch cur r1-2, bsearch expB r1). Later side runs use Qwen 3.8 Flash (see run_ab.py).

    python -X utf8 -I run_1130.py <eval_root> [--only A|B] [--skip-existing]
Run names: <task>-<arm>-r<rep>, arm in noskill | cur | expA | expB. Interleaved by rep so time-of-day drift spreads evenly.
"""
import argparse
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
CUR = "3ea0445"
GPT, DS = "openai-codex/gpt-6.1-sol", "deepseek/deepseek-flash"


def jobs(which):
    out = []
    if which in ("", "A"):
        for rep in (1, 2):
            for task in ("moon", "bsearch", "drift", "teardown"):
                for arm, kind, rev in (("noskill", "noskill", None), ("cur", "skill", CUR), ("expA", "skill", "exp/1130-a")):
                    out.append((f"{task}-{arm}-r{rep}", task, kind, rev, GPT))
    if which in ("", "B"):
        for rep in (1, 2, 3):
            for task in ("moon", "bsearch"):
                for arm, rev in (("cur", CUR), ("expB", "exp/1130-b")):
                    out.append((f"B-{task}-{arm}-r{rep}", task, "skill", rev, DS))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("root", type=Path)
    ap.add_argument("--only", default="")
    ap.add_argument("--skip-existing", action="store_true")
    a = ap.parse_args()
    for name, task, kind, rev, model in jobs(a.only):
        out = a.root / "runs" / name
        if a.skip_existing and (out / "log/run.json").is_file():
            continue
        cmd = [sys.executable, "-X", "utf8", str(HERE / "run_ab.py"), task, kind, str(out), "--model", model]
        if rev:
            cmd += ["--rev", rev]
        print(f">>> {name}", flush=True)
        subprocess.run(cmd)
    subprocess.run([sys.executable, "-X", "utf8", str(HERE / "audit_ab.py"), str(a.root)])


if __name__ == "__main__":
    main()
