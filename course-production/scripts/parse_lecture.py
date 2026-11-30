"""讲稿 Markdown 转为口播段、点击与批注清单。"""
import argparse
import json
import re
import sys
from pathlib import Path
from speak import speakify, leftovers, risky

MAX_CHUNK = 150          # 单次合成的最大字数，超过按句号切开
PEN = {"划": "underline", "圈": "circle", "框": "box", "波浪线": "wavy", "箭头": "arrow",
       "看": "look"}   # 【看：原文】只滚镜头不落笔（试卷版：讲到下面的图、表时把它滚进画面）
ROW = {"勾": "tick", "叉": "cross", "高亮": "highlight"}
TAG = re.compile(r"【([^】]*)】")

def unspoken_marks(p):
    """【划：X】【箭头：X】里的字只用来定位笔迹、不会读出来。
    若前后口播没说到 X 的大半内容（常见于“看这句：【划：X】为什么呢”），返回这些 X。"""
    plain, spans = "", []
    pos = 0
    for tm in TAG.finditer(p):
        plain += p[pos:tm.start()]; pos = tm.end()
        k, _, v = tm.group(1).partition("：")
        if k in ("划", "箭头") and v:
            # 只查“句子在等它”的位置：前面是冒号，或后面紧跟标点
            if re.search(r"[：:]\s*$", plain) or re.match(r"\s*[。，；、？]", p[tm.end():]):
                spans.append((len(plain), v))
    plain += p[pos:]
    toks = lambda s: re.findall(r"[A-Za-z_]\w*|\d+|[一-鿿]", s)
    out = []
    for at, v in spans:
        want = toks(re.sub(r"\s(?:->|→)\s", " ", v))
        if len(want) < 3:
            continue
        win = plain[max(0, at - 120): at + 90]
        ctx = set(toks(speakify(win)) + toks(win))
        if sum(t in ctx for t in want) / len(want) < 0.5:
            out.append(v)
    return out

def parse(md_path):
    md = Path(md_path).read_text(encoding="utf-8-sig")
    md = re.split(r"(?m)^## 附录", md, maxsplit=1)[0]
    pages = re.split(r"(?m)(?=^## P\d+\b)", md)[1:]
    slides, warns = [], []
    for pg in pages:
        head, _, body = pg.partition("\n")
        m = re.match(r"## P(\d+)\s*(.*)", head)
        no, title = int(m.group(1)), m.group(2)
        mins = re.search(r"约\s*([\d.]+)\s*分钟", title)
        sl = {"slide": no, "title": re.sub(r"（[^）]*）", "", title).strip(),
              "minutes": float(mins.group(1)) if mins else None, "spoken": "不口播" not in title, "steps": []}
        nclick = re.search(r"【PPT动画·(\d+)击】", body)
        sl["clicks"] = int(nclick.group(1)) if nclick else 0
        slides.append(sl)
        if not sl["spoken"]:
            continue
        lines = [l for l in body.split("\n") if not l.lstrip().startswith(">")
                 and not re.fullmatch(r"\s*(-{3,}|\*{3,}|_{3,})\s*", l)]     # Markdown 分隔线不是口播
        paras = [p.strip() for p in re.split(r"\n\s*\n", "\n".join(lines)) if p.strip()]
        cur = {"text": "", "click": False, "ann": [], "src": ""}

        def close(kind):
            nonlocal cur
            if cur["text"].strip():
                cur["text"] = cur["text"].strip()
                cur["end"] = kind
                sl["steps"].append(cur)
            elif cur["ann"] or cur["click"]:   # 没有口播的点击或笔迹：并入下一句
                carry = cur
                cur = {"text": "", "click": carry["click"], "ann": carry["ann"], "src": ""}
                return
            cur = {"text": "", "click": False, "ann": [], "src": ""}

        last_action = None
        for paragraph_number, p in enumerate(paras, start=1):
            aside = "【题外话】" in p           # 整段题外话：合成时语气放松
            n_before = len(sl["steps"])
            for v in unspoken_marks(p):
                warns.append(f"P{no} 笔迹原文不会读出来，口播前后也没说到，听起来会缺句子：【{v[:30]}】")
            pos = 0
            for tm in TAG.finditer(p):
                piece = p[pos:tm.start()]; pos = tm.end()
                if piece.strip():
                    cur["text"] += speakify(piece); cur["src"] += piece
                tag = tm.group(1)
                if tag.startswith("PPT动画") or tag == "题外话":
                    continue
                if tag == "点击":
                    close("click")
                    cur["click"] = True
                    last_action = paragraph_number, tm.group(0)
                elif tag.startswith("停顿"):
                    sec = re.search(r"([\d.]+)\s*秒", tag)
                    sec = float(sec.group(1)) if sec else 2.0
                    if cur["text"].strip():
                        cur["pause"] = sec
                        close("pause")
                    elif sl["steps"]:              # 单独成段的停顿：算在上一段末尾
                        sl["steps"][-1]["pause"] = sec; sl["steps"][-1]["end"] = "pause"
                elif "：" in tag:
                    k, v = tag.split("：", 1)
                    at = len(cur["text"])
                    if k == "箭头" and re.search(r"\s(?:->|→)\s", v):   # 双目标“A -> B”（两边带空格；rear->next 不拆）
                        a_, b_ = [x.strip() for x in re.split(r"\s(?:->|→)\s", v, 1)]
                        cur["ann"].append({"type": "arrow2", "find": a_, "find2": b_, "at_char": at})
                    elif k in PEN:
                        cur["ann"].append({"type": PEN[k], "find": v, "at_char": at})
                    elif k == "写":
                        cur["ann"].append({"type": "write", "text": v, "at_char": at})
                    elif k in ROW:
                        rm = re.fullmatch(r"(?:表(\d+))?第(\d+)行", v)
                        if not rm or int(rm.group(1) or 1) < 1 or int(rm.group(2)) < 1:
                            warns.append(f"P{no} 无法解析行号：【{tag}】"); continue
                        cur["ann"].append({"type": ROW[k], "table_no": int(rm.group(1) or 1), "row": int(rm.group(2)), "at_char": at})
                    elif k in ("不口播", "待主讲确认", "板书"):
                        continue
                    else:
                        warns.append(f"P{no} 未知标记【{tag}】，已忽略")
                        continue
                    last_action = paragraph_number, tm.group(0)
                else:
                    warns.append(f"P{no} 未知标记【{tag}】，已忽略")
            rest = p[pos:]
            if rest.strip():
                cur["text"] += speakify(rest); cur["src"] += rest
            close("para")
            if aside:
                for st in sl["steps"][n_before:]: st["aside"] = True
        close("para")
        if cur["ann"] or cur["click"]:
            paragraph_number, marker = last_action
            warns.append(f"P{no} 第{paragraph_number}段的 {marker} 在本节末尾没有对应口播。"
                         "请把动作移到对应口播句内，或在同一节的动作后写出要讲的一句。")
        # 长段按句切开，自纠破折号处切开
        out = []
        for st in sl["steps"]:
            for piece in split_dash(st):
                out.extend(split_long(piece))
        sl["steps"] = out
        n = sum(1 for st in sl["steps"] if st["click"])
        if n != sl["clicks"]:
            warns.append(f"P{no} 【点击】{n} 次，但标注 PPT 动画 {sl['clicks']} 击")
        for st in sl["steps"]:
            lo = leftovers(st["text"])
            if lo:
                warns.append(f"P{no} 可能读错的符号 {''.join(lo)}：{st['text'][:40]}")
            for r in risky(st.get("src", "")):
                warns.append(f"P{no} {r}")
    return slides, warns

def split_dash(st):
    t = st["text"]; i = t.find("——")
    if i < 8:
        return [st]
    a = {"text": t[:i].rstrip("，, "), "click": st["click"], "ann": [], "src": st["src"], "end": "dash"}
    b = {"text": t[i + 2:].lstrip("，, "), "click": False, "ann": [], "src": "", "end": st.get("end", "para")}
    if st.get("aside"): a["aside"] = b["aside"] = True
    if "pause" in st: b["pause"] = st["pause"]
    for an in st["ann"]:
        if an["at_char"] <= i: a["ann"].append(an)
        else: b["ann"].append(dict(an, at_char=max(0, an["at_char"] - i - 2)))
    return [a] + split_dash(b)

def split_long(st):
    t = st["text"]
    if len(t) <= MAX_CHUNK:
        return [st]
    cuts, start = [], 0
    for m in re.finditer(r"[。！？]", t):
        if m.end() - start >= MAX_CHUNK * 0.45:
            cuts.append(m.end()); start = m.end()
    if not cuts or cuts[-1] != len(t):
        if cuts and len(t) - cuts[-1] < 25: cuts[-1] = len(t)
        else: cuts.append(len(t))
    pieces, a = [], 0
    for i, b in enumerate(cuts):
        piece = {"text": t[a:b].strip(), "click": st["click"] and i == 0, "ann": [], "src": st["src"] if i == 0 else "",
                 "end": "sent" if i < len(cuts) - 1 else st.get("end", "para")}
        if st.get("aside"): piece["aside"] = True
        if i == len(cuts) - 1 and "pause" in st: piece["pause"] = st["pause"]
        for an in st["ann"]:
            if a <= an["at_char"] < b or (i == len(cuts) - 1 and an["at_char"] >= b):
                piece["ann"].append(dict(an, at_char=an["at_char"] - a))
        pieces.append(piece); a = b
    return pieces


def main(argv=None):
    parser = argparse.ArgumentParser(description="检查讲稿并生成口播与批注清单")
    parser.add_argument("manuscript", type=Path, help="UTF-8 Markdown 讲稿")
    parser.add_argument("work", type=Path, help="新的或空的工作目录")
    parser.add_argument("--video-cues", action="store_true",
                        help="同时生成 video-craft 配音工具读取的 cues.json")
    args = parser.parse_args(argv)

    try:
        if args.work.exists() and (not args.work.is_dir() or any(args.work.iterdir())):
            raise ValueError("工作目录应为新建或空目录")
        slides, warnings = parse(args.manuscript)
        if not slides or [slide["slide"] for slide in slides] != list(range(1, len(slides) + 1)):
            raise ValueError("讲稿须有从 P1 开始的连续节号")
        if warnings:
            for warning in warnings:
                print("警告:", warning, file=sys.stderr)
            return 1

        if args.video_cues:
            cues = {
                f"s{slide['slide']}_{index:02d}": step["text"]
                for slide in slides if slide["spoken"]
                for index, step in enumerate(slide["steps"]) if step["text"].strip()
            }
            if not cues:
                raise ValueError("没有可供配音的口播段，请补写口播或去掉 --video-cues")

        lines = []
        for slide in slides:
            spoken = "口播" if slide["spoken"] else "不口播"
            lines.append(f"\n===== P{slide['slide']} {slide['title']}（{spoken}，{slide['clicks']}击）")
            for step in slide["steps"]:
                click = "【点击】" if step["click"] else ""
                aside = "【题外话】" if step.get("aside") else ""
                pause = f"  〔停{step['pause']}秒〕" if "pause" in step else ""
                lines.append(f"{click}{aside}{step['text']}{pause}")
                lines.extend(f"    ↳ {annotation}" for annotation in step["ann"])

        args.work.mkdir(parents=True, exist_ok=True)
        script_data = {"source": str(args.manuscript.resolve()), "slides": slides}
        with (args.work / "script.json").open("x", encoding="utf-8") as output:
            json.dump(script_data, output, ensure_ascii=False, indent=1)
        with (args.work / "口播核对.txt").open("x", encoding="utf-8") as output:
            output.write("\n".join(lines) + "\n")
        if args.video_cues:
            with (args.work / "cues.json").open("x", encoding="utf-8") as output:
                json.dump(cues, output, ensure_ascii=False, indent=2)
                output.write("\n")
        print(f"{len(slides)} 节，{sum(len(slide['steps']) for slide in slides)} 段口播")
    except (OSError, ValueError) as error:
        print(f"讲稿检查失败：{error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    raise SystemExit(main())
