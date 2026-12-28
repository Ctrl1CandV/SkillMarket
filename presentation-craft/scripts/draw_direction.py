#!/usr/bin/env python3
"""Gate and random formal-direction card drawer for Pilot-B.

Refuses to draw until deck-brief.md is complete AND Pilot-A (the builder's own
best 2-slide version) already exists, preventing the card from leaking into A.
"""
import argparse
from pathlib import Path
import re
import secrets
import sys

from brief import TEMPLATE, read_brief

ROOT = Path(__file__).resolve().parents[1]
DECK_FILE = ROOT / 'references' / 'directions.md'


def parse_directions(text):
    def section(title):
        parts = re.split(rf'^## {re.escape(title)}\s*$', text, maxsplit=1, flags=re.MULTILINE)
        if len(parts) < 2:
            return ''
        return re.split(r'^## ', parts[1], maxsplit=1, flags=re.MULTILINE)[0]

    hues = [line[2:].strip() for line in section('主色起点').splitlines() if line.startswith('- ')]
    cards = []
    pattern = re.compile(
        r'^### (\d{2}) · (.+?)\r?\n\r?\n(.+?)(?=\r?\n\r?\n### |\Z)',
        re.MULTILINE | re.DOTALL,
    )
    for m in pattern.finditer(section('方向牌')):
        cid, name, raw_body = m.group(1), m.group(2).strip(), m.group(3).strip()
        unfit, unfit_hues, body_lines = [], [], []
        for line in raw_body.splitlines():
            s = line.strip()
            if s.startswith('不抽给：'):
                unfit = [u.strip().lower() for u in re.split(r'[、,，\s]+', s.split('：', 1)[1]) if u.strip()]
            elif s.startswith('不配主色：'):
                unfit_hues = [u.strip() for u in re.split(r'[、,，\s]+', s.split('：', 1)[1]) if u.strip()]
            else:
                body_lines.append(line)
        body = '\n'.join(body_lines).strip()
        cards.append({'id': cid, 'name': name, 'body': body, 'unfit': unfit, 'unfit_hues': unfit_hues})
    return cards, hues


def find_pilot_a(brief_path, explicit=None):
    if explicit:
        p = Path(explicit)
        return p if p.is_file() and p.stat().st_size >= 400 else None
    folder = Path(brief_path).resolve().parent
    for name in ('pilot-a.html', 'pilot-a.pptx', 'pilot-a.py'):
        cand = folder / name
        if cand.is_file() and cand.stat().st_size >= 400:
            return cand
    return None


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('brief', type=Path, help='Path to completed deck-brief.md')
    parser.add_argument('--own', type=Path, help='Path to Pilot-A file (default: pilot-a.html or pilot-a.pptx next to brief)')
    parser.add_argument('--exclude', default='', help='Comma-separated card IDs to exclude, e.g. 03,08')
    parser.add_argument('--directions', type=Path, default=DECK_FILE)
    parser.add_argument('--seed', type=int, help='Optional deterministic seed for tests only')
    args = parser.parse_args()

    if not args.brief.is_file():
        print(f'请先写完 deck-brief.md 再抽牌：{args.brief}\n\n{TEMPLATE}', file=sys.stderr)
        return 2

    info = read_brief(args.brief)
    if not info['valid']:
        print(f'{args.brief} 尚未写全，不能抽牌：', file=sys.stderr)
        for p in info['problems']:
            print('  - ' + p, file=sys.stderr)
        return 2

    own = find_pilot_a(args.brief, args.own)
    if not own:
        expected = args.own or (args.brief.resolve().parent / 'pilot-a.html (或 pilot-a.pptx)')
        print(
            f'先做完你自己的代表双页 Pilot-A，再抽方向牌。尚未找到：{expected}\n\n'
            'Pilot-A 要求：\n'
            '- 只做简报里写明的 2 页代表页（1 页定调/破题 stage + 1 页最密证据/机制 evidence/diagram）。\n'
            '- 不看任何方向牌，按你对本次内容和听众的最佳判断做到成品级完成度，不是线框。\n'
            '- 核心视觉对象使用第 2 步单独打磨好的真实图/SVG/表，严禁编造假数据。\n'
            '做好后再运行本脚本（文件名不同时传 --own）。',
            file=sys.stderr,
        )
        return 2

    cards, hues = parse_directions(args.directions.read_text(encoding='utf-8'))
    if not cards:
        print(f'No direction cards found in {args.directions}', file=sys.stderr)
        return 1

    excluded = {s.strip().zfill(2) for s in args.exclude.split(',') if s.strip()} | set(info['drawn'])
    fit = [c for c in cards if info['scene'] not in c['unfit']]
    pool = [c for c in fit if c['id'] not in excluded]
    if not pool:
        print(f'适合场景 {info["scene"]} 且尚未抽过的方向牌已用完。', file=sys.stderr)
        return 1

    def compatible_hues(selected_card):
        banned = set(selected_card.get('unfit_hues') or ())
        if not banned:
            return hues
        filtered = [h for h in hues if h.split('：')[0].split(':')[0].strip() not in banned]
        return filtered or hues

    if args.seed is not None:
        import random
        rng = random.Random(args.seed)
        card = pool[rng.randrange(len(pool))]
        hue_pool = compatible_hues(card)
        hue = hue_pool[rng.randrange(len(hue_pool))] if hue_pool else ''
    else:
        card = pool[secrets.randbelow(len(pool))]
        hue_pool = compatible_hues(card)
        hue = hue_pool[secrets.randbelow(len(hue_pool))] if hue_pool else ''

    hue_short = hue.split('：')[0] if hue else ''
    record = f'\n抽牌：B={card["id"]} {card["name"]}' + (f'（{hue_short}）' if hue_short else '') + '\n'
    with args.brief.open('a', encoding='utf-8') as fh:
        fh.write(record)

    cmp_a = own.name if own.suffix.lower() in ('.html', '.pptx') else 'pilot-a.pptx'
    cmp_b = f'pilot-b{Path(cmp_a).suffix}'
    print(
        f'命题：{info["thesis"]}\n'
        f'核心对象：{info["core_objects"]}\n'
        f'关键取舍：{info["tradeoff"]}\n'
        f'场景 {info["scene"]}：适用牌 {len(fit)} 张，全副 {len(cards)} 张。\n\n'
        f'=== 抽中方向牌 B · {card["id"]} {card["name"]} ===\n'
        + (f'主色起点：{hue}\n' if hue else '')
        + f'{card["body"]}\n\n'
        '请按这张牌另做代表双页 Pilot-B（pilot-b.html 或 pilot-b.pptx）：\n'
        '- 同样的 2 页代表页、同样的真实数据与核心对象，完成度与 Pilot-A 一样高；不要在 A 上敷衍改色，另起文件认真做。\n'
        '- 牌面写明的字体分工、尺度跳跃、色面纪律和禁用项都要在画面上兑现；但绝不牺牲学术证据与关键限定条件。\n'
        '- 主色起点指主面积或主强调色所在色相带；明度与饱和度按严肃知识汇报的投影可读性克制调配。\n'
        '- 牌只是起点：如果选中 B 铺开全稿，某页按牌的画法显得挤或讲不清，那一页按内容和模态改。\n\n'
        f'做完后运行对比：python <skill>/scripts/compare_pilots.py {cmp_a} {cmp_b} --brief {args.brief.name} --out-dir qa/compare\n'
        f'抽牌记录已写入 {args.brief}。'
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
