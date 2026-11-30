"""从有文字层的 PDF 导出画面和批注几何信息。"""
import argparse
import json
import re
import sys
from pathlib import Path

import fitz

def norm(s):
    return re.sub(r"\s+", "", s.replace("−", "-").replace("…", "...").replace(" ", " "))

FOOTER = re.compile(r"^第\s*\d+\s*页\s*共\s*\d+\s*页$")   # 试卷版页脚页码，不参与定位

def page_chars(page, line0=0):
    """按阅读顺序列出页面上每个非空白字符及其外框、所在行号。试卷版的节标记（2px 白字）不算。"""
    chars, line_id = [], line0
    for b in page.get_text("rawdict")["blocks"]:
        for ln in b.get("lines", []):
            line_id += 1
            for sp in ln["spans"]:
                if sp["size"] < 3 or FOOTER.match("".join(ch["c"] for ch in sp["chars"]).strip()): continue
                for ch in sp["chars"]:
                    c = ch["c"]
                    if c.isspace(): continue
                    chars.append((norm(c) or c, fitz.Rect(ch["bbox"]), line_id))
    return chars, line_id

def find_text(chars, target, near=None):
    """返回 (外框[x,y,w,h], 逐行外框列表, 歧义说明或 None)。
    同一原文出现多处时：讲稿可写【圈：V2〔3〕】指定第 3 处（按页面阅读顺序）；
    没指定时，整行恰好是它的（图里的结点、表格单元）优先，再取离 near 最近的，并返回各处上下文供改稿。"""
    pick = None
    m = re.match(r"^(.*?)〔(\d+)〕$", target.strip())
    if m: target, pick = m.group(1), int(m.group(2))
    tn = norm(target)
    if not tn: return None, None, None
    flat = "".join(c for c, _, _ in chars)
    # flat 的下标与 chars 一一对应（每个字符 norm 后仍是 1 个字符；极少数连字展开时退化为逐字比对）
    if len(flat) != len(chars):
        flat = "".join(c[:1] for c, _, _ in chars)
    hits, i = [], flat.find(tn)
    while i >= 0:
        seg = chars[i:i + len(tn)]
        lines = {}
        for _, r, lid in seg:
            lines[lid] = lines.get(lid, fitz.Rect(r)) | r
        box = fitz.Rect(seg[0][1])
        for _, r, _ in seg: box |= r
        ids = [lid for _, _, lid in seg]
        whole_line = len([1 for _, _, lid in chars if lid in set(ids)]) == len(seg)
        dist = 0.0 if near is None else ((box.x0 + box.width / 2 - near[0] - near[2] / 2) ** 2 +
                                         (box.y0 + box.height / 2 - near[1] - near[3] / 2) ** 2) ** 0.5
        ctx = ("〈单独一项：图中结点/表格单元/标签〉" if whole_line
               else "…" + flat[max(0, i - 8):i] + "【" + flat[i:i + len(tn)] + "】" + flat[i + len(tn):i + len(tn) + 8] + "…")
        hits.append(((not whole_line, dist), box, [lines[k] for k in sorted(lines)], ctx))
        i = flat.find(tn, i + 1)
    xywh = lambda r: [r.x0, r.y0, r.width, r.height]
    if not hits: return None, None, None
    if pick is not None:
        if pick < 1 or pick > len(hits): return None, None, f"只有 {len(hits)} 处，没有第 {pick} 处"
        _, box, lines, _ = hits[pick - 1]
        return xywh(box), [xywh(r) for r in lines], None
    best = min(hits, key=lambda h: h[0])
    _, box, lines, _ = best
    ties = [h for h in hits if h[0][0] == best[0][0]]
    note = None
    # 短原文（如单个数字）有多处时，即使“单独一项”优先能选出一处，也常落错地方，一律要求写〔序号〕
    if near is None and (len(ties) > 1 or (len(tn) <= 2 and len(hits) > 1)):
        note = f"出现 {len(hits)} 处，现在落在第 {hits.index(best) + 1} 处。各处：" + "；".join(
            f"〔{k + 1}〕{h[3]}" for k, h in enumerate(hits[:8])) + ("；……" if len(hits) > 8 else "")
    return xywh(box), [xywh(r) for r in lines], note

def tables_of(page):
    out = []
    try:
        tabs = page.find_tables().tables
    except Exception:
        return out
    for t in sorted(tabs, key=lambda t: (round(t.bbox[1] / 20), t.bbox[0])):
        rows = [[r.bbox[0], r.bbox[1], r.bbox[2] - r.bbox[0], r.bbox[3] - r.bbox[1]] for r in t.rows]
        x0, y0, x1, y1 = t.bbox
        out.append({"box": [x0, y0, x1 - x0, y1 - y0], "rows": rows})
    return out

def locate_anns(sl, chars, tinfo, warns, tag):
    anns = {}
    for k, st in enumerate(sl["steps"]):
        for j, a in enumerate(st.get("ann", [])):
            key = f"{k}_{j}"
            if "find" in a:
                b, lines, note = find_text(chars, a["find"])
                if note:
                    warns.append(f"{tag} 【{a['type']}：{a['find']}】{note}。请换成本节唯一的原文，或在原文后加〔序号〕指定")
                if b is None:
                    warns.append(f"{tag} 找不到【{a['type']}】原文：{a['find']}"); anns[key] = {"missing": True}; continue
                anns[key] = {"box": b}
                if len(lines) > 1: anns[key]["lines"] = lines
                if "find2" in a:
                    b2, _, _ = find_text(chars, a["find2"], near=b)
                    if b2 is None:
                        warns.append(f"{tag} 找不到箭头终点原文：{a['find2']}"); anns[key] = {"missing": True}
                    else:
                        anns[key]["box2"] = b2
            elif "row" in a:
                tn = a.get("table_no", 1)
                if tn < 1 or tn > len(tinfo):
                    warns.append(f"{tag} 没有第{tn}张表"); anns[key] = {"missing": True}; continue
                rows = tinfo[tn - 1]["rows"]; r = a["row"] + 1
                if r < 2 or r > len(rows):
                    warns.append(f"{tag} 表{tn}没有第{a['row']}行"); anns[key] = {"missing": True}; continue
                anns[key] = {"box": rows[r - 1]}
            else:
                anns[key] = {}
    return anns

# ------------------------------------------------------------------ 试卷版：A4 竖页上下拼成一条长卷，视频里上下滚动
PAPER_W = 1500                 # 纸面在 1920 宽画面里的宽度（像素）
PAGE_GAP, TOP_PAD = 28, 36


def scroll_geometry(doc, pdf, script):
    if any(page.rect != doc[0].rect for page in doc):
        raise ValueError("竖版 PDF 的页面尺寸须一致")

    zoom = PAPER_W / doc[0].rect.width
    x0 = (1920 - PAPER_W) / 2
    pages, y = [], TOP_PAD
    for i, page in enumerate(doc):
        height = (page.rect * fitz.Matrix(zoom, zoom)).irect.height
        pages.append({"file": f"paper_{i + 1:03d}.png", "y": y, "h": height})
        y += height + PAGE_GAP
    strip_height = y - PAGE_GAP + TOP_PAD

    def translate(rect, page_index):
        offset = pages[page_index]["y"]
        return fitz.Rect(x0 + rect.x0 * zoom, offset + rect.y0 * zoom,
                         x0 + rect.x1 * zoom, offset + rect.y1 * zoom)

    chars, line_id, tables, marks = [], 0, [], {}
    for i, page in enumerate(doc):
        page_text, line_id = page_chars(page, line_id)
        chars.extend((char, translate(box, i), line) for char, box, line in page_text)
        for table in tables_of(page):
            x, page_y, width, height = table["box"]
            rows = [[x0 + a * zoom, pages[i]["y"] + b * zoom, c * zoom, d * zoom]
                    for a, b, c, d in table["rows"]]
            tables.append({"box": [x0 + x * zoom, pages[i]["y"] + page_y * zoom,
                                   width * zoom, height * zoom], "rows": rows})
        for match in re.finditer(r"§P(\d+)§", page.get_text()):
            number = int(match.group(1))
            if number in marks:
                raise ValueError(f"PDF 中有重复的节标记 §P{number}§")
            location = page.search_for(match.group(0))
            if location:
                marks[number] = translate(location[0], i).y0

    expected = [slide["slide"] for slide in script["slides"]]
    found = sorted(marks, key=marks.__getitem__)
    if expected != found:
        raise ValueError(f"讲稿节号 {expected} 与竖版 PDF 节号 {found} 不一致")

    geo = {"slide_w": 1920, "slide_h": strip_height, "source": str(pdf.resolve()), "slides": {},
           "scroll": {"pages": pages, "x0": x0, "w": PAPER_W, "strip_h": strip_height,
                      "bg": [226, 223, 220]}}
    warnings = []
    for slide, end in zip(script["slides"], [marks[number] for number in found[1:]] + [strip_height]):
        number = slide["slide"]
        y0, y1 = marks[number] - 6, end - 6
        section_chars = [c for c in chars if y0 <= (c[1].y0 + c[1].y1) / 2 < y1]
        section_tables = [t for t in tables if y0 <= t["box"][1] + t["box"][3] / 2 < y1]
        annotations = locate_anns(slide, section_chars, section_tables, warnings, f"P{number}")
        geo["slides"][str(number)] = {"nclick": 0, "reveal": [], "tables": section_tables,
                                      "ann": annotations, "y0": y0, "y1": y1}
    images = [(row["file"], fitz.Matrix(zoom, zoom)) for row in pages]
    return geo, images, warnings


def slide_geometry(doc, pdf, script):
    if doc.page_count != len(script["slides"]):
        raise ValueError(f"横版 PDF 有 {doc.page_count} 页，讲稿有 {len(script['slides'])} 节")
    width, height = doc[0].rect.width, doc[0].rect.height
    if any((page.rect.width, page.rect.height) != (width, height) for page in doc):
        raise ValueError("横版 PDF 的页面尺寸须一致")

    geo = {"slide_w": width, "slide_h": height, "source": str(pdf.resolve()), "slides": {}}
    images, warnings = [], []
    for slide in script["slides"]:
        number = slide["slide"]
        page = doc[number - 1]
        images.append((f"s{number}_c0.png", fitz.Matrix(1920 / width, 1080 / height)))
        chars, _ = page_chars(page)
        tables = tables_of(page)
        annotations = locate_anns(slide, chars, tables, warnings, f"P{number}")
        geo["slides"][str(number)] = {"nclick": 0, "reveal": [], "tables": tables, "ann": annotations}
    return geo, images, warnings


def main(argv=None):
    parser = argparse.ArgumentParser(description="检查 PDF 和讲稿的对应关系并生成批注坐标")
    parser.add_argument("pdf", type=Path, help="具有可提取文字层的 PDF")
    parser.add_argument("work", type=Path, help="已有 script.json 的工作目录")
    args = parser.parse_args(argv)

    try:
        geo_path, image_dir = args.work / "geo.json", args.work / "slides"
        if any(path.exists() or path.is_symlink() for path in (geo_path, image_dir)):
            raise ValueError("工作目录中已存在 geo.json 或 slides，请改用新的工作目录")
        script = json.loads((args.work / "script.json").read_text(encoding="utf-8"))
        slides = script["slides"]
        if not slides or [slide["slide"] for slide in slides] != list(range(1, len(slides) + 1)):
            raise ValueError("script.json 须有从 P1 开始的连续节号")
        if any(slide["clicks"] or any(step["click"] for step in slide["steps"]) for slide in slides):
            raise ValueError("PDF 没有动画，讲稿应使用 0 击")

        with fitz.open(args.pdf) as doc:
            if not doc.is_pdf or doc.needs_pass or not doc.page_count:
                raise ValueError("输入须为可读取、非空的 PDF")
            if not any(page.get_text().strip() for page in doc):
                raise ValueError("PDF 未检测到可提取的文字层")
            if doc[0].rect.height > doc[0].rect.width:
                geo, images, warnings = scroll_geometry(doc, args.pdf, script)
            else:
                geo, images, warnings = slide_geometry(doc, args.pdf, script)
            if warnings:
                for warning in warnings:
                    print("警告:", warning, file=sys.stderr)
                return 1

            image_dir.mkdir()
            for page, (name, matrix) in zip(doc, images):
                page.get_pixmap(matrix=matrix, alpha=False).save(image_dir / name)
            with geo_path.open("x", encoding="utf-8") as output:
                json.dump(geo, output, ensure_ascii=False, indent=1)
        print(f"导出 {len(images)} 页、{len(geo['slides'])} 节的画面与批注坐标")
    except (OSError, ValueError, KeyError, TypeError, IndexError, fitz.FileDataError) as error:
        print(f"PDF 定位失败：{error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    raise SystemExit(main())
