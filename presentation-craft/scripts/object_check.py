#!/usr/bin/env python3
"""Inspect a standalone core visual object (PNG/JPG/SVG/HTML/PPTX) at 1x and zoom.

Mirrors the object-first craft gate: polish the hardest diagram, chart, or
multi-panel figure on its own BEFORE placing it into any slide layout.
"""
import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from brief import try_brief

SCRIPTS = Path(__file__).resolve().parent


def inspect_raster(image_path, out_dir):
    saved = []
    warnings = []
    out_1x = out_dir / 'object.png'
    if importlib.util.find_spec('PIL'):
        from PIL import Image
        with Image.open(image_path) as img:
            w, h = img.size
            img.convert('RGB').save(out_1x)
            saved.append(out_1x.name)
            if w < 1000:
                warnings.append(f'图像宽度仅 {w}px（建议主图 ≥ 1400px 以免投影发糊）')
            # Save a 2x-equivalent detail crop of the densest central band for inspecting labels/arrows.
            cw, ch = max(1, int(w * 0.55)), max(1, int(h * 0.55))
            x0, y0 = (w - cw) // 2, (h - ch) // 2
            crop = img.convert('RGB').crop((x0, y0, x0 + cw, y0 + ch))
            crop_path = out_dir / 'object-detail-crop.png'
            crop.save(crop_path)
            saved.append(crop_path.name)
            return {'width': w, 'height': h, 'aspect': round(w / h, 3), 'saved': saved, 'warnings': warnings}
    shutil.copy2(image_path, out_1x)
    saved.append(out_1x.name)
    return {'saved': saved, 'warnings': ['未安装 Pillow，已复制原图但未生成局部放大裁切']}


def render_html_object(html_path, out_dir):
    node = shutil.which('node')
    compiler = SCRIPTS / 'html_to_pptx.mjs'
    if not node or not compiler.is_file():
        raise RuntimeError('需要 Node 与 html_to_pptx.mjs 才能渲染 HTML/SVG 核心对象预览')
    cmd = [node, str(compiler), str(html_path), '--preview-only', '--out-dir', str(out_dir), '--scale', '2']
    result = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=90)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or result.stdout.strip() or 'HTML preview failed')
    return json.loads(result.stdout)


def render_pptx_object(pptx_path, out_dir, renderer='auto'):
    r1 = out_dir / 'dpi-144'
    r2 = out_dir / 'dpi-288'
    for dpi, target in ((144, r1), (288, r2)):
        cmd = [sys.executable, '-B', '-X', 'utf8', str(SCRIPTS / 'render_pptx.py'), str(pptx_path),
               '--out-dir', str(target), '--renderer', renderer, '--dpi', str(dpi)]
        res = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
        if res.returncode != 0:
            raise RuntimeError(res.stderr.strip() or res.stdout.strip())
    saved = []
    for src, dst_name in ((r1 / 'slide-001.png', 'object.png'), (r2 / 'slide-001.png', 'object-2x.png')):
        # pdftoppm may emit slide-1.png
        if not src.is_file():
            cands = sorted(src.parent.glob('slide-*.png'))
            src = cands[0] if cands else src
        if src.is_file():
            shutil.copy2(src, out_dir / dst_name)
            saved.append(dst_name)
    return {'saved': saved, 'warnings': []}


def wrap_svg_to_html(svg_path, temp_html):
    svg = svg_path.read_text(encoding='utf-8')
    html = (
        '<!doctype html><meta charset="utf-8"><style>'
        '*{box-sizing:border-box;margin:0;padding:0}'
        'body{background:#f5f6f8;display:flex;align-items:center;justify-content:center;width:1280px;height:720px}'
        '.slide{width:1280px;height:720px;background:#ffffff;display:flex;align-items:center;justify-content:center;padding:32px}'
        'svg{max-width:100%;max-height:100%;height:auto;width:auto}'
        '</style><section class="slide">' + svg + '</section>'
    )
    temp_html.write_text(html, encoding='utf-8')


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', type=Path, help='Core visual object file (.png, .jpg, .svg, .html, or .pptx)')
    parser.add_argument('--brief', type=Path, help='Optional deck-brief.md to print core object context')
    parser.add_argument('--out-dir', type=Path, required=True, help='New or empty output directory')
    parser.add_argument('--renderer', choices=('auto', 'libreoffice', 'powerpoint'), default='auto')
    args = parser.parse_args()

    src = args.target.resolve()
    if not src.is_file():
        print(f'File not found: {src}', file=sys.stderr)
        return 2
    out_dir = args.out_dir.resolve()
    if out_dir.exists() and any(out_dir.iterdir()):
        print(f'Output directory is not empty: {out_dir}', file=sys.stderr)
        return 2
    out_dir.mkdir(parents=True, exist_ok=True)

    ext = src.suffix.lower()
    try:
        if ext in ('.png', '.jpg', '.jpeg', '.webp'):
            info = inspect_raster(src, out_dir)
        elif ext == '.html':
            info = render_html_object(src, out_dir)
        elif ext == '.svg':
            with tempfile.TemporaryDirectory(prefix='pc-obj-svg-') as tmp_dir:
                tmp = Path(tmp_dir) / '_wrapped_svg.html'
                wrap_svg_to_html(src, tmp)
                info = render_html_object(tmp, out_dir)
        elif ext == '.pptx':
            info = render_pptx_object(src, out_dir, args.renderer)
        else:
            print(f'Unsupported object file type: {ext}', file=sys.stderr)
            return 2
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    brief = try_brief(args.brief)
    print(f'核心对象检查截图已写入：{out_dir}')
    if info.get('saved'):
        print('文件：' + '、'.join(info['saved']))
    for w in info.get('warnings', []):
        print('  ! ' + w)
    if brief:
        print(f'\n核心对象定义：{brief["core_objects"]}')
    print(
        '\n请打开原图与放大图，站在领域同行的角度逐条检查（改到挑不出明显毛病再进版面）：\n'
        '1. 结构准确性：懂这个主题的人第一眼会查哪 4–6 处（数据流方向、张量/变量名、坐标轴与单位、误差棒位置与含义、基线对照）？有没有画反、漏标或错位？\n'
        '2. 投影可读性：把这张图放进 16:9 幻灯片约 65% 宽度后，里面最小的轴标签、图例和节点字还相当于 16 pt 以上吗？\n'
        '3. 线条与层级：箭头有没有穿过文字或模块？线宽是否有主次（主路径粗、辅助细、框线克制），还是所有框同等厚重、像默认草图？\n'
        '4. 颜色语义：是否只有本页主角吃强调色，其余对照退为中性灰/低饱和色？色盲或黑白打印时靠线型/标记仍能分辨吗？\n'
        '5. 真实感与克制：有没有多余的装饰阴影、无意义的图标或把离散点强行平滑成误导性曲线？\n\n'
        '把最弱的 2–3 处改掉并重跑本脚本，达标后再做代表双页 Pilot-A。'
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
