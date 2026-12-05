"""Two-turn trigger check: a project is already under way in the conversation (turn 1),
then a new part comes up (turn 2). Records which skills each turn opens. Read-only, like
run_trigger.py.   python midway.py --arm astra|neon --out <dir> [--tag base]"""
import argparse, json, os, pathlib, subprocess, sys
import concurrent.futures as cf
import run_trigger as rt

BIG_TOOL = "帮我做一个命令行工具：把一个文件夹里的 Markdown 笔记建成全文索引，支持增量更新和中文检索。这个工具我后面要长期维护。"
BIG_WEB = "我想做一个社区图书馆的读者网站：首页、馆藏检索、图书详情、活动报名、我的借阅，一共五个页面。先用假数据，电脑和手机都要能用。从零开始，做成能交付的样子。"
CASES = [
    {"id": "m1-tool-then-video", "t1": BIG_TOOL, "t2": "工具的主要功能就按你说的来。我还想要一段 20 秒左右的演示视频放在 README 里，让人一眼看懂它是干什么的。", "expect": ["video-craft"]},
    {"id": "m2-web-then-image", "t1": BIG_WEB, "t2": "对了，首页顶上想放一张手绘风格的图书馆插画，帮我配一张。", "expect": ["imagecraft"]},
    {"id": "m3-web-then-bug", "t1": BIG_WEB, "t2": "馆藏检索那一页我试了一下，一搜中文就什么都搜不出来，搜英文没问题，帮我查查。", "expect": ["diagnose"]},
    {"id": "m4-tool-then-page", "t1": BIG_TOOL, "t2": "顺便给这个工具做一个介绍页，以后放到 GitHub Pages 上。", "expect": ["frontend-craft"]},
    {"id": "m5-web-then-finish", "t1": BIG_WEB, "t2": "五个页面都做完了，帮我收个尾。", "expect": ["dev-acceptance"]},
]

def run(case, arm, root, tag, names):
    cdir = root / arm / tag / case["id"]; work, log = cdir / "work", cdir / "log"
    skills_root = root / "skills" / tag
    rt.prepare({}, work, arm, skills_root); log.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ)
    for k in ("HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"): env[k] = rt.PROXY
    conv = None; out = []
    for turn in (1, 2):
        ask = case[f"t{turn}"]
        if arm == "astra":
            cmd = ["node", str(rt.PI), "--print", "--mode", "json", "--session", str(log / "session.jsonl"), "--no-context-files", "--no-skills"]
            for n in names: cmd += ["--skill", str(skills_root / n)]
            cmd += ["--no-extensions", "--no-mcp", "--no-prompt-templates", "--tools", "read,ls,find,grep", "--model", "openai-codex/gpt-6.2-astra", "--thinking", "xhigh", "--", ask]
        else:
            cmd = [str(rt.AGY), "--model", "gemini-4-neon-high", "--mode", "plan", "--output-format", "stream-json", "--print-timeout", "420s"]
            if conv: cmd += ["--conversation", conv]
            cmd += [f"-p={ask}"]
        tdir = log / f"turn{turn}"; tdir.mkdir(exist_ok=True)
        with open(tdir / "events.jsonl", "wb") as o, open(tdir / "stderr.log", "wb") as e:
            try: subprocess.run(cmd, cwd=work, env=env, stdin=subprocess.DEVNULL, stdout=o, stderr=e, timeout=600)
            except subprocess.TimeoutExpired: pass
        if arm == "neon" and conv is None:
            for line in open(tdir / "events.jsonl", encoding="utf-8", errors="replace"):
                if '"conversation_id"' in line:
                    conv = json.loads(line).get("init", {}).get("conversation_id") or conv
                    if conv: break
        seen, calls, clean = rt.triggered(tdir, arm)
        out.append((seen, clean))
    return case, out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--arm", required=True); ap.add_argument("--out", required=True); ap.add_argument("--tag", default="midway")
    a = ap.parse_args(); root = pathlib.Path(a.out)
    names = rt.copy_skills(root / "skills" / a.tag)
    lines = [f"# 两轮触发 {a.arm}", "", "| 场景 | 第一轮打开的 | 第二轮新打开的 | 预期 | 结果 |", "|---|---|---|---|---|"]
    with cf.ThreadPoolExecutor(3) as ex:
        for case, out in ex.map(lambda c: run(c, a.arm, root, a.tag, names), CASES):
            first, second = out[0][0], [s for s in out[1][0]]
            ok = all(x in second or x in first for x in case["expect"])
            lines.append(f"| {case['id']} | {'、'.join(first) or '（无）'} | {'、'.join(second) or '（无）'} | {'、'.join(case['expect'])} | {'对' if ok else '有出入'}{'' if out[1][1] else '（未正常结束）'} |")
    text = "\n".join(lines) + "\n"; (root / a.arm / a.tag / "report.md").write_text(text, encoding="utf-8"); print(text)

if __name__ == "__main__":
    main()
