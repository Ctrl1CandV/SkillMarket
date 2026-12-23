"""整队换班：更新共同约定 → 停旧任务 → 开新任务 → 核对全员在线。

用法：
  python -I shift_team.py <配置.json> --check   只核对，不改任何状态（统筹者交给使用者之前先跑）
  python -I shift_team.py <配置.json>           正式换班（使用者在自己的终端跑；团队成员跑会把自己也停掉，脚本会拒绝）

配置（路径相对 root；没有旧任务时 old_mission 留空字符串）：
  {
    "root": "D:/work/myapp",
    "crew": "myapp-v2",
    "old_mission": "01MA...",
    "title": "第 2 阶段：能用起来",
    "goal_file": "runner/missions/阶段2.md",
    "conventions_file": "runner/crew-conventions.md",
    "project": "myapp",
    "must_read": ["AGENTS.md", "docs/STATUS.md"]
  }
没在 Runner 注册项目就删掉 project，新任务直接用 root 当工作目录。

退出码：0 成功；1 没换成，按提示处理后可以重跑；2 新任务已经开了但有槽位不正常，不要重跑。
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time

MUST_READ_LIMIT = 30 * 1024
WAIT_ONLINE_SECONDS = 60
SETTLE_SECONDS = 15  # 刚起来就崩溃的，要隔一会再看一次才看得出
WAIT_STOP_SECONDS = 15
REQUIRED = ("root", "crew", "title", "goal_file", "conventions_file")
PLACEHOLDER = re.compile(r"<[^<>\n]*[\u4e00-\u9fff…][^<>\n]*>")


class Stop(Exception):
    """带着给人看的一句话停下。"""


def find_runner():
    exe = shutil.which("runner")
    if exe:
        return exe
    candidate = os.path.join(os.environ.get("APPDATA", ""), "com.wycstudios.runner", "bin", "runner.exe")
    if os.path.isfile(candidate):
        return candidate
    raise Stop("找不到 runner 命令，请确认 Runner 已安装。")


def runner(exe, *args):
    try:
        return subprocess.run([exe, *args], capture_output=True, encoding="utf-8", errors="replace", timeout=180)
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(args, 124, "", "180 秒没有返回")
    except OSError as exc:
        raise Stop(f"执行 runner 失败：{exc}")


def reason(run):
    return (run.stderr or run.stdout).strip() or f"退出码 {run.returncode}"


def runner_json(exe, *args):
    run = runner(exe, *args, "--json")
    if run.returncode:
        raise Stop(f"runner {' '.join(args)} 失败：{reason(run)}")
    try:
        return json.loads(run.stdout)
    except ValueError:
        raise Stop(f"runner {' '.join(args)} 返回的不是 JSON")


def same_dir(a, b):
    return bool(a and b) and os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b))


def load_config(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            cfg = json.load(f)
    except (OSError, ValueError) as exc:
        raise Stop(f"配置读不了：{exc}")
    if not isinstance(cfg, dict):
        raise Stop("配置要写成一个 JSON 对象")
    missing = [k for k in REQUIRED if not str(cfg.get(k) or "").strip()]
    if "old_mission" not in cfg:
        missing.append("old_mission（没有旧任务就写空字符串）")
    if missing:
        raise Stop("配置缺：" + "、".join(missing))
    if not os.path.isdir(cfg["root"]):
        raise Stop(f"root 不存在：{cfg['root']}")
    for key in ("goal_file", "conventions_file"):
        cfg[key] = os.path.normpath(os.path.join(cfg["root"], cfg[key]))
    cfg["must_read"] = [os.path.normpath(os.path.join(cfg["root"], p)) for p in cfg.get("must_read") or []]
    return cfg


def check(exe, cfg):
    """只读核对。返回 (旧任务 id 或 None, 应在线的槽位名)；有问题就抛 Stop，一次说全。"""
    problems, total = [], 0
    print("== 文件")
    for path in dict.fromkeys([cfg["conventions_file"], cfg["goal_file"], *cfg["must_read"]]):
        if not os.path.isfile(path) or not os.path.getsize(path):
            problems.append(f"文件不存在或是空的：{path}")
            continue
        size = os.path.getsize(path)
        total += size
        print(f"  {size / 1024:5.1f} KB  {path}")
    for path in (cfg["conventions_file"], cfg["goal_file"]):
        if os.path.isfile(path):
            with open(path, encoding="utf-8-sig", errors="replace") as f:
                left = PLACEHOLDER.findall(f.read())
            if left:
                print(f"  留意：{os.path.basename(path)} 里有 {len(left)} 处尖括号，如 {left[0]}，看看是不是模板没填完")
    note = "，偏多，新会话读得慢，能删就删" if total > MUST_READ_LIMIT else ""
    print(f"  合计 {total / 1024:.1f} KB{note}")

    print("== crew")
    handles = []
    for slot in runner_json(exe, "crew", "show", cfg["crew"]).get("slots") or []:
        handle, pinned = slot.get("slot_handle"), [slot.get(k) for k in ("runtime_override", "model_override", "effort_override")]
        handles.append(handle)
        print(f"  {handle}: {' / '.join(str(v) for v in pinned)}")
        if not all(pinned):
            problems.append(f"槽位 {handle} 没钉死运行时、模型或思考强度")
    if not handles:
        problems.append(f"crew {cfg['crew']} 里没有槽位")

    print("== 任务")
    missions, old = runner_json(exe, "mission", "list"), None
    projects = runner_json(exe, "project", "list")
    here = {p["id"] for p in projects if same_dir(p.get("cwd"), cfg["root"])}
    if cfg.get("project"):
        named = [p for p in projects if cfg["project"] in (p["id"], p["name"])]
        if not named:
            problems.append(f"Runner 里没有叫 {cfg['project']} 的项目")
        elif not here & {p["id"] for p in named}:
            problems.append(f"项目 {cfg['project']} 的目录是 {named[0].get('cwd')}，和 root 不是同一个")
    prefix = str(cfg["old_mission"] or "").strip()
    if prefix:
        hits = [m for m in missions if m["id"].startswith(prefix)]
        if len(hits) == 1:
            old = hits[0]
            print(f"  旧任务：{old['title']}（{old['id']}，{'在跑' if old.get('any_session_live') else '已停'}）")
            if not same_dir(old.get("cwd"), cfg["root"]) and old.get("project_id") not in here:
                problems.append(f"旧任务的目录是 {old.get('cwd')}，不属于这个项目，看看编号是不是填错了")
        else:
            problems.append(f"旧任务 {prefix} 在列表里找到 {len(hits)} 个，应该正好 1 个")
    for m in missions:
        if not m.get("any_session_live") or m is old:
            continue
        if m.get("crew_name") == cfg["crew"]:
            problems.append(f"crew {cfg['crew']} 已经有一个任务在跑：{m['title']}（{m['id']}）。可能已经换过班了")
        elif same_dir(m.get("cwd"), cfg["root"]):
            problems.append(f"同一个目录里还有任务在跑：{m['title']}（{m['id']}）。它要是旧任务，就填进 old_mission")
    if problems:
        raise Stop("核对没通过，什么都没改：\n" + "\n".join(f"  - {p}" for p in problems))
    return old, handles


def stop_old(exe, old):
    """停旧任务，亲眼看到它停了才算数。停掉以后 status 仍写着 running，只能看 any_session_live。"""
    run = runner(exe, "mission", "stop", old["id"])
    deadline = time.monotonic() + WAIT_STOP_SECONDS
    while True:
        try:
            live = next((m.get("any_session_live") for m in runner_json(exe, "mission", "list") if m["id"] == old["id"]), False)
        except Stop:
            live = True
        if not live:
            return
        if run.returncode or time.monotonic() >= deadline:
            why = reason(run) if run.returncode else "还有成员在跑"
            raise Stop(f"旧任务没停干净，新任务没开：{why}\n成员可能已经停了一部分。重跑本脚本会接着换班；要退回旧团队就跑：runner mission resume {old['id']}")
        time.sleep(2)


def wait_online(exe, mission, handles):
    """等全员在线，隔一会再看一次还在才算；返回不正常的槽位 {名字: 状态}。"""
    deadline, seen = time.monotonic() + WAIT_ONLINE_SECONDS, False
    while True:
        try:
            sessions = {s.get("handle"): s.get("status") for s in runner_json(exe, "mission", "show", mission).get("sessions") or []}
            bad = {h: sessions.get(h, "没出现") for h in handles if sessions.get(h) != "running"}
        except Stop as exc:
            bad = {"全部": f"读不到状态，{exc}"}
        if (not bad and seen) or (bad and time.monotonic() >= deadline):
            return bad
        seen = not bad
        time.sleep(SETTLE_SECONDS if seen else 3)


def shift(exe, cfg, old, handles):
    run = runner(exe, "crew", "update", cfg["crew"], "--conventions-file", cfg["conventions_file"])
    if run.returncode:
        raise Stop(f"更新共同约定失败，旧任务没动：{reason(run)}")
    print("1/4 共同约定已更新")

    if old and old.get("any_session_live"):
        stop_old(exe, old)
        print("2/4 旧任务已停（没归档，随时能恢复）")
    else:
        print("2/4 没有要停的旧任务")

    where = ["--project", cfg["project"]] if cfg.get("project") else ["--cwd", cfg["root"]]
    run = runner(exe, "mission", "start", "--crew", cfg["crew"], "--title", cfg["title"], "--goal-file", cfg["goal_file"], *where, "-q")
    mission = run.stdout.strip()
    if run.returncode or not mission:
        back = f"\n先看 runner mission list 里有没有刚开的新任务；确实没有，要退回旧团队就跑：runner mission resume {old['id']}" if old else ""
        raise Stop(f"新任务没开成：{reason(run)}{back}")
    print(f"3/4 新任务已开：{mission}")

    bad = wait_online(exe, mission, handles)
    if bad:
        print("4/4 有槽位不正常：" + "，".join(f"{h}（{s}）" for h, s in bad.items()))
        print(f"新任务已经开了，不要重跑本脚本。把这段输出贴给 @coordinator；他没起来，就看 runner mission show {mission}")
        return 2
    print("4/4 全员在线：" + "、".join(handles))
    print("在 Runner 里打开新任务，等统筹者向你汇报。")
    return 0


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", line_buffering=True)
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("config")
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    try:
        cfg = load_config(args.config)
        exe = find_runner()
        old, handles = check(exe, cfg)
        if args.check:
            print("核对通过，什么都没改。")
            return 0
        if os.environ.get("RUNNER_MISSION_ID"):
            raise Stop("你在团队的任务里，正式换班会把你自己也停掉，什么都没改。把这条命令交给使用者，请他在自己的终端跑。")
        return shift(exe, cfg, old, handles)
    except KeyboardInterrupt:
        print("\n中途取消了。先看 runner mission list 里旧任务和新任务各是什么状态，再决定重跑还是 runner mission resume 旧任务。", file=sys.stderr)
        return 1
    except Stop as exc:
        print(exc, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
