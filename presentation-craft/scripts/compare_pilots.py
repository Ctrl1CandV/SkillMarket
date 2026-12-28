#!/usr/bin/env python3
"""Render Pilot-A (own) and Pilot-B (drawn card) side-by-side for visual selection.

Accepts two .pptx files (rendered via PowerPoint/LibreOffice), two .html files
(rendered via Chromium preview), or two already-rendered PNG directories.
"""
import argparse
import importlib.util
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

from audit_pptx import audit
from brief import try_brief

SCRIPTS = Path(__file__).resolve().parent


def _slide_sort_key(p):
    m = re.search(r'-(\d+)$', p.stem)
    return (0, int(m.group(1)), p.name) if m else (1, 0, p.name)


def collect_pngs(folder):
    files = sorted(Path(folder).glob('slide-*.png'), key=_slide_sort_key)
    if not files:
        files = sorted((p for p in Path(folder).glob('*.png') if p.name not in ('montage.png', 'ab.png')), key=_slide_sort_key)
    return files


def render_side(src, target_dir, renderer='auto'):
    src = Path(src).resolve()
    metrics = {}
    if src.is_dir():
        pngs = collect_pngs(src)
        return pngs, metrics
    ext = src.suffix.lower()
    if ext == '.pptx':
        rep = audit(src)
        pages = rep.get('pages', [])
        metrics = {
            'slides': rep.get('slide_count', 0),
            'errors': sum(f['severity'] == 'error' for f in rep.get('findings', [])),
            'warnings': sum(f['severity'] == 'warning' for f in rep.get('findings', [])),
            'warning_codes': sorted({f['code'] for f in rep.get('findings', []) if f['severity'] == 'warning'}),
            'titles_pt': [p.get('title_pt') for p in pages],
            'medians_pt': [p.get('type_median_pt') for p in pages],
        }
        cmd = [sys.executable, '-B', '-X', 'utf8', str(SCRIPTS / 'render_pptx.py'), str(src),
               '--out-dir', str(target_dir), '--renderer', renderer, '--dpi', '144']
        res = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f'Render failed for {src.name}: {res.stderr.strip() or res.stdout.strip()}')
        summary = json.loads(res.stdout)
        metrics['text_flags'] = summary.get('text_flags')
        return collect_pngs(target_dir), metrics
    if ext == '.html':
        node = shutil.which('node')
        compiler = SCRIPTS / 'html_to_pptx.mjs'
        if not node or not compiler.is_file():
            raise RuntimeError('HTML pilot comparison requires Node and html_to_pptx.mjs')
        cmd = [node, str(compiler), str(src), '--preview-only', '--out-dir', str(target_dir)]
        res = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
        if res.returncode != 0:
            raise RuntimeError(f'HTML preview failed for {src.name}: {res.stderr.strip() or res.stdout.strip()}')
        info = json.loads(res.stdout)
        metrics = {
            'slides': info.get('slides', 0),
            'lint_findings': info.get('lint_count', 0),
            'lint_codes': info.get('lint_codes', []),
        }
        return collect_pngs(target_dir), metrics
    raise RuntimeError(f'Unsupported pilot input: {src}')


def _label_font(size=18):
    from PIL import ImageFont
    for cand in (
        r'C:\Windows\Fonts\segoeui.ttf',
        r'C:\Windows\Fonts\arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    ):
        if Path(cand).is_file():
            try:
                return ImageFont.truetype(cand, size)
            except OSError:
                pass
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def stitch_ab(pngs_a, pngs_b, target):
    if not importlib.util.find_spec('PIL') or not pngs_a or not pngs_b:
        return None
    from PIL import Image, ImageDraw
    rows = max(len(pngs_a), len(pngs_b))
    tile_w, pad, header_h = 720, 20, 38
    with Image.open(pngs_a[0]) as first:
        tile_h = round(tile_w * first.height / first.width)
    canvas_w = pad * 3 + tile_w * 2
    canvas_h = pad + rows * (header_h + tile_h + pad)
    canvas = Image.new('RGB', (canvas_w, canvas_h), '#464C54')
    draw = ImageDraw.Draw(canvas)
    font = _label_font(18)
    for r in range(rows):
        y = pad + r * (header_h + tile_h + pad)
        for col, (tag, seq) in enumerate((('A (Own)', pngs_a), ('B (Card)', pngs_b))):
            x = pad + col * (tile_w + pad)
            draw.text((x + 8, y + 8), f'{tag}  -  Slide {r + 1}', fill='#F3F5F7', font=font)
            if r < len(seq):
                with Image.open(seq[r]) as img:
                    tile = img.convert('RGB').resize((tile_w, tile_h), Image.Resampling.LANCZOS)
                    canvas.paste(tile, (x, y + header_h))
    canvas.save(target)
    return target


def format_metrics(tag, m):
    if not m:
        return f'{tag}: (pre-rendered PNGs)'
    if 'lint_findings' in m:
        return f'{tag}: {m["slides"]} 页 | HTML 体检告警 {m["lint_findings"]} 条 ({", ".join(m["lint_codes"]) or "无"})'
    return (
        f'{tag}: {m["slides"]} 页 | 标题 pt={m["titles_pt"]} | 正文中位 pt={m["medians_pt"]} | '
        f'结构错误 {m["errors"]} / 警告 {m["warnings"]} ({", ".join(m["warning_codes"]) or "无"}) | '
        f'PDF 断行 {m.get("text_flags")}'
    )


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pilot_a', type=Path, help='Pilot-A (.pptx, .html, or rendered PNG dir)')
    parser.add_argument('pilot_b', type=Path, help='Pilot-B (.pptx, .html, or rendered PNG dir)')
    parser.add_argument('--brief', type=Path, help='deck-brief.md to display thesis and trade-offs')
    parser.add_argument('--out-dir', type=Path, required=True, help='New or empty output directory')
    parser.add_argument('--renderer', choices=('auto', 'libreoffice', 'powerpoint'), default='auto')
    args = parser.parse_args()

    out_dir = args.out_dir.resolve()
    if out_dir.exists() and any(out_dir.iterdir()):
        print(f'Output directory is not empty: {out_dir}', file=sys.stderr)
        return 2
    out_dir.mkdir(parents=True, exist_ok=True)

    try:
        pngs_a, metrics_a = render_side(args.pilot_a, out_dir / 'a', args.renderer)
        pngs_b, metrics_b = render_side(args.pilot_b, out_dir / 'b', args.renderer)
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    ab_path = stitch_ab(pngs_a, pngs_b, out_dir / 'ab.png')
    summary = {
        'ab_sheet': str(ab_path) if ab_path else None,
        'a_pages': [str(p) for p in pngs_a],
        'b_pages': [str(p) for p in pngs_b],
        'metrics_a': metrics_a,
        'metrics_b': metrics_b,
    }
    (out_dir / 'compare.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')

    brief = try_brief(args.brief)
    print(format_metrics('A', metrics_a))
    print(format_metrics('B', metrics_b))
    print(f'\n并排对比图：{ab_path or "(未安装 Pillow，请分别打开 a/ 与 b/ 下的单页 PNG)"}')
    print(f'A 单页：{", ".join(p.name for p in pngs_a)}')
    print(f'B 单页：{", ".join(p.name for p in pngs_b)}')
    if brief:
        print(f'\n命题：{brief["thesis"]}')
        print(f'核心对象：{brief["core_objects"]}')
        print(f'关键取舍：{brief["tradeoff"]}')
        print(f'不做：{brief["anti_goals"]}')
    print(
        '\n先打开 ab.png 整体扫视，再分别看 A 和 B 的高清单页，看着图回答以下 6 问（选真正像高定演示而不是 AI 网页的那一版）：\n'
        '1. 3 秒第一眼与去网页化：哪一版更像顶级画册/发布会银幕（留白从容、零多余卡片框与霓虹光斑），而不是 AI 生成的 SaaS 网页或后台看板？\n'
        '2. 视觉呼吸与信息负载：眯眼看 3 秒，哪一版真正做到“一页一件事”、看了不累，没有把大表、双图和多段文字硬塞进同一页？\n'
        '3. 证据与核心主角：在最关键的证据或机制页上，哪一版让主图/主表直接呼吸在开放画布上、差异一眼即中？\n'
        '4. 排印尺度与质感：哪一版的字号级差（3×–8×）、衬线/无衬线/等宽数字分工与配色克制度更耐看且投影不吃字？\n'
        '5. 真正拉开两版流派：A 与 B 是否真的测试了两种截然不同的视觉世界（而非同一白底模板换色）？哪一版更契合本题材？\n'
        '6. 全稿承载力与节奏：往下铺开全部四类模态页（含明暗转折、大数字呼吸页与密集表页）时，哪一版接得住？\n\n'
        f'在 {args.brief or "deck-brief.md"} 末尾写一行“选择：选 A/B，理由……；从另一版吸收的局部：……”。\n'
        '- 不因为 A 是自己先做的就偏袒，也不因为 B 少见就盲选；实在不分高下时选 A。\n'
        '- 选定后，把另一版身上明显更优的局部（如更好的字体分工、光影节奏或表头处理）直接吸收进全稿。'
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
