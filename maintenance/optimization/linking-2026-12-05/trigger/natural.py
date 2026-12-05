"""One full, natural project run: a request that names no skill, every skill of this
repo installed, full tools. Shows what read-only trigger runs cannot: which skills are
opened mid-project and at the end.

    python natural.py <out dir> [--minutes 150]
"""
import os, pathlib, shutil, subprocess, sys
from datetime import datetime, timezone

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
sys.path.insert(0, str(REPO / "maintenance/video-craft/evals/stage6-wild"))
import run_stage6 as s  # noqa: E402  pi_env, kill_leftovers

REQUEST = """# 委托

我们实验室的开源图像标注工具「Tessera」要正式发布 1.0 了，需要两样东西：

1. 一个介绍网站，三页：首页、功能介绍、文档入口。来的人主要是做视觉方向的研究生和小团队的工程师，想知道它和现有的标注工具比好在哪、怎么装、怎么开始标第一批数据。
2. 一段约 30 秒的介绍视频，放在首页顶部自动播放（静音也要看得懂），同时带一条有配乐和音效的版本供发到视频平台。

可以用的事实：Tessera 是本地运行的桌面工具，支持矩形框、多边形、关键点三种标注；带一个“预标注”功能，先用模型标一遍，人只改错的；多人协作靠把标注存成纯文本、用 git 合并；导出 COCO 和 YOLO 两种格式；开源，MIT 许可。其余具体内容（界面长什么样、数字、口吻）由你补全，界面和图形用代码画，不用真实截图。

交付：网站入口是当前目录的 `index.html`，桌面和手机宽度都能正常看；视频是 `output/intro.mp4`（横屏 1920×1080），首页里嵌的就是它；工程文件留在当前目录，方便以后接着改。最后在回复里说明你实际检查过什么。
"""

ENV = """# 环境说明

- 当前目录是独立的工作区，也已经是一个 git 仓库；所有文件都写在这里，不要改动目录之外的任何东西。
- 这次没有人在线回答问题：需要确认的地方自己判断并记下来，直接做完交付。
- 不要调用生图、生视频、生音乐、语音合成的在线模型或服务（包括自带的生图工具）；图形、动画和声音都用代码或本机工具完成。不依赖外网资源。
- 已有 Node、Python、FFmpeg 和 FFprobe。无头浏览器可以通过 playwright-core 使用，它装在环境变量 `VC_NODE_MODULES` 指向的目录（`NODE_PATH` 也已指好，`FC_NODE_MODULES` 指向它的上一级），本机有 Chrome。不要安装新的全局软件包。
- 命令行里的 python 已装 NumPy、SciPy、Pillow、librosa。显卡是 RTX 4060 Laptop 8 GB。
- 你看不到浏览器窗口，也看不到、听不到视频；检查页面和画面时可以截图或抽帧，再用读文件工具查看。
"""


def copy_skills(dest: pathlib.Path):
    names = []
    for f in sorted(list(REPO.glob("*/SKILL.md")) + list(REPO.glob("plugins/*/skills/*/SKILL.md"))):
        rel_dir = f.parent.relative_to(REPO).as_posix()
        out = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "-z", rel_dir], cwd=REPO)
        for rel in [p for p in out.decode("utf-8").split("\0") if p]:
            src = REPO / rel
            if src.is_file():
                dst = dest / f.parent.name / pathlib.Path(rel).relative_to(rel_dir)
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dst)
        names.append(f.parent.name)
    assert not list(dest.rglob(".credentials.env")) and not list(dest.rglob(".env")), "credential file copied"
    return names


def main():
    out = pathlib.Path(sys.argv[1])
    minutes = int(sys.argv[sys.argv.index("--minutes") + 1]) if "--minutes" in sys.argv else 150
    task, log = out / "task", out / "log"
    if task.exists():
        raise SystemExit(f"{task} exists")
    task.mkdir(parents=True); log.mkdir(parents=True)
    names = copy_skills(task / ".agents/skills")
    (task / "REQUEST.md").write_text(REQUEST, encoding="utf-8")
    (task / "ENV.md").write_text(ENV, encoding="utf-8")
    subprocess.run(["git", "init", "-q"], cwd=task, check=True)
    env = s.pi_env(); env["FC_NODE_MODULES"] = str(s.LAB / "deps")
    cmd = ["node", str(s.PI_LAUNCHER), "--print", "--mode", "json", "--session", str(log / "session.jsonl"),
           "--no-context-files", "--no-skills"]
    for n in names:
        cmd += ["--skill", str(task / ".agents/skills" / n)]
    cmd += ["--no-extensions", "--no-mcp", "--no-prompt-templates", "--model", "openai-codex/gpt-6.2-astra",
            "--thinking", "xhigh", "--", "请阅读当前目录的 REQUEST.md 和 ENV.md，完成这次委托。"]
    stamp = lambda: datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (log / "start.txt").write_text(stamp(), encoding="utf-8")
    with open(log / "events.jsonl", "wb") as ev, open(log / "stderr.log", "wb") as er:
        try:
            rc = subprocess.run(cmd, cwd=task, env=env, stdin=subprocess.DEVNULL, stdout=ev, stderr=er, timeout=minutes * 60).returncode
        except subprocess.TimeoutExpired:
            rc = "timeout"
    (log / "end.txt").write_text(f"{stamp()} rc={rc}", encoding="utf-8")
    print("killed leftovers:", s.kill_leftovers(out))


if __name__ == "__main__":
    main()
