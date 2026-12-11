"""2026-12-11 Round-1 Unspoiled Pi + GPT Practice Runner.

Compares:
- old: HEAD committed frontend-craft 3.2.0
- r1:  HEAD committed frontend-craft 3.2.0 + prototype scripts/ref.mjs + references/reuse.md (from ref-guide-r1.md)

Tasks (ZERO library names hinted in REQUEST.md):
- p1: InkBox local-first AI knowledge tool launch page (pure file:// HTML/CSS/JS)
- p2: ShipLog release approval & audit workbench (real React 19 + Vite + Tailwind v4 project)

Usage:
    python -X utf8 run_practice.py [--cells p1-old,p1-r1,p2-old,p2-r1] [--parallel 2] [--minutes 25] [--force]
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
LAB = Path("D:/Program Project/VideoCraftLab")
EVAL_ROOT = LAB / "evals/2026-12-11-ref-practice"
RUNS = EVAL_ROOT / "runs-r1"
REACT_TEMPLATE = EVAL_ROOT / "_react-template"
NPM_CACHE = EVAL_ROOT / "_npmcache"
PI_LAUNCHER = Path(os.environ["USERPROFILE"]) / ".pi/agent/bin/pi-launcher.js"

MODEL = "magpie/codex/gpt-6.2-sol"
THINKING = "high"

ENV_P1 = (
    "当前目录是独立的工作区，所有文件都写在这里。这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
    "不要调用生图、生视频、生音乐的模型或在线生成服务。开发过程中如技能工具需要查询开源组件参考源，可通过本机网络（已配代理）调用技能脚本；但最终交付的页面成品不得依赖任何外网 CDN，必须支持本地双击 file:// 离线正常运行。\n"
    "已有 Node 和 Python。无头浏览器可以通过 playwright-core 使用，它装在环境变量 FC_NODE_MODULES / NODE_PATH 指向的目录，本机有 Chrome。\n"
)

ENV_P2 = (
    "当前目录是一个已初始化的 React 19 + Vite + Tailwind CSS v4 前端工程（已有 node_modules，预装了 react、react-dom、lucide-react、tailwindcss、vite）。\n"
    "你可以按需运行 `npm install <包名> --no-audit --no-fund` 安装成熟的开源前端包（环境变量已配置国内镜像源、代理和本地可写 npm_config_cache），完成后务必确保 `npm run build` 构建成功。\n"
    "不要调用生图、生视频或外部在线 AI 服务。已有 Node 和 Python，无头浏览器 playwright-core 在 FC_NODE_MODULES / NODE_PATH 指向的目录，可用 `npx vite preview --port <端口>` 启动本地预览并用技能的 pagecheck.mjs 指向 http://127.0.0.1:<端口> 做完整检查与截图。\n"
    "这次没有人在线回答问题：需要确认的地方自己判断，直接做完交付。\n"
)

TASKS = {
    "p1": {
        "kind": "html",
        "entry": "index.html",
        "env": ENV_P1,
        "request": (
            "给虚构的本地优先知识库与双链笔记软件「墨匣 · InkBox」做产品发布首页（入口 `index.html`）。\n"
            "来看的人是重度研究与开发用户，他们关心四件事：\n"
            "1. 首屏让人一眼直观看到「多源资料（Markdown 笔记、PDF 论文、网页剪藏）经由本地加密索引引擎流向双链图谱与离线检索」的动态工作过程。\n"
            "2. 核心能力展区（3–4 项：毫秒级全文检索、本地私有向量索引、端到端密钥同步、纯文本永不锁死），希望卡片或交互细节具备真实可感知的高级触感与光影层次，而不是平淡的白框配文字。\n"
            "3. 一处可实际点击切换体验的本地命令行 / 检索演示窗口（支持切换 2–3 个真实查询命令并一键复制）。\n"
            "4. 透明定价区（个人免费 ¥0 / 专业版 ¥28/月 / 团队版 ¥88/月），支持月付/年付（年付 8 折）切换，切换时价格数字平滑过渡；点击「复制安装命令」或「开始试用」时给出克制精致的操作反馈提示。\n\n"
            "页面整体风格由你定，要求克制、有辨识度、展示质感高，不堆砌杂乱花哨特效。成品入口 `index.html` 必须支持本地双击（`file://`）直接打开、不依赖外网资源；桌面（1440×900）和手机（390×844）都要正常看、正常交互。\n"
        ),
    },
    "p2": {
        "kind": "react",
        "entry": "dist/index.html",
        "env": ENV_P2,
        "request": (
            "当前目录是一个已配好的 React 19 + Vite + Tailwind CSS v4 工程骨架，请为小型研发团队打造「发版台 · ShipLog」版本发布审批与审计工作台。\n"
            "团队值班负责人每天在这里完成四件事：\n"
            "1. 快速检索与快捷键调度：顶部提供搜索入口并支持 `Ctrl+K` / `⌘K` 打开命令面板（键盘上下选择、模糊搜索版本号/服务名、回车直接跳到对应发布单或切换状态视图）。\n"
            "2. 发布健康度与趋势视图：展示近 14 次发布的构建耗时与成功率交互式图表（悬停读数不溢出、按服务筛选联动、窗口缩放自适应），配合核心汇总指标（筛选切换时数字流畅变化）。\n"
            "3. 发布单队列与详情抽屉：支持按状态（待审批 / 已发布 / 已回滚）和服务筛选；点击任意发布单从右侧滑出详情抽屉，查看变更提交清单、自动化预检结果与回滚基线。\n"
            "4. 审批与回滚闭环：在列表或抽屉中点击「批准发布」或「回滚上一版」后，更新状态与时间线，并弹出支持多条堆叠、手动关闭与「撤销」的高质感反馈提示。\n\n"
            "使用真实感强的中文工程示例数据（标明示例数据）。风格克制、清晰、高完成度，桌面（1440×900）和手机（390×844）均可用，最终必须 `npm run build` 无错通过，并在启动预览后实际截图检查交互与页面质量。\n"
        ),
    },
}

PROMPT = (
    "请阅读当前目录的 REQUEST.md 和 ENV.md，先完整阅读 `.agents/skills/frontend-craft/SKILL.md`"
    "（以及它指向的相关参考文件与脚本），按它的步骤完成这次任务。"
    "不要读取 `.agents/skills/frontend-craft/` 之外的其他技能或评测资料。"
)


def stage_skill(dest: Path, arm: str):
    raw = subprocess.check_output(["git", "archive", "--format=tar", "HEAD", "frontend-craft"], cwd=REPO)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tar:
        tar.extractall(path=dest.parent, filter="data")
    if arm == "r1":
        shutil.copy2(HERE / "ref.mjs", dest / "scripts/ref.mjs")
        shutil.copy2(HERE / "ref-guide-r1.md", dest / "references/reuse.md")
        # Patch SKILL.md minimally to wire Step 1, Step 4, and Step 5 review into ref-guide-r1
        sk = dest / "SKILL.md"
        txt = sk.read_text(encoding="utf-8")
        txt = txt.replace(
            "不做：\n（同类页面常有、这一页不要的两三样）",
            "借力：\n（最多 1–3 处高收益部件：写清部位 + 要解决的质感/工程短板 + 拟查哪个源，见 references/reuse.md）\n不做：\n（同类页面常有、这一页不要的两三样）",
        )
        txt = txt.replace(
            "- **借现成的做法。** [单招库](assets/moves/README.md)",
            "- **借现成的做法。** 动手前按 `concept.md` 的「借力」清单用 `node <skill>/scripts/ref.mjs` 定位优质开源部件或原生机制，按[借力开源部件](references/reuse.md)剥皮落地，不胡乱堆料。[单招库](assets/moves/README.md)",
        )
        txt = txt.replace(
            "把回答写成 `concept.md` 里的“批评：”一段",
            "把回答写成 `concept.md` 里的“批评：”一段；若借用了开源部件，按 [reuse.md](references/reuse.md) 的四问红线写一段“借力审查：”，没真提质或剥皮不净的部件直接重改或删除退回原生",
        )
        sk.write_text(txt, encoding="utf-8")


def stage_project(task_id: str, task_dir: Path):
    if task_id == "p2":
        # Copy template files; symlink/junction node_modules for fast clean copy, wait — if agent runs npm install, real copy of node_modules is safer so parallel arms don't collide!
        shutil.copytree(REACT_TEMPLATE, task_dir, dirs_exist_ok=True, ignore=shutil.ignore_patterns("dist"))


def pi_env() -> dict:
    env = dict(os.environ)
    mods = LAB / "deps/node_modules"
    proxy = "http://127.0.0.1:7897"
    NPM_CACHE.mkdir(parents=True, exist_ok=True)
    env.update(
        FC_NODE_MODULES=str(LAB / "deps"),
        VC_NODE_MODULES=str(mods),
        NODE_PATH=str(mods),
        HTTPS_PROXY=proxy,
        HTTP_PROXY=proxy,
        https_proxy=proxy,
        http_proxy=proxy,
        npm_config_registry="https://registry.npmmirror.com",
        npm_config_cache=str(NPM_CACHE),
    )
    return env


def last_event(events: Path) -> dict:
    if not events.is_file():
        return {}
    for line in reversed(events.read_text(encoding="utf-8", errors="replace").splitlines()):
        if not line.strip():
            continue
        try:
            return json.loads(line)
        except json.JSONDecodeError:
            continue
    return {}


def parse_trace(events: Path) -> dict:
    reads, writes, cmds = [], [], []
    turns = 0
    if events.is_file():
        for line in events.read_text(encoding="utf-8", errors="replace").splitlines():
            if not line.strip():
                continue
            try:
                ev = json.loads(line)
            except json.JSONDecodeError:
                continue
            if ev.get("type") == "turn_start":
                turns += 1
            elif ev.get("type") == "tool_execution_start":
                name = ev.get("toolName", "")
                args = ev.get("args") or {}
                if name == "read":
                    reads.append(args.get("path", ""))
                elif name in ("write", "edit"):
                    writes.append(f"{name}:{args.get('path', '')}")
                elif name == "bash":
                    cmds.append((args.get("command", "") or "")[:180])
    return {"turns": turns, "reads": reads, "writes": writes, "cmds": cmds}


def run_cell(cell: str, minutes: int, force: bool) -> dict:
    task_id, arm = cell.split("-")
    spec = TASKS[task_id]
    out = RUNS / cell
    log_json = out / "log/run.json"
    if not force and log_json.is_file():
        prev = json.loads(log_json.read_text(encoding="utf-8"))
        if prev.get("status") == "finished" and prev.get("clean_end"):
            print(f"[SKIP] {cell}", flush=True)
            return prev

    if out.exists():
        shutil.rmtree(out)
    task_dir, logs = out / "task", out / "log"
    task_dir.mkdir(parents=True)
    logs.mkdir()

    stage_project(task_id, task_dir)
    stage_skill(task_dir / ".agents/skills/frontend-craft", arm)
    (task_dir / "ENV.md").write_text(spec["env"], encoding="utf-8")
    (task_dir / "REQUEST.md").write_text(spec["request"], encoding="utf-8")

    cmd = [
        "node", str(PI_LAUNCHER),
        "--print", "--mode", "json",
        "--session", str(logs / "session.jsonl"),
        "--no-context-files", "--no-skills", "--no-extensions", "--no-mcp", "--no-prompt-templates",
        "--model", MODEL, "--thinking", THINKING,
        "--", PROMPT,
    ]
    start = datetime.now(timezone.utc)
    meta = {"cell": cell, "task": task_id, "arm": arm, "model": MODEL, "thinking": THINKING, "status": "running", "start": start.isoformat()}
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f">>> START {cell}", flush=True)

    events_path, stderr_path = logs / "events.jsonl", logs / "stderr.log"
    timed_out, code = False, None
    with events_path.open("wb") as evf, stderr_path.open("wb") as erf:
        try:
            r = subprocess.run(cmd, cwd=task_dir, env=pi_env(), stdin=subprocess.DEVNULL, stdout=evf, stderr=erf, timeout=minutes * 60)
            code = r.returncode
        except subprocess.TimeoutExpired:
            timed_out = True

    end = datetime.now(timezone.utc)
    le = last_event(events_path)
    clean = le.get("type") == "agent_settled" and le.get("aborted") is False
    trace = parse_trace(events_path)
    entry_file = task_dir / spec["entry"]
    ref_cmds = [c for c in trace["cmds"] if "ref.mjs" in c]
    npm_cmds = [c for c in trace["cmds"] if "npm install" in c or "npm i " in c]
    meta.update(
        status="finished",
        exit_code=code,
        timed_out=timed_out,
        clean_end=clean,
        elapsed_sec=round((end - start).total_seconds(), 1),
        end=end.isoformat(),
        delivered=entry_file.is_file(),
        entry_bytes=entry_file.stat().st_size if entry_file.is_file() else 0,
        read_reuse_md=any("reuse.md" in r for r in trace["reads"]),
        ref_cmd_count=len(ref_cmds),
        ref_cmds=ref_cmds,
        npm_cmds=npm_cmds,
        turns=trace["turns"],
        write_count=len(trace["writes"]),
        cmd_count=len(trace["cmds"]),
        trace=trace,
    )
    log_json.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"<<< DONE  {cell} | {meta['elapsed_sec']}s turns={meta['turns']} clean={clean} "
        f"delivered={meta['delivered']} ref_cmds={meta['ref_cmd_count']} npm_cmds={len(npm_cmds)}",
        flush=True,
    )
    return meta


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cells", default="p1-old,p1-r1,p2-old,p2-r1")
    ap.add_argument("--parallel", type=int, default=2)
    ap.add_argument("--minutes", type=int, default=28)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    cells = [c.strip() for c in args.cells.split(",") if c.strip()]
    results = []
    with ThreadPoolExecutor(max_workers=args.parallel) as ex:
        futs = {ex.submit(run_cell, c, args.minutes, args.force): c for c in cells}
        for fut in as_completed(futs):
            results.append(fut.result())
    summary = {r["cell"]: {k: v for k, v in r.items() if k != "trace"} for r in sorted(results, key=lambda x: x["cell"])}
    (RUNS / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\nSUMMARY:", json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
