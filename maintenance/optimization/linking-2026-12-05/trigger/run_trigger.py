"""Trigger test: give a model every skill's name + description and a real request,
then record which SKILL.md files it opens on its own.

The model only gets read-only tools (pi: read/ls/find/grep; agy: plan mode), so
nothing is generated, uploaded or changed. What is measured is the decision to
open a skill, which both sample models make in the first seconds of a run.

    python run_trigger.py run    --arm astra --out <dir> [--only 01,05] [--par 6] [--tag base]
    python run_trigger.py report --arm astra --out <dir> [--tag base]

`--tag` names one round (for example `base`, then `fix1` after descriptions change),
so rounds can be compared.
"""
import argparse, concurrent.futures as cf, json, os, pathlib, re, shutil, subprocess, sys, time

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
CASES = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
HOME = pathlib.Path(os.environ["USERPROFILE"])
PI = HOME / ".pi/agent/bin/pi-launcher.js"
AGY = pathlib.Path(os.environ["LOCALAPPDATA"]) / "agy/bin/agy.exe"
PROXY = "http://127.0.0.1:7897"
SKIP_NAMES = {".credentials.env", "node_modules", "__pycache__", ".git", ".imagecraft", ".gemini-out"}


def skill_dirs():
    out = {}
    for f in sorted(list(REPO.glob("*/SKILL.md")) + list(REPO.glob("plugins/*/skills/*/SKILL.md"))):
        out[f.parent.name] = f.parent
    return out


def copy_skills(dst: pathlib.Path):
    """Copy every skill (text files under 1 MB; never credentials)."""
    if dst.exists():
        shutil.rmtree(dst)
    for name, src in skill_dirs().items():
        for p in src.rglob("*"):
            rel = p.relative_to(src)
            if any(part in SKIP_NAMES or part.startswith(".env") for part in rel.parts):
                continue
            if p.is_file() and p.stat().st_size < 1_000_000:
                t = dst / name / rel
                t.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(p, t)
    return sorted(skill_dirs())


TINY_PDF = (b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
            b"2 0 obj<</Type/Pages/Kids[3 0 R 3 0 R 3 0 R]/Count 3>>endobj\n"
            b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\n"
            b"trailer<</Root 1 0 R>>\n%%EOF\n")
TINY_PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082")
TINY_MP4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + b"\x00" * 2048


def prepare(case, work: pathlib.Path, arm: str, skills_root: pathlib.Path):
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    for name, text in case.get("files", {}).items():
        (work / name).parent.mkdir(parents=True, exist_ok=True)
        (work / name).write_text(text, encoding="utf-8")
    for name in case.get("bin", []):
        (work / name).write_bytes(TINY_PDF if name.endswith(".pdf") else TINY_PNG if name.endswith(".png") else TINY_MP4)
    if arm == "neon":
        shutil.copytree(skills_root, work / ".agents" / "skills")
        subprocess.run(["git", "init", "-q"], cwd=work, check=False)


def run_case(case, arm, root: pathlib.Path, tag: str, names):
    cdir = root / arm / tag / case["id"]
    work, log = cdir / "work", cdir / "log"
    skills_root = root / "skills" / tag
    prepare(case, work, arm, skills_root)
    log.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ)
    for k in ("HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
        env[k] = PROXY
    if arm == "astra":
        cmd = ["node", str(PI), "--print", "--mode", "json", "--session", str(log / "session.jsonl"),
               "--no-context-files", "--no-skills"]
        for n in names:
            cmd += ["--skill", str(skills_root / n)]
        cmd += ["--no-extensions", "--no-mcp", "--no-prompt-templates", "--tools", "read,ls,find,grep",
                "--model", "openai-codex/gpt-6.2-astra", "--thinking", "xhigh", "--", case["ask"]]
    else:
        cmd = [str(AGY), "--model", "gemini-4-neon-high", "--mode", "plan", "--output-format", "stream-json",
               "--print-timeout", "420s", f"-p={case['ask']}"]
    t0 = time.time()
    with open(log / "events.jsonl", "wb") as out, open(log / "stderr.log", "wb") as err:
        try:
            rc = subprocess.run(cmd, cwd=work, env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=err, timeout=600).returncode
        except subprocess.TimeoutExpired:
            rc = "timeout"
    (log / "meta.json").write_text(json.dumps({"rc": rc, "seconds": round(time.time() - t0)}), encoding="utf-8")
    return case["id"], rc, round(time.time() - t0)


SKILL_RE = re.compile(r"skills[\\/]+(?:[A-Za-z0-9_.-]+[\\/]+)?([A-Za-z0-9_-]+)[\\/]+SKILL\.md")


def triggered(log: pathlib.Path, arm: str):
    """Skills whose SKILL.md the model opened, in order; plus tool-call count and clean end."""
    seen, calls, clean = [], 0, False
    f = log / "events.jsonl"
    if not f.exists():
        return seen, calls, clean
    for line in f.open(encoding="utf-8", errors="replace"):
        if arm == "astra":
            if '"tool_execution_start"' in line:
                try:
                    e = json.loads(line)
                except Exception:
                    continue
                calls += 1
                a = e.get("args", {})
                s = str(a.get("path") or a.get("file_path") or a.get("pattern") or "")
                for m in SKILL_RE.finditer(s.replace("\\\\", "\\")):
                    if m.group(1) not in seen:
                        seen.append(m.group(1))
            if '"agent_settled"' in line and '"aborted":false' in line:
                clean = True
        else:
            if '"tool_info"' in line and '"state":"DONE"' in line:
                calls += 1
                flat = line.replace("\\\\", "\\")
                for m in SKILL_RE.finditer(flat):
                    tag = m.group(1)
                    if "work/.agents" not in flat[max(0, m.start() - 16):m.start()].replace("\\", "/"):
                        tag = "global:" + tag
                    if tag not in seen:
                        seen.append(tag)
            if '"status":"SUCCESS"' in line:
                clean = True
    return seen, calls, clean


def report(arm, root: pathlib.Path, tag: str):
    rows, ok = [], 0
    for c in CASES:
        log = root / arm / tag / c["id"] / "log"
        if not (log / "events.jsonl").exists():
            continue
        seen, calls, clean = triggered(log, arm)
        miss = [s for s in c.get("expect", []) if s not in seen]
        if c.get("any") and not any(s in seen for s in c["any"]):
            miss.append("任一:" + "/".join(c["any"]))
        bad = [s for s in c.get("avoid", []) if s in seen]
        want = set(c.get("expect", [])) | set(c.get("any", []))
        extra = [s for s in seen if s not in want and s not in bad]
        verdict = "对" if not miss and not bad else "有出入"
        ok += verdict == "对"
        rows.append((c["id"], verdict, "、".join(seen) or "（无）", "、".join(miss), "、".join(bad), "、".join(extra),
                     "" if clean else "未正常结束"))
    lines = [f"# 触发测试 {arm} / {tag}：{ok}/{len(rows)} 与预期一致", "",
             "| 场景 | 结果 | 打开的技能（按顺序） | 该开没开 | 不该开却开了 | 预期外另开的 | 备注 |", "|---|---|---|---|---|---|---|"]
    lines += ["| " + " | ".join(r) + " |" for r in rows]
    text = "\n".join(lines) + "\n"
    (root / arm / tag / "report.md").write_text(text, encoding="utf-8")
    print(text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["run", "report"])
    ap.add_argument("--arm", required=True, choices=["astra", "neon"])
    ap.add_argument("--out", required=True)
    ap.add_argument("--tag", default="base")
    ap.add_argument("--only", default="")
    ap.add_argument("--par", type=int, default=6)
    a = ap.parse_args()
    root = pathlib.Path(a.out)
    if a.cmd == "run":
        names = copy_skills(root / "skills" / a.tag)
        only = {x.strip() for x in a.only.split(",") if x.strip()}
        cases = [c for c in CASES if not only or c["id"][:2] in only or c["id"] in only]
        with cf.ThreadPoolExecutor(a.par) as ex:
            for cid, rc, sec in ex.map(lambda c: run_case(c, a.arm, root, a.tag, names), cases):
                print(cid, rc, f"{sec}s", flush=True)
    report(a.arm, root, a.tag)


if __name__ == "__main__":
    main()
