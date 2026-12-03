"""Make the two gallery overviews from render_pptx.py page images (requires Pillow)."""
import argparse
from hashlib import sha256
import json
from pathlib import Path


CHART_LABELS = ('折线趋势', '分组柱状', '热力矩阵', '质量与成本散点',
                '响应面与等高线', '组成与比例', '分布与原始点', '科研结果表')
THEMES = Path(__file__).resolve().parents[3] / 'presentation-craft' / 'assets' / 'themes.json'


def overview(render_dir, output, labels, page_numbers, total_pages, columns, row_height, font_name):
    from PIL import Image, ImageDraw, ImageFont

    manifest = json.loads((render_dir / 'manifest.json').read_text(encoding='utf-8'))
    pages = manifest['pages']
    if [page['page'] for page in pages] != list(range(1, total_pages + 1)):
        raise ValueError(f'Expected {total_pages} rendered pages: {render_dir}')
    font = ImageFont.truetype(font_name, 28)
    rows = (len(labels) + columns - 1) // columns
    canvas = Image.new('RGB', (24 + columns * 744, rows * row_height + 20), '#E6EBEF')
    draw = ImageDraw.Draw(canvas)
    for index, (label, page_number) in enumerate(zip(labels, page_numbers, strict=True)):
        page = pages[page_number - 1]
        path = render_dir / page['file']
        if sha256(path.read_bytes()).hexdigest() != page['sha256']:
            raise ValueError(f'Rendered page has changed: {path}')
        row, column = divmod(index, columns)
        x, y = 24 + column * 744, row * row_height
        draw.text((x + 4, y + 30), f'{index + 1:02d}  {label}', font=font, fill='#243040')
        with Image.open(path) as image:
            tile = image.convert('RGB').resize((720, 405), Image.Resampling.LANCZOS)
        canvas.paste(tile, (x, y + row_height - 405))
    with output.open('xb') as handle:
        canvas.save(handle, format='PNG', optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chart-render', type=Path, required=True)
    parser.add_argument('--style-render', type=Path, required=True)
    parser.add_argument('--out-dir', type=Path, required=True, help='Write new overview PNGs without overwriting')
    parser.add_argument('--font', default='msyh.ttc', help='Path or filename of a CJK font for the tile labels')
    args = parser.parse_args()
    args.out_dir.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(THEMES.read_text(encoding='utf-8'))
    names = [theme['name'] for theme in catalog['themes']]
    overview(args.chart_render, args.out_dir / 'chart-overview.png', CHART_LABELS, range(1, 9),
             8, 2, 479, args.font)
    overview(args.style_render, args.out_dir / 'style-overview.png', names, range(1, 24, 2),
             24, 3, 480, args.font)


if __name__ == '__main__':
    main()
