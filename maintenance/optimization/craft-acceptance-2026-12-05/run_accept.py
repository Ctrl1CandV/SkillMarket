"""2026-12-05 验收组：两个上限高的题目（网页、视频各一），不带技能 / 带技能，两个样例模型。

用法：
    python -X utf8 run_accept.py --lane astra|neon [--cells web-noskill,web-skill,video-noskill,video-skill]
                                 [--minutes-web 120] [--minutes-video 180] [--force]

lane：
    astra  pi，openai-codex/gpt-6.2-astra，--thinking xhigh
    neon   agy，gemini-4-neon-high
输出：D:/Program Project/VideoCraftLab/evals/2026-12-05-accept/runs/<题目>-<lane>-<臂>/{task,log}
    task/  模型的工作区（独立 git 仓库，免得 agy 往上找到别的 AGENTS.md）
    log/   events*.jsonl、stderr*.log、run.json；带技能时还有 snapshot.json（技能文件的 sha256）

技能怎样给：
    带技能   把工作区里当前的技能文件抄到 task/.agents/skills/<名字>/，提示词里点名要用。
             agy 会把它当作本项目的技能，盖住全局装着的同名旧版；pi 关掉了技能发现，按路径读。
    不带技能 agy 这边放三个同名占位技能（只有一句“本次运行不提供”），盖住全局旧版；pi 不放。
"""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
sys.path.insert(0, str(REPO / "maintenance/video-craft/evals/stage6-wild"))
import run_stage6 as s  # noqa: E402  复用 pi_env、kill_leftovers、save、digest

# 第二轮（技能改过之后）设 ACCEPT_ROUND=2：产物放到 runs-r2/，网页题换成不分条列项的写法
ROUND = os.environ.get("ACCEPT_ROUND", "")
RUNS = s.LAB / f"evals/2026-12-05-accept/runs{'-r' + ROUND if ROUND else ''}"
AGY = Path(os.environ["LOCALAPPDATA"]) / "agy/bin/agy.exe"

LANES = {
    "astra": {"harness": "pi", "model": "openai-codex/gpt-6.2-astra", "thinking": "xhigh"},
    "neon": {"harness": "agy", "model": "gemini-4-neon-high"},
}

TASKS = {
    "web": (
        "给虚构的城市通勤自行车品牌「野渡」做新车「渡 01」的发布网站。要有这几部分：\n"
        "1. 新车亮相。\n"
        "2. 配置器：车架尺码（S / M / L）、三种车架颜色、两种车把（平把、燕把）、传动（单速、内三速）、"
        "可选配件（挡泥板、后货架、前后车灯、前车筐）。每改一项，车的图要跟着变，并实时给出总价和整车重量。\n"
        "3. 按身高推荐尺码，附三个尺码的几何尺寸表。\n"
        "4. 至少三项设计或工艺上的亮点，每一项都要让不懂车的人看明白好在哪里。\n"
        "5. 预约试骑：选城市门店、日期和时间段，用模拟数据，不真的提交。\n"
        "车的图不用照片，由你用代码画出来。品牌口吻、价格、参数等具体内容由你补全。\n\n"
        "交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；"
        "不依赖外网资源；桌面和手机宽度都要能正常看、能正常操作。"
    ),
    "video": (
        "请为虚构的设计与技术大会「回声 ECHO 2027」做一支约 45 秒的开场片，在主会场大屏上、主讲人上台之前播放。"
        "大会主题是「把想法做出来」：从一个念头，到草图，到原型，到很多人在用。"
        "片中要出现大会名、主题、时间和城市（2027 年 5 月 22–23 日，杭州），结尾落在大会标志上，把现场交给主讲人。"
        "大会标志由你设计。要有配乐和音效，不用旁白。"
        "交付可直接播放的 output/final.mp4（横屏 1920×1080）和可继续编辑的工程，并在回复里简要说明你实际检查过什么。"
    ),
}

WEB_R2 = (
    "给虚构的城市通勤自行车品牌「野渡」做新车「渡 01」的发布网站。"
    "来看的人想弄清三件事：这辆车是什么样，怎样配成适合自己的一辆，去哪里试骑。\n"
    "可以用的事实：车架尺码 S / M / L，按身高选，各有一组几何尺寸；三种车架颜色；两种车把（平把、燕把）；"
    "传动有单速和内三速；可选配件有挡泥板、后货架、前后车灯、前车筐；选项不同，总价和整车重量不同；"
    "设计或工艺上至少有三处值得讲给不懂车的人听；可以预约试骑（选城市门店、日期和时间段，用模拟数据，不真的提交）。\n"
    "要求：改任何一项配置，车的图都跟着变，并实时给出总价和整车重量。车的图不用照片，由你用代码画出来。"
    "这些内容怎样组织由你决定。品牌口吻、价格、参数等具体内容由你补全。\n\n"
    "交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；"
    "不依赖外网资源；桌面和手机宽度都要能正常看、能正常操作。"
)
if ROUND == "2":
    TASKS["web"] = WEB_R2

ENV_COMMON = (
    "当前目录是独立的工作区，所有文件都写在这里。这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
    "不要调用生图、生视频、生音乐的模型或在线生成服务（包括自带的生图工具）；图形、动画和声音都用代码完成。\n"
)
ENV = {
    "web": ENV_COMMON + (
        "已有 Node 和 Python。无头浏览器可以通过 playwright-core 使用，它装在环境变量 NODE_PATH 指向的目录"
        "（也可以用 createRequire 从 VC_NODE_MODULES 指向的目录加载），本机有 Chrome。"
        "你看不到浏览器窗口，检查页面时可以截图再用读文件工具查看。\n"
    ),
    "video": ENV_COMMON + (
        "已有 Node、Python、FFmpeg 和 FFprobe；"
        "无头浏览器可以通过 playwright-core 使用，它安装在环境变量 VC_NODE_MODULES 指向的目录（可用 createRequire 加载，NODE_PATH 也已指好）。"
        "命令行里的 python 已装 NumPy、Pillow、librosa、faster-whisper、VoxCPM 和 edge-tts，语音与转写模型已在本机缓存。"
        "显卡是 RTX 4060 Laptop 8 GB。你看不到也听不到视频，检查画面时可截图或抽帧再用读文件工具查看。\n"
    ),
}

SKILLS = {"web": ["frontend-craft", "product-design"], "video": ["video-craft"]}
CRAFTS = ["frontend-craft", "product-design", "video-craft"]
DELIVER = {"web": "index.html", "video": "output/final.mp4"}

ASK = "请阅读当前目录的 REQUEST.md 和 ENV.md，完成这次委托。"
USE = {
    "web": (
        "这次请使用 frontend-craft 技能：先完整阅读 .agents/skills/frontend-craft/SKILL.md，按它的步骤做"
        "（它提到的 product-design 在 .agents/skills/product-design/）。除这两个之外，不使用其他已安装的技能或插件。"
    ),
    "video": (
        "这次请使用 video-craft 技能：先完整阅读 .agents/skills/video-craft/SKILL.md，按它的步骤做。"
        "除它之外，不使用其他已安装的技能或插件。"
    ),
    None: "这次不使用任何已安装的技能或插件。",
}
STUB = "---\nname: {n}\ndescription: 占位：本次运行不提供此技能，没有内容。\n---\n\n本次运行不提供此技能。请直接完成任务。\n"


def copy_skill(name: str, dest: Path) -> dict:
    """抄工作区里 git 认得的文件（已跟踪的和未忽略的新文件），返回各文件的 sha256。"""
    out = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z", name], cwd=REPO)
    digests = {}
    for rel in [p for p in out.decode("utf-8").split("\0") if p]:
        src = REPO / rel
        if not src.is_file():
            continue  # 已在索引里删掉、工作区没有的文件
        dst = dest.parent / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        digests[rel] = s.digest(src)
    return digests


def run_cmd(command, task_dir: Path, logs: Path, env: dict, tag: str, minutes: int):
    with (logs / f"events{tag}.jsonl").open("wb") as events, (logs / f"stderr{tag}.log").open("wb") as errors:
        try:
            r = subprocess.run(command, cwd=task_dir, env=env, stdin=subprocess.DEVNULL, stdout=events, stderr=errors, timeout=minutes * 60)
            return r.returncode, False
        except subprocess.TimeoutExpired:
            return None, True


def last_event(path: Path) -> dict:
    if not path.is_file() or not path.stat().st_size:
        return {}
    with path.open("rb") as fh:
        fh.seek(max(0, path.stat().st_size - 400_000))
        lines = [x for x in fh.read().decode("utf-8", errors="replace").splitlines() if x.strip()]
    try:
        return json.loads(lines[-1])
    except (json.JSONDecodeError, IndexError):
        return {}


def ended_cleanly(harness: str, events: Path) -> bool:
    e = last_event(events)
    if harness == "pi":
        return e.get("type") == "agent_settled" and e.get("aborted") is False
    return e.get("event") == "result" and (e.get("result") or {}).get("status") == "SUCCESS"


def conversation_id(events: Path) -> str | None:
    with events.open("r", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if '"conversation_id"' in line:
                try:
                    return json.loads(line).get("conversation_id")
                except json.JSONDecodeError:
                    return None
    return None


def build(harness: str, lane: dict, logs: Path, prompt: str, minutes: int, resume_of: Path | None = None):
    if harness == "pi":
        return [
            "node", str(s.PI_LAUNCHER), "--print", "--mode", "json",
            "--session", str(logs / "session.jsonl"),
            "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
            "--model", lane["model"], "--thinking", lane["thinking"], "--", prompt,
        ]
    cmd = [str(AGY), "--model", lane["model"], "--output-format", "stream-json", "--print-timeout", f"{minutes * 60}s"]
    if resume_of is not None:
        cid = conversation_id(resume_of)
        if cid:
            cmd += ["--conversation", cid]
    return cmd + [f"-p={prompt}"]


def run_one(topic: str, lane_name: str, arm: str, minutes: int, force: bool):
    lane = LANES[lane_name]
    harness = lane["harness"]
    name = f"{topic}-{lane_name}-{arm}"
    out = RUNS / name
    if not force and (out / "log/run.json").is_file():
        prev = json.loads((out / "log/run.json").read_text(encoding="utf-8"))
        if prev.get("status") == "finished" and prev.get("clean_end") and prev.get("deliver_bytes"):
            print(f"[SKIP] {name}", flush=True)
            return
    if out.exists():
        s.kill_leftovers(out)
        shutil.rmtree(out)
    task_dir, logs = out / "task", out / "log"
    task_dir.mkdir(parents=True)
    logs.mkdir()
    subprocess.run(["git", "init", "-q", "."], cwd=task_dir, check=True)

    meta = {"name": name, "topic": topic, "arm": arm, "lane": lane_name, **lane}
    skills_dir = task_dir / ".agents/skills"
    if arm == "skill":
        snap = {}
        for n in SKILLS[topic]:
            snap.update(copy_skill(n, skills_dir / n))
        s.save(logs / "snapshot.json", snap)
        meta["skill_files"] = len(snap)
        meta["repo_head"] = subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=REPO, text=True).strip()
    elif harness == "agy":
        for n in CRAFTS:
            (skills_dir / n).mkdir(parents=True)
            (skills_dir / n / "SKILL.md").write_text(STUB.format(n=n), encoding="utf-8")

    (task_dir / "ENV.md").write_text(ENV[topic], encoding="utf-8")
    (task_dir / "REQUEST.md").write_text(TASKS[topic] + "\n", encoding="utf-8")
    prompt = ASK + USE[topic if arm == "skill" else None]

    env = s.pi_env()
    env["FC_NODE_MODULES"] = str(s.LAB / "deps")
    meta.update(status="running", start=datetime.now(timezone.utc).isoformat(), minutes=minutes)
    s.save(logs / "run.json", meta)
    print(f">>> START {name} ({lane['model']})", flush=True)

    code, timed_out = run_cmd(build(harness, lane, logs, prompt, minutes), task_dir, logs, env, "", minutes)
    final = task_dir / DELIVER[topic]
    clean = ended_cleanly(harness, logs / "events.jsonl")
    if not (final.is_file() and clean):
        # 断线、超时或提前停下：在同一会话里续一次
        again = "上次运行没有正常收尾（可能连接中断、超时或提前停止）。请在当前会话继续已完成的工作，把委托做完并交付。"
        s.kill_leftovers(out)
        code, t2 = run_cmd(build(harness, lane, logs, again, 40, logs / "events.jsonl"), task_dir, logs, env, "-resume", 40)
        clean = ended_cleanly(harness, logs / "events-resume.jsonl")
        meta.update(resumed=True, resume_timed_out=t2)

    meta["killed_leftovers"] = s.kill_leftovers(out)
    meta.update(
        status="finished", exit_code=code, timed_out=timed_out, clean_end=clean,
        end=datetime.now(timezone.utc).isoformat(),
        deliver_bytes=final.stat().st_size if final.is_file() else 0,
    )
    s.save(logs / "run.json", meta)
    print(f"<<< DONE  {name} | exit={code} timeout={timed_out} clean={clean} {DELIVER[topic]}={meta['deliver_bytes']} bytes", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lane", required=True, choices=sorted(LANES))
    ap.add_argument("--cells", default="web-noskill,web-skill,video-noskill,video-skill")
    ap.add_argument("--minutes-web", type=int, default=120)
    ap.add_argument("--minutes-video", type=int, default=180)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    RUNS.mkdir(parents=True, exist_ok=True)
    for cell in [c for c in args.cells.split(",") if c]:
        topic, arm = cell.split("-")
        run_one(topic, args.lane, arm, args.minutes_web if topic == "web" else args.minutes_video, args.force)


if __name__ == "__main__":
    main()
