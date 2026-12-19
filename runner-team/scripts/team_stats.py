"""只读：统计一个 Runner mission 的忙闲、并行度、消息量，可选统计 Claude Code 会话的压缩次数。

用法：
  python -I team_stats.py <mission id> [--span 起 止 标签]... [--log 名字=会话记录.jsonl]... [--cache 事件.json]

--span  本机时间，写成 2026-12-19T11:07；不写就统计整个 mission。
--log   Claude Code 的会话记录，用来数上下文压缩次数、程序版本和 token。
--cache 把导出的事件存到这个文件（放仓库外）。
只调用 `runner mission feed`，不改任何东西。“忙”取自 Runner 的 busy/idle 信号，含等命令跑完的时间。
"""
import argparse
import collections
import datetime as dt
import json
import os
import statistics
import subprocess
import sys

PAGE = 500
LONG_GAP = dt.timedelta(minutes=30)


def local_time(stamp):
    base, _, frac = stamp.replace("Z", "").partition(".")
    return dt.datetime.fromisoformat(f"{base}.{(frac[:6] or '0').ljust(6, '0')}+00:00").astimezone()


def export(mission):
    events, since = [], None
    while True:
        cmd = ["runner", "mission", "feed", mission, "--all", "--oldest-first", "--limit", str(PAGE), "--json"]
        if since is not None:
            cmd += ["--since", str(since)]
        try:
            run = subprocess.run(cmd, capture_output=True, encoding="utf-8")
        except FileNotFoundError:
            sys.exit("找不到 runner 命令")
        if run.returncode:
            sys.exit(f"读取动态失败（返回码 {run.returncode}）：{run.stderr.strip()}")
        page = json.loads(run.stdout)["events"]
        events += page
        if len(page) < PAGE or page[-1]["next_offset"] == since:
            return events
        since = page[-1]["next_offset"]


def recipients(event):
    to = event.get("to")
    return [to] if isinstance(to, str) else (to or ["全体"])


def busy_intervals(events):
    """返回 {成员: [(起, 止)]}，以及忙着但超过 LONG_GAP 没有状态更新的可疑时段。"""
    busy, started, seen, gaps = collections.defaultdict(list), {}, {}, []

    def close(who, when):
        if who in started:
            busy[who].append((started.pop(who), when))

    for e in events:
        kind, when = e.get("type"), local_time(e["ts"])
        if kind == "mission_stopped":
            for who in list(started):
                close(who, when)
        elif kind == "role_removed":
            close(e["payload"].get("handle"), when)
        if kind != "session_status":
            continue
        who = e["from"]
        if e["payload"].get("source") == "spawn":  # 重新拉起：上一段只算到最后一次状态更新
            close(who, seen.get(who, when))
        if who in started and when - seen[who] > LONG_GAP:
            gaps.append((who, seen[who], when))
        seen[who] = when
        if e["payload"].get("state") == "busy":
            started.setdefault(who, when)
        else:
            close(who, when)
    for who, when in started.items():
        busy[who].append((when, local_time(events[-1]["ts"])))
    return busy, gaps


def print_span(busy, start, end, label):
    print(f"\n== {label}（{(end - start).total_seconds() / 60:.0f} 分钟）")
    points = []
    for who, intervals in busy.items():
        cut = [(max(a, start), min(b, end)) for a, b in intervals if max(a, start) < min(b, end)]
        minutes = sum((b - a).total_seconds() for a, b in cut) / 60
        if minutes >= 1:
            print(f"  {who}: 忙 {minutes:.0f} 分钟")
        points += [p for a, b in cut for p in ((a, 1), (b, -1))]
    active, last, hist = 0, start, collections.Counter()
    for when, step in sorted(points):
        hist[active] += (when - last).total_seconds() / 60
        active, last = active + step, when
    hist[active] += (end - last).total_seconds() / 60
    print("  同时在忙的人数 → 分钟:", {k: round(v) for k, v in sorted(hist.items())})


def print_messages(events):
    messages = [e for e in events if e["kind"] == "message"]
    print(f"\n== 消息 {len(messages)} 条")
    pairs = collections.defaultdict(list)
    for e in messages:
        for to in recipients(e):
            pairs[(e["from"], to)].append(len(e["payload"].get("text", "")))
    for (who, to), sizes in sorted(pairs.items(), key=lambda x: -len(x[1])):
        print(f"  {who} → {to}: {len(sizes)} 条，字数中位 {statistics.median(sizes):.0f}，合计 {sum(sizes)}")
    signals = collections.Counter(e.get("type") for e in events if e["kind"] == "signal")
    print(f"  向使用者提问 {signals['ask_human']} 次；加人 {signals['role_joined']} 次；移除 {signals['role_removed']} 次")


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
    print(f"\n== {name}：上下文压缩 {compactions} 次；程序版本 {list(versions)}；"
          f"输出 {usage['output_tokens'] / 1e6:.2f}M，读缓存 {usage['cache_read_input_tokens'] / 1e6:.0f}M")


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("mission")
    p.add_argument("--span", nargs=3, action="append", default=[], metavar=("起", "止", "标签"))
    p.add_argument("--log", action="append", default=[], metavar="名字=路径")
    p.add_argument("--cache")
    args = p.parse_args()
    if any("=" not in item for item in args.log):
        p.error("--log 要写成 名字=路径")
    for item in args.log:
        if not os.path.isfile(item.split("=", 1)[1]):
            p.error(f"找不到会话记录：{item}")
    try:
        spans = [(dt.datetime.fromisoformat(a).astimezone(), dt.datetime.fromisoformat(b).astimezone(), label)
                 for a, b, label in args.span]
    except ValueError:
        p.error("--span 的时间要写成 2026-12-19T11:07")
    if any(a >= b for a, b, _ in spans):
        p.error("--span 的起要早于止")

    raw = export(args.mission)
    if not raw:
        sys.exit("这个 mission 没有动态")
    if args.cache:
        with open(args.cache, "w", encoding="utf-8") as f:
            json.dump(raw, f, ensure_ascii=False)
    events = [r["event"] for r in raw]
    first, last = local_time(events[0]["ts"]), local_time(events[-1]["ts"])
    print(f"事件 {len(events)}，{first:%m-%d %H:%M} 到 {last:%m-%d %H:%M}")

    busy, gaps = busy_intervals(events)
    spans = spans or [(first, last, "整个 mission")]
    for start, end, label in spans:
        print_span(busy, start, end, label)
    shown = [(who, a, b) for who, a, b in gaps if any(a < end and b > start for start, end, _ in spans)]
    if shown:
        print("\n== 可疑的长忙段（中间超过 30 分钟没有状态更新，可能只是后台命令没关，或者在跑很久的活）")
        for who, a, b in shown:
            print(f"  {who}: {a:%m-%d %H:%M} 到 {b:%m-%d %H:%M}（{(b - a).total_seconds() / 60:.0f} 分钟）")
    print_messages(events)
    for item in args.log:
        print_log(*item.split("=", 1))


if __name__ == "__main__":
    main()
