"""只读：体检 Runner mission 的忙闲、并行度、僵尸槽位、消息膨胀、异常状态与首轮必读体积，可选数 Claude Code 压缩次数。

用法：
  python -I team_stats.py [<mission id>] [--span 起 止 标签]... [--log 名字=会话记录.jsonl]...
                          [--startup-files 文件1 文件2 ...] [--strict-startup]
                          [--cache 导出.json] [--from-cache 离线事件.json]

--span           本机时间，写成 2026-12-21T17:53；不写就统计整个 mission，并在多窗口时给出分段提示。
--log            Claude Code 的会话记录，用来数上下文压缩次数、程序版本和 token。
--startup-files  核对首轮全口径上下文体积（非任务必读 <= 30 KB，单份活任务 <= 4 KB，总计 <= 35 KB）。可不传 mission 单独运行。
--strict-startup 与 --startup-files 同用：缺文件或任一预算超标时以非零退出码（2）中止，适合换班脚本起飞前门控。
--cache          把导出的事件存到这个文件（放仓库外）。
--from-cache     直接读取先前导出或离线保存的事件 JSON（不连 Runner；若未按时间正序自动重排）。

只调用只读命令 `runner mission feed` / `runner mission show`，不改任何状态。“忙”取自 Runner 的 busy/idle 信号。
"""
import argparse
import collections
import datetime as dt
import json
import os
import shutil
import statistics
import subprocess
import sys

PAGE = 500
LONG_GAP = dt.timedelta(minutes=30)
BASE_STARTUP_LIMIT_BYTES = 30 * 1024
STARTUP_LIMIT_BYTES = 35 * 1024
TASK_LIMIT_BYTES = 4 * 1024
SINGLE_AGENT_WARN_RATIO = 0.65
MIN_ACTIVE_MIN_FOR_WARN = 30.0
ZOMBIE_MIN_MINUTES = 5.0
ZOMBIE_MIN_RATIO = 0.05
MSG_BLOAT_MEDIAN_CHARS = 600
SYSTEM_ACTORS = {"human", "runner", "router", "system", "全体", None, ""}


def find_runner():
    exe = shutil.which("runner")
    if exe:
        return exe
    if os.name == "nt":
        appdata = os.environ.get("APPDATA", "")
        candidate = os.path.join(appdata, "com.wycstudios.runner", "bin", "runner.exe")
        if appdata and os.path.isfile(candidate):
            return candidate
    return None


def run_runner(args):
    exe = find_runner()
    if not exe:
        sys.exit("找不到 runner 命令（请将其加入 PATH 或确认 Runner 已安装）")
    try:
        return subprocess.run([exe] + args, capture_output=True, encoding="utf-8", errors="replace")
    except OSError as exc:
        sys.exit(f"执行 runner 失败：{exc}")


def local_time(stamp):
    if not isinstance(stamp, str) or not stamp.strip():
        raise ValueError("ts 必须是非空字符串")
    base, _, frac = stamp.replace("Z", "").partition(".")
    return dt.datetime.fromisoformat(f"{base}.{(frac[:6] or '0').ljust(6, '0')}+00:00").astimezone()


def export_feed(mission):
    events, since = [], None
    while True:
        cmd = ["mission", "feed", mission, "--all", "--oldest-first", "--limit", str(PAGE), "--json"]
        if since is not None:
            cmd += ["--since", str(since)]
        run = run_runner(cmd)
        if run.returncode:
            sys.exit(f"读取动态失败（返回码 {run.returncode}）：{run.stderr.strip()}")
        page = json.loads(run.stdout)["events"]
        events += page
        if len(page) < PAGE or page[-1]["next_offset"] == since:
            return events
        since = page[-1]["next_offset"]


def fetch_mission_show(mission):
    """只读读取 mission show；已归档或失败时返回 None，不中断统计。"""
    run = run_runner(["mission", "show", mission, "--json"])
    if run.returncode:
        return None
    try:
        return json.loads(run.stdout)
    except ValueError:
        return None


def load_cached_events(path):
    with open(path, encoding="utf-8-sig") as f:
        data = json.load(f)
    if isinstance(data, dict) and isinstance(data.get("events"), list):
        raw = data["events"]
    elif isinstance(data, list):
        raw = data
    else:
        sys.exit(f"离线事件文件格式不支持：{path}")
    events = [r["event"] if isinstance(r, dict) and "event" in r else r for r in raw]
    times = []
    for idx, e in enumerate(events):
        if not isinstance(e, dict) or not isinstance(e.get("ts"), str) or not e["ts"].strip():
            sys.exit(f"离线事件第 {idx + 1} 条缺少有效时间戳字符串 ts：{path}")
        try:
            times.append(local_time(e["ts"]))
        except (ValueError, TypeError) as exc:
            sys.exit(f"离线事件第 {idx + 1} 条时间戳格式无效（{exc}）：{path}")
    if len(times) >= 2 and any(times[i] > times[i + 1] for i in range(len(times) - 1)):
        if all(times[i] >= times[i + 1] for i in range(len(times) - 1)):
            events.reverse()
        else:
            order = sorted(range(len(events)), key=lambda i: (times[i], i))
            events = [events[i] for i in order]
        print("提示：离线事件未按时间正序，已自动按时间重排。")
    return events


def recipients(event):
    to = event.get("to")
    return [to] if isinstance(to, str) else (to or ["全体"])


def is_task_file(path):
    parts = [p.lower() for p in os.path.normpath(path).split(os.sep)]
    return "tasks" in parts


def print_startup_check(paths):
    print("== 首轮全口径上下文体积检查")
    total, base_total, missing, oversized_tasks = 0, 0, [], []
    for path in paths:
        if not os.path.isfile(path):
            missing.append(path)
            print(f"  [缺失] {path}")
            continue
        size = os.path.getsize(path)
        total += size
        tag = ""
        if is_task_file(path):
            if size > TASK_LIMIT_BYTES:
                oversized_tasks.append((path, size))
                tag = f"  【告警：活任务超 {TASK_LIMIT_BYTES // 1024} KB】"
        else:
            base_total += size
        print(f"  {size / 1024:6.2f} KB ({size:6d} B)  {path}{tag}")
    status = "通过"
    warns = []
    if missing:
        warns.append(f"有 {len(missing)} 份文件缺失")
    if base_total > BASE_STARTUP_LIMIT_BYTES:
        warns.append(
            f"非任务必读合计 {base_total / 1024:.1f} KB 超出 {BASE_STARTUP_LIMIT_BYTES // 1024} KB 上限"
        )
    if oversized_tasks:
        warns.append(f"{len(oversized_tasks)} 份活任务文件超出 {TASK_LIMIT_BYTES // 1024} KB 上限")
    if total > STARTUP_LIMIT_BYTES:
        warns.append(f"总计 {total / 1024:.1f} KB 超出 {STARTUP_LIMIT_BYTES // 1024} KB 红线，请覆写精简或归档")
    if warns:
        status = "【告警】" + "；".join(warns)
    print(
        f"  非任务必读：{base_total / 1024:.2f} KB（上限 {BASE_STARTUP_LIMIT_BYTES // 1024} KB）；"
        f"合计：{total / 1024:.2f} KB（{total} B / 上限 {STARTUP_LIMIT_BYTES // 1024} KB）→ {status}"
    )
    return not warns


def busy_intervals(events):
    """返回 {成员: [(起, 止)]}，以及忙着但超过 LONG_GAP 没有状态更新的可疑时段。"""
    busy, started, seen, gaps = collections.defaultdict(list), {}, {}, []
    removed = set()

    def close(who, when, check_gap=True):
        if who in started:
            if check_gap and who in seen and when - seen[who] > LONG_GAP:
                gaps.append((who, seen[who], when))
            busy[who].append((started.pop(who), when))

    for e in events:
        kind, when = e.get("type"), local_time(e["ts"])
        if kind == "mission_stopped":
            for who in list(started):
                close(who, when, check_gap=True)
        elif kind == "role_joined":
            h = (e.get("payload") or {}).get("handle")
            if h not in SYSTEM_ACTORS:
                close(h, seen.get(h, when), check_gap=False)
                removed.discard(h)
        elif kind == "role_removed":
            h = (e.get("payload") or {}).get("handle")
            close(h, when, check_gap=True)
            if h not in SYSTEM_ACTORS:
                removed.add(h)
        if kind != "session_status":
            continue
        who = e.get("from")
        if who in removed:
            continue
        payload = e.get("payload") or {}
        if payload.get("source") == "spawn":
            close(who, seen.get(who, when), check_gap=False)
        if payload.get("state") == "busy":
            if who in started and who in seen and when - seen[who] > LONG_GAP:
                gaps.append((who, seen[who], when))
            seen[who] = when
            started.setdefault(who, when)
        else:
            close(who, when, check_gap=True)
            seen[who] = when
    last_ts = local_time(events[-1]["ts"])
    for who in list(started):
        close(who, last_ts, check_gap=True)
    return busy, gaps


def slot_presence_intervals(events, show_data, first, last):
    """返回 {槽位: [(在岗起, 在岗止)]}，用于按统计窗口精准判定在岗槽位。"""
    presence = collections.defaultdict(list)
    open_since = {}
    ever_managed = set()
    removed = set()

    def ensure_present(who, when, allow_reopen_removed=False):
        if who in SYSTEM_ACTORS or who in open_since:
            return
        if who in removed and not allow_reopen_removed:
            return
        removed.discard(who)
        # 未经历过 role_joined/role_removed 的首次活跃视为初始常驻槽位
        open_since[who] = when if who in ever_managed else first

    for e in events:
        kind, when = e.get("type"), local_time(e["ts"])
        if kind == "role_joined":
            h = (e.get("payload") or {}).get("handle")
            if h not in SYSTEM_ACTORS:
                ever_managed.add(h)
                removed.discard(h)
                open_since.setdefault(h, when)
        elif kind == "role_removed":
            h = (e.get("payload") or {}).get("handle")
            if h not in SYSTEM_ACTORS:
                ever_managed.add(h)
                removed.add(h)
                if h in open_since or not presence[h]:
                    start_t = open_since.pop(h, first)
                    presence[h].append((start_t, when))
        elif kind == "session_status":
            # 卸载后的延迟终止/状态通知不重新打开在岗区间（需新 role_joined 入岗）
            ensure_present(e.get("from"), when, allow_reopen_removed=False)
        elif e.get("kind") == "message":
            ensure_present(e.get("from"), when, allow_reopen_removed=False)

    for who, start_t in open_since.items():
        presence[who].append((start_t, last))

    if show_data:
        for s in show_data.get("sessions") or []:
            h = s.get("handle")
            if h in SYSTEM_ACTORS or presence.get(h):
                continue
            sa = local_time(s["started_at"]) if s.get("started_at") else first
            ea = local_time(s["stopped_at"]) if s.get("stopped_at") else last
            presence[h].append((max(first, min(sa, last)), max(first, min(ea, last))))

    # 兼容仅作消息收件人出现且无任何状态/加减记录的槽位
    for e in events:
        if e.get("kind") == "message":
            for to in recipients(e):
                if to not in SYSTEM_ACTORS and to not in presence and to not in ever_managed:
                    presence[to].append((first, last))
    return dict(presence)


def slots_in_span(presence, busy, start, end):
    active = set()
    for who, intervals in presence.items():
        for a, b in intervals:
            if max(a, start) < min(b, end) or (a == b and start <= a <= end):
                active.add(who)
                break
    for who, intervals in busy.items():
        if any(max(a, start) < min(b, end) for a, b in intervals):
            active.add(who)
    return sorted(active)


def compute_span_stats(busy, presence, start, end):
    per_slot = {}
    points = []
    in_span = slots_in_span(presence, busy, start, end)
    for who in in_span:
        intervals = busy.get(who, [])
        cut = [(max(a, start), min(b, end)) for a, b in intervals if max(a, start) < min(b, end)]
        minutes = sum((b - a).total_seconds() for a, b in cut) / 60
        per_slot[who] = minutes
        points += [p for a, b in cut for p in ((a, 1), (b, -1))]
    active, last, hist = 0, start, collections.Counter()
    for when, step in sorted(points):
        hist[active] += (when - last).total_seconds() / 60
        active, last = active + step, when
    hist[active] += (end - last).total_seconds() / 60
    active_min = sum(v for k, v in hist.items() if k >= 1)
    single_ratio = (hist[1] / active_min) if active_min > 0 else 0.0
    return per_slot, hist, active_min, single_ratio, in_span


def print_span(busy, presence, start, end, label):
    total_min = (end - start).total_seconds() / 60
    per_slot, hist, active_min, single_ratio, in_span = compute_span_stats(busy, presence, start, end)
    print(f"\n== {label}（跨度 {total_min:.0f} 分钟，活跃 {active_min:.0f} 分钟）")
    for who, minutes in sorted(per_slot.items(), key=lambda x: -x[1]):
        ratio = (minutes / active_min * 100) if active_min > 0 else 0.0
        if minutes >= 0.5 or who in in_span:
            print(f"  {who}: 忙 {minutes:.1f} 分钟（占活跃 {ratio:.1f}%）")
    print("  同时在忙的人数 → 分钟:", {k: round(v) for k, v in sorted(hist.items())})
    if active_min > 0:
        warn = ""
        if active_min >= MIN_ACTIVE_MIN_FOR_WARN and single_ratio > SINGLE_AGENT_WARN_RATIO:
            warn = f"  【告警：单人独忙超 {int(SINGLE_AGENT_WARN_RATIO * 100)}%，疑似假并行或单线瓶颈】"
        print(f"  单人独忙占活跃时间：{single_ratio * 100:.1f}%{warn}")
    if active_min >= MIN_ACTIVE_MIN_FOR_WARN:
        zombies = [
            f"{who}({m:.1f}m / {m / active_min * 100:.1f}%)"
            for who, m in sorted(per_slot.items(), key=lambda x: x[1])
            if m < ZOMBIE_MIN_MINUTES or (m / active_min) < ZOMBIE_MIN_RATIO
        ]
        if zombies:
            print("  【提示：低占比/僵尸槽位（<5m 或 <5%）】" + "、".join(zombies))


def print_auto_segments(events, busy, presence, first, last):
    asks = [local_time(e["ts"]) for e in events if e.get("type") == "ask_human"]
    cuts = [t for t in asks if (t - first).total_seconds() >= 600 and (last - t).total_seconds() >= 600]
    if not cuts:
        return
    # 合并间隔小于 20 分钟的密集提问点，避免切得过碎
    merged = []
    for t in cuts:
        if not merged or (t - merged[-1]).total_seconds() >= 1200:
            merged.append(t)
    if len(merged) < 1 or (last - first).total_seconds() < 7200:
        return
    bounds = [first] + merged + [last]
    print("\n== 跨批/多窗口参考分段（未传 --span，按 ask_human 自动切分，可据此传 --span 精查）")
    for idx, (a, b) in enumerate(zip(bounds, bounds[1:]), 1):
        _, _, act, sr, _ = compute_span_stats(busy, presence, a, b)
        print(
            f"  第 {idx} 段：{a:%Y-%m-%dT%H:%M} .. {b:%Y-%m-%dT%H:%M}"
            f"（跨度 {(b - a).total_seconds() / 60:.0f}m，活跃 {act:.0f}m，单人独忙 {sr * 100:.0f}%）"
        )


def print_messages(events):
    messages = [e for e in events if e.get("kind") == "message"]
    print(f"\n== 消息 {len(messages)} 条")
    pairs = collections.defaultdict(list)
    for e in messages:
        text_len = len((e.get("payload") or {}).get("text", ""))
        for to in recipients(e):
            pairs[(e.get("from"), to)].append(text_len)
    for (who, to), sizes in sorted(pairs.items(), key=lambda x: -len(x[1])):
        med = statistics.median(sizes)
        notes = []
        if med > MSG_BLOAT_MEDIAN_CHARS and who not in SYSTEM_ACTORS:
            notes.append(f"【提示：中位超 {MSG_BLOAT_MEDIAN_CHARS} 字，建议写文件+发短摘要】")
        if to == "全体" and who not in SYSTEM_ACTORS and len(sizes) >= 3:
            notes.append("【提示：无 --to 广播会唤醒全部空闲槽位】")
        suffix = (" " + " ".join(notes)) if notes else ""
        print(f"  {who} → {to}: {len(sizes)} 条，字数中位 {med:.0f}，合计 {sum(sizes)}{suffix}")
    signals = collections.Counter(e.get("type") for e in events if e.get("kind") == "signal")
    print(f"  向使用者提问 {signals['ask_human']} 次；加人 {signals['role_joined']} 次；移除 {signals['role_removed']} 次")


def print_show_health(show_data):
    if not show_data:
        return
    sessions = show_data.get("sessions") or []
    pending = show_data.get("pending_asks") or []
    abnormal = [
        f"{s.get('handle')}({s.get('status')})"
        for s in sessions
        if s.get("status") != "running"
    ]
    if not abnormal and not pending:
        return
    print("\n== 当前运行时状态体检（来自 mission show）")
    if abnormal:
        print("  【告警：非 running 槽位】" + "、".join(abnormal))
    if pending:
        print(f"  【提示：悬空待答提问 {len(pending)} 条】（终端直聊不会自动熄灯，可点掉或 runner mission answer 收口）")
        for ask in pending[:5]:
            qid = ask.get("question_id", "?")
            ts = ask.get("ts", "")[:19]
            prompt = (ask.get("prompt") or "").replace("\n", " ")[:60]
            print(f"    - {qid} ({ts}): {prompt}...")


def print_log(name, path):
    compactions, usage, seen, versions = 0, collections.Counter(), set(), {}
    with open(path, encoding="utf-8") as lines:
        for line in lines:
            try:
                o = json.loads(line)
            except ValueError:
                continue
            compactions += o.get("subtype") == "compact_boundary"
            if o.get("version"):
                versions[o["version"]] = 1
            m = o.get("message") or {}
            if o.get("type") == "assistant" and m.get("id") not in seen:
                seen.add(m.get("id"))
                for k, v in (m.get("usage") or {}).items():
                    if isinstance(v, int):
                        usage[k] += v
    warn = "  【提示：压缩 >= 2 次，可考虑单槽刷新】" if compactions >= 2 else ""
    print(
        f"\n== {name}：上下文压缩 {compactions} 次；程序版本 {list(versions)}；"
        f"输出 {usage['output_tokens'] / 1e6:.2f}M，读缓存 {usage['cache_read_input_tokens'] / 1e6:.0f}M{warn}"
    )


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("mission", nargs="?")
    p.add_argument("--span", nargs=3, action="append", default=[], metavar=("起", "止", "标签"))
    p.add_argument("--log", action="append", default=[], metavar="名字=路径")
    p.add_argument("--startup-files", nargs="+", default=[], metavar="路径")
    p.add_argument("--strict-startup", action="store_true")
    p.add_argument("--cache")
    p.add_argument("--from-cache")
    args = p.parse_args()

    if args.strict_startup and not args.startup_files:
        p.error("--strict-startup 必须与 --startup-files 一起使用")
    if not args.mission and not args.from_cache and not args.startup_files and not args.log:
        p.error("请至少提供 mission、--from-cache、--startup-files 或 --log")
    if args.mission and args.from_cache:
        p.error("mission 与 --from-cache 不能同时提供")
    if any("=" not in item for item in args.log):
        p.error("--log 要写成 名字=路径")
    for item in args.log:
        if not os.path.isfile(item.split("=", 1)[1]):
            p.error(f"找不到会话记录：{item}")
    try:
        spans = [
            (dt.datetime.fromisoformat(a).astimezone(), dt.datetime.fromisoformat(b).astimezone(), label)
            for a, b, label in args.span
        ]
    except ValueError:
        p.error("--span 的时间要写成 2026-12-21T17:53")
    if any(a >= b for a, b, _ in spans):
        p.error("--span 的起要早于止")

    if args.startup_files:
        startup_ok = print_startup_check(args.startup_files)
        if args.strict_startup and not startup_ok:
            sys.exit(2)

    if args.mission or args.from_cache:
        show_data = None
        if args.from_cache:
            if not os.path.isfile(args.from_cache):
                p.error(f"找不到离线事件文件：{args.from_cache}")
            events = load_cached_events(args.from_cache)
        else:
            raw = export_feed(args.mission)
            if not raw:
                sys.exit("这个 mission 没有动态")
            if args.cache:
                with open(args.cache, "w", encoding="utf-8") as f:
                    json.dump(raw, f, ensure_ascii=False)
            events = [r["event"] for r in raw]
            show_data = fetch_mission_show(args.mission)
        if not events:
            sys.exit("这个 mission 没有动态")

        first, last = local_time(events[0]["ts"]), local_time(events[-1]["ts"])
        if args.startup_files:
            print()
        print(f"事件 {len(events)}，{first:%m-%d %H:%M} 到 {last:%m-%d %H:%M}")

        busy, gaps = busy_intervals(events)
        presence = slot_presence_intervals(events, show_data, first, last)
        target_spans = spans or [(first, last, "整个 mission")]
        for start, end, label in target_spans:
            print_span(busy, presence, start, end, label)
        if not spans:
            print_auto_segments(events, busy, presence, first, last)
        shown = [(who, a, b) for who, a, b in gaps if any(a < end and b > start for start, end, _ in target_spans)]
        if shown:
            print("\n== 可疑的长忙段（中间超过 30 分钟没有状态更新，可能后台命令没关或卡在长回合）")
            for who, a, b in shown:
                print(f"  {who}: {a:%m-%d %H:%M} 到 {b:%m-%d %H:%M}（{(b - a).total_seconds() / 60:.0f} 分钟）")
        print_messages(events)
        print_show_health(show_data)

    for item in args.log:
        print_log(*item.split("=", 1))


if __name__ == "__main__":
    main()
