#!/usr/bin/env python3
"""Render actual PPTX via LibreOffice or Windows PowerPoint, check PDF text wraps & overflow, and print critique prompts."""
import argparse
import csv
import hashlib
import importlib.util
import json
from pathlib import Path
import posixpath
import re
import shutil
import subprocess
import sys
import tempfile
from xml.etree import ElementTree as ET
import zipfile

from brief import try_brief
from doctor import find_soffice, powerpoint_com_status

P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
CLOSING = set('，。、；：！？）」』》】〉,.;:!?)]}%')


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def run(command, timeout, encoding='utf-8'):
    result = subprocess.run(command, capture_output=True, text=True, encoding=encoding, errors='replace', timeout=timeout)
    if result.returncode:
        raise RuntimeError(f'Command failed ({result.returncode}): {result.stdout}\n{result.stderr}')
    return result


def powerpoint_processes():
    enc = 'mbcs' if sys.platform == 'win32' else 'utf-8'
    result = run(['tasklist', '/FI', 'IMAGENAME eq POWERPNT.EXE', '/FO', 'CSV', '/NH'], 15, encoding=enc)
    return {int(row[1]) for row in csv.reader(result.stdout.splitlines())
            if len(row) > 1 and row[0].upper() == 'POWERPNT.EXE'}


def export_powerpoint(source, target):
    """Open only the requested deck, preserving any existing user PowerPoint session."""
    import pythoncom
    import win32com.client
    before = powerpoint_processes()
    application = presentation = None
    owns_process = False
    pythoncom.CoInitialize()
    try:
        application = win32com.client.DispatchEx('PowerPoint.Application')
        new_pids = powerpoint_processes() - before
        owns_process = bool(new_pids) and application.Presentations.Count == 0
        presentation = application.Presentations.Open(str(source), -1, 0, 0)
        # FixedFormatType=2 (PDF), Intent=2 (ppFixedFormatIntentPrint) keeps embedded diagrams crisp.
        presentation.ExportAsFixedFormat(str(target), 2, 2, 0, 1, 1, -1, None, 1)
        return 'Microsoft PowerPoint ' + str(application.Version) + ' COM PDF export'
    except Exception as exc:
        raise RuntimeError('PowerPoint PDF export failed: ' + str(exc)) from exc
    finally:
        cleanup_errors = []
        if presentation is not None:
            try:
                presentation.Close()
            except Exception as exc:
                cleanup_errors.append('close owned presentation: ' + str(exc))
        if application is not None and owns_process:
            try:
                if application.Presentations.Count == 0:
                    application.Quit()
            except Exception as exc:
                cleanup_errors.append('quit owned empty instance: ' + str(exc))
        presentation = application = None
        pythoncom.CoUninitialize()
        if cleanup_errors:
            raise RuntimeError('PowerPoint cleanup failed: ' + '; '.join(cleanup_errors))


def rasterize(pdf, out_dir, dpi, pdftoppm, timeout):
    if pdftoppm:
        run([pdftoppm, '-png', '-r', str(dpi), str(pdf), str(out_dir / 'slide')], timeout)
        files = list(out_dir.glob('slide-*.png'))
        return sorted(files, key=lambda p: int(re.search(r'-(\d+)$', p.stem).group(1)))
    module = 'pymupdf' if importlib.util.find_spec('pymupdf') else 'fitz'
    api = __import__(module)
    files = []
    with api.open(pdf) as document:
        for i, page in enumerate(document, 1):
            path = out_dir / f'slide-{i:03d}.png'
            page.get_pixmap(matrix=api.Matrix(dpi / 72, dpi / 72), alpha=False).save(path)
            files.append(path)
    return files


def source_segments(deck):
    pages = []
    with zipfile.ZipFile(deck) as archive:
        root = ET.fromstring(archive.read('ppt/presentation.xml'))
        rels = ET.fromstring(archive.read('ppt/_rels/presentation.xml.rels'))
        targets = {rel.get('Id'): rel.get('Target') for rel in rels}
        for slide_id in root.findall(P + 'sldIdLst/' + P + 'sldId'):
            target = targets[slide_id.get(R + 'id')]
            part = target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join('ppt', target))
            segments = []
            for paragraph in ET.fromstring(archive.read(part)).iter(A + 'p'):
                text = ''
                for node in paragraph.iter():
                    if node.tag == A + 't':
                        text += node.text or ''
                    elif node.tag == A + 'br':
                        segments.append(text)
                        text = ''
                segments.append(text)
            pages.append([s for s in segments if s.strip()])
    return pages


def find_pdftotext(pdftoppm=None):
    found = shutil.which('pdftotext')
    if found:
        return found
    if pdftoppm:
        p = Path(pdftoppm)
        cand = p.with_name('pdftotext' + p.suffix)
        if cand.is_file():
            return str(cand)
    return None


def parse_pdftotext_bbox_xml(xml_text):
    """Parse `pdftotext -bbox-layout` XHTML output into (pages, page_sizes)."""
    root = ET.fromstring(xml_text)
    pages, page_sizes = [], []
    for page in root.iter():
        if page.tag.rsplit('}', 1)[-1] != 'page':
            continue
        pw = float(page.get('width', 0))
        ph = float(page.get('height', 0))
        page_sizes.append((pw, ph))
        lines = []
        for node in page.iter():
            if node.tag.rsplit('}', 1)[-1] != 'line':
                continue
            words = [w.text or '' for w in node if w.tag.rsplit('}', 1)[-1] == 'word']
            text = ' '.join(w for w in words if w)
            if not text.strip():
                continue
            bbox = (
                float(node.get('xMin', 0)),
                float(node.get('yMin', 0)),
                float(node.get('xMax', 0)),
                float(node.get('yMax', 0)),
            )
            lines.append((text, bbox))
        pages.append(lines)
    return pages, page_sizes


def pdf_lines_and_rects(pdf, pdftotext=None, timeout=60):
    """Visual lines and page sizes of the exported PDF (PyMuPDF -> pdfplumber -> Poppler pdftotext)."""
    name = next((m for m in ('pymupdf', 'fitz') if importlib.util.find_spec(m)), None)
    if name:
        api = __import__(name)
        pages, page_sizes = [], []
        with api.open(pdf) as document:
            for page in document:
                page_sizes.append((page.rect.width, page.rect.height))
                pages.append([(''.join(span['text'] for span in line['spans']), line['bbox'])
                              for block in page.get_text('dict')['blocks'] for line in block.get('lines', [])])
        return pages, page_sizes
    if importlib.util.find_spec('pdfplumber'):
        import pdfplumber
        pages, page_sizes = [], []
        with pdfplumber.open(str(pdf)) as document:
            for page in document.pages:
                page_sizes.append((float(page.width), float(page.height)))
                lines = []
                for item in page.extract_text_lines(return_chars=False):
                    txt = item.get('text') or ''
                    if txt.strip():
                        lines.append((txt, (float(item['x0']), float(item['top']),
                                            float(item['x1']), float(item['bottom']))))
                pages.append(lines)
        return pages, page_sizes
    tool = pdftotext or find_pdftotext()
    if tool:
        res = run([tool, '-bbox-layout', str(pdf), '-'], timeout)
        return parse_pdftotext_bbox_xml(res.stdout)
    raise ImportError('PyMuPDF, pdfplumber, or Poppler pdftotext is needed to read the exported PDF text layer')


def squeeze(text):
    kept = [(i, c) for i, c in enumerate(text) if not c.isspace()]
    return ''.join(c for _, c in kept), [i for i, _ in kept]


def text_flags(segments_by_page, lines_by_page):
    flags = []
    for page, (segments, lines) in enumerate(zip(segments_by_page, lines_by_page), 1):
        sources = [squeeze(s) for s in segments]
        for (upper, upper_box), (lower, lower_box) in zip(lines, lines[1:]):
            upper_flat, head = squeeze(upper)[0], squeeze(lower)[0]
            tail = upper_flat[-12:]
            if not tail or not head or lower_box[1] < upper_box[1] + 0.5 * (upper_box[3] - upper_box[1]):
                continue
            for flat, index in sources:
                at = flat.find(tail + head)
                if at < 0:
                    continue
                cut = at + len(tail)
                kinds = []
                if head[0] in CLOSING:
                    kinds.append('line_start_punct')
                left, right = flat[cut - 1], flat[cut]
                if left.isascii() and left.isalnum() and right.isascii() and right.isalnum() and index[cut] == index[cut - 1] + 1:
                    kinds.append('split_word')
                if len(head) <= 2 and len(upper_flat) >= 4 * len(head) and cut + len(head) == len(flat):
                    kinds.append('short_last_line')
                if kinds:
                    flags.append({'page': page, 'kinds': kinds, 'text': tail + ' | ' + head[:12]})
                break
    return flags


def edge_overflow_flags(lines_by_page, page_sizes):
    """Detect real rendered text spilling past the slide edge or clipping right into the bottom margin."""
    flags = []
    for page, (lines, (pw, ph)) in enumerate(zip(lines_by_page, page_sizes), 1):
        for txt, bbox in lines:
            clean = txt.strip()
            if not clean:
                continue
            x0, y0, x1, y1 = bbox
            if x1 > pw - 4 or y1 > ph - 2 or x0 < 2 or y0 < 2:
                flags.append({'page': page, 'kind': 'edge_clip', 'text': clean[:24],
                              'bbox_pt': [round(v, 1) for v in bbox], 'page_pt': [round(pw, 1), round(ph, 1)]})
    return flags


def _label_font(size=16):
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


def montage(files, target):
    if not importlib.util.find_spec('PIL'):
        return None
    from PIL import Image, ImageDraw
    columns = min(3, len(files))
    tile_width, label_height = 480, 30
    with Image.open(files[0]) as first:
        tile_height = round(tile_width * first.height / first.width)
    rows = (len(files) + columns - 1) // columns
    canvas = Image.new('RGB', (columns * tile_width, rows * (tile_height + label_height)), '#E8ECF0')
    draw = ImageDraw.Draw(canvas)
    font = _label_font(16)
    for i, path in enumerate(files):
        x = (i % columns) * tile_width
        y = (i // columns) * (tile_height + label_height)
        with Image.open(path) as source:
            tile = source.convert('RGB')
            tile.thumbnail((tile_width, tile_height))
            canvas.paste(tile, (x, y + label_height))
        draw.text((x + 10, y + 6), f'Slide {i + 1}', fill='#243040', font=font)
    canvas.save(target)
    return target.name


def print_critique_prompt(brief_path, brief, out_dir, page_count, text_flag_count, overflow_count):
    print('\n=== 看图批评与定点重做（写进 deck-brief.md，不要敷衍填“清晰无重叠”） ===', file=sys.stderr)
    print(f'渲染目录：{out_dir}（共 {page_count} 页，先看 montage.png 全局节奏，再逐页打开 slide-*.png 细看）', file=sys.stderr)
    if text_flag_count or overflow_count:
        print(f'注意：本次真实 PDF 导出仍有断错行 {text_flag_count} 处、边缘溢出 {overflow_count} 处，先清零。', file=sys.stderr)
    if brief:
        print(f'\n命题：{brief["thesis"]}', file=sys.stderr)
        print(f'核心对象：{brief["core_objects"]}', file=sys.stderr)
        print(f'关键取舍：{brief["tradeoff"]}', file=sys.stderr)
        print(f'不做：{brief["anti_goals"]}', file=sys.stderr)
    print(
        '\n逐页看着真实渲染图回答以下 8 问（既查工程硬伤，更卡“AI 网页味”与“视觉疲劳”）：\n'
        '1. 去网页化直觉检查：第一眼像高水准画册/剧场/出版级演示，还是像 AI 味网页（深蓝黑底、霓虹光斑、圆角毛玻璃卡片、胶囊标签、Bento 看板）？\n'
        '2. 3 秒眯眼与呼吸留白：哪一页塞了超过一件事（把大表、图表、大数字和长段解读挤在同屏）让人看两秒就累？该拆成两页的立刻拆。\n'
        '3. 封面与转折气场：封面和章节转折页有没有做到极简惊艳（少字、强留白、真实光影/静物视觉锚点或雕塑级排印），而不是白底套话或信息墙？\n'
        '4. 核心对象经得起放大：最关键的图/架构/表放大看，是否直接呼吸在开放画布上（不套多余白卡壳）？箭头、误差带、标签、刻度与比例是否精准？\n'
        '5. 证据与条件诚实：结论有没有超出数据？指标方向(↑/↓)、单位、重复次数、波动边界与作者/本组归属是否清晰可见？\n'
        '6. 全稿明暗与尺度节奏：看 montage.png——是否有张弛起伏（如静谧暗场转折 + 大数字呼吸页 + 清爽浅纸证据页），还是从头到尾一副模板脸？\n'
        '7. 形式服务内容：有没有哪一页是内容在迁就风格，把清楚的比较讲绕了？\n'
        '8. 挑出最弱的 1–2 页做结构级重做：删掉多余盒子、拆开过密页面或换更有力度的表达，渲染到新目录与旧图并排对比——新图不如旧图立刻退回。\n\n'
        f'请把批评和重做决定分别以“批评：...”和“重做：...”写回 {brief_path}。',
        file=sys.stderr,
    )


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('deck', type=Path)
    parser.add_argument('--out-dir', type=Path, required=True, help='New or empty directory; never overwrites an existing render')
    parser.add_argument('--renderer', choices=('auto', 'libreoffice', 'powerpoint'), default='auto')
    parser.add_argument('--soffice')
    parser.add_argument('--pdftoppm')
    parser.add_argument('--dpi', type=int, default=144)
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--brief', type=Path, help='Optional deck-brief.md to print structured 8-question critique guide')
    args = parser.parse_args()
    try:
        source = args.deck.resolve()
        if not source.is_file():
            raise ValueError('Input PPTX is missing or is not a file')
        out_dir = args.out_dir.resolve()
        if out_dir.exists() and any(out_dir.iterdir()):
            raise ValueError('Output directory is not empty; choose a new render directory')
        if args.dpi < 72 or args.dpi > 600:
            raise ValueError('DPI must be between 72 and 600')
        soffice = find_soffice(args.soffice)
        poppler = args.pdftoppm or shutil.which('pdftoppm')
        renderer = args.renderer
        if renderer == 'auto':
            renderer = 'libreoffice' if soffice else 'powerpoint'
        if renderer == 'libreoffice' and not soffice:
            raise ValueError('LibreOffice is unavailable; pass --soffice or choose another renderer')
        if renderer == 'powerpoint' and not powerpoint_com_status()['available']:
            raise ValueError('PowerPoint COM is unavailable; Windows, installed PowerPoint and pywin32 are required')
        if not poppler and not any(importlib.util.find_spec(m) for m in ('pymupdf', 'fitz')):
            raise ValueError('Install/use pdftoppm or PyMuPDF to rasterize the PDF')
        input_hash = sha256(source)
        out_dir.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='.presentation-render-', dir=out_dir.parent) as temporary:
            temp = Path(temporary)
            generated = temp / (source.stem + '.pdf')
            if renderer == 'libreoffice':
                profile = (temp / 'profile').as_uri()
                result = run([soffice, f'-env:UserInstallation={profile}', '--headless', '--convert-to', 'pdf', '--outdir', str(temp), str(source)], args.timeout)
                renderer_label = 'LibreOffice PDF export'
                detail = result.stdout + '\n' + result.stderr
            else:
                renderer_label = export_powerpoint(source, generated)
                detail = ''
            if not generated.is_file() or generated.stat().st_size == 0:
                raise RuntimeError(renderer + ' produced no PDF: ' + detail)
            if sha256(source) != input_hash:
                raise RuntimeError('Input changed during rendering; create a fresh render')
            pdf = out_dir / 'export.pdf'
            shutil.copy2(generated, pdf)
        files = rasterize(pdf, out_dir, args.dpi, poppler, args.timeout)
        if not files:
            raise RuntimeError('No rendered slide images were produced')
        if sha256(source) != input_hash:
            raise RuntimeError('Input changed during rasterization; create a fresh render')
        contact_sheet = montage(files, out_dir / 'montage.png')
        overflow_flags = []
        pdftotext_bin = find_pdftotext(poppler)
        try:
            lines_by_page, page_sizes = pdf_lines_and_rects(pdf, pdftotext=pdftotext_bin, timeout=args.timeout)
            tflags = text_flags(source_segments(source), lines_by_page)
            overflow_flags = edge_overflow_flags(lines_by_page, page_sizes)
            text_check = {
                'checked': True,
                'flags': tflags,
                'edge_overflow': overflow_flags,
                'note': 'Read from the exported PDF text layer: closing punctuation at line start, split word/number, '
                        '1-2 char orphan last line, or text clipped past the slide edge. Text in pictures/charts is not checked.',
            }
        except (ImportError, KeyError, ET.ParseError, zipfile.BadZipFile, RuntimeError, subprocess.TimeoutExpired) as exc:
            text_check = {'checked': False, 'reason': str(exc)}
        manifest = {
            'deck': str(source), 'deck_sha256': input_hash,
            'renderer': renderer_label, 'dpi': args.dpi,
            'pdf': {'file': pdf.name, 'sha256': sha256(pdf)},
            'pages': [{'page': i, 'file': path.name, 'sha256': sha256(path)} for i, path in enumerate(files, 1)],
            'montage': contact_sheet,
            'text_check': text_check,
            'note': 'Rendered files exist; they have not yet been visually reviewed.'
        }
        manifest_path = out_dir / 'manifest.json'
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
        summary = {'pages': len(files), 'manifest': str(manifest_path), 'montage': contact_sheet}
        tcount = 0
        if text_check['checked']:
            flags = text_check['flags']
            tcount = len(flags)
            summary['text_flags'] = tcount
            summary['edge_overflow'] = len(overflow_flags)
            if flags:
                summary['text_flag_pages'] = sorted({f['page'] for f in flags})
                summary['text_flag_hint'] = 'Line breaks to fix (details in manifest text_check): tag CJK lang="zh-CN", widen or reword box, then re-render'
            if overflow_flags:
                summary['edge_overflow_pages'] = sorted({f['page'] for f in overflow_flags})
        else:
            summary['text_flags'] = 'not checked: ' + text_check['reason']
        print(json.dumps(summary, ensure_ascii=False))
        if args.brief:
            print_critique_prompt(args.brief, try_brief(args.brief), out_dir, len(files), tcount, len(overflow_flags))
        return 0
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as exc:
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
