#!/usr/bin/env python3
"""Parse and validate deck-brief.md before building pilots or full decks."""
import argparse
import json
from pathlib import Path
import re
import sys

SCENES = ('paper', 'progress', 'defense', 'talk', 'course', 'review')
MODALITIES = ('stage', 'diagram', 'evidence', 'decide')

TEMPLATE = """# 汇报简报：<题目>

场景：
（paper 论文组会 / progress 实验进展 / defense 开题中期答辩 / talk 顶会或技术分享 / course 课程与概念教学 / review 研究与方案评审，只写一个词）
命题：
（一句话。换成另一篇论文、另一组实验或另一个方案就不成立；“清晰、严谨、专业”不是命题）
听众与场合：
（谁在听、熟悉度、时长、现场投影还是屏幕共享、听完要做什么判断或决定）
核心对象：
（整场汇报最关键的 1–3 个视觉主角，及跨页保持一致的名称、色码或定位锚点）
关键取舍：
（最牵制版面的一对目标：先满足哪个，另一个怎么保留，出现什么渲染结果就切换排法）
不做：
（同类汇报常犯、本次坚决不做的 2–3 件事）
代表双页：
（1 页定调/破题 stage + 1 页最密证据或核心机制 evidence/diagram）

页面清单：
- P01 | stage | 本页要建立的核心判断或问题 | 主证据与归属（作者/本组/推断） | 必要限定条件
- P02 | diagram | ...
- P03 | evidence | ...
- P04 | decide | ...
"""

EMPTY_CLICHES = (
    '清晰', '严谨', '专业', '简洁', '美观', '大方', '高级', '有条理', '逻辑清楚',
    '结构清晰', '视觉精美', '重点突出', '学术风格', '干净', '现代',
)


_LINE_PREFIX = r'^[ \t]*(?:(?:>|[-*+])[ \t]+)*'
_FIELD_NAMES = r'(?:场景|命题|听众与场合|核心对象|关键取舍|不做|代表双页|页面清单|抽牌|选择|批评|重做)'
FIELD_KEY_RE = re.compile(
    rf'{_LINE_PREFIX}(?:\*\*{_FIELD_NAMES}\*\*\s*[:：]|\*\*{_FIELD_NAMES}\s*[:：]\*\*|{_FIELD_NAMES}\s*[:：])'
)


def _extract_field(text, key, last=False):
    # Accept plain ("命题：..."), bold key ("- **命题**：..."), and bold key+colon ("- **命题：** ...").
    pattern = re.compile(
        rf'{_LINE_PREFIX}(?:\*\*{re.escape(key)}\*\*\s*[:：]|\*\*{re.escape(key)}\s*[:：]\*\*|{re.escape(key)}\s*[:：])[ \t]*(.*)$',
        re.MULTILINE,
    )
    matches = list(pattern.finditer(text))
    if not matches:
        return ''
    m = matches[-1] if last else matches[0]
    parts = []
    inline = (m.group(1) or '').strip()
    if inline and not (inline.startswith('（') and inline.endswith('）')):
        parts.append(inline)
    # Collect subsequent lines (including multi-line bullet lists) until the next field key or markdown heading.
    tail = text[m.end():].splitlines()
    for line in tail[1:]:
        s = line.strip()
        if not s:
            continue
        if re.match(r'^#{1,6}\s+', s) or FIELD_KEY_RE.match(s):
            break
        if s.startswith('（') and s.endswith('）'):
            continue
        parts.append(s)
    return '\n'.join(parts)


def _real_len(value):
    return len(re.sub(r'[\s\.。…，、；：（）()\[\]\-—]', '', value or ''))


def _parse_slides(text):
    slides = []
    in_section = False
    for line in text.splitlines():
        if re.match(r'^[\s#*>-]*页面清单\s*[:：]?', line):
            in_section = True
            continue
        if in_section and (re.match(r'^#{1,6}\s+', line) or FIELD_KEY_RE.match(line)):
            in_section = False
            continue
        if not in_section:
            continue
        m = re.match(r'^\s*[-*]\s*(.+)$', line)
        if not m:
            continue
        raw = m.group(1).strip()
        parts = [p.strip() for p in re.split(r'[|｜]', raw)]
        if len(parts) < 3:
            slides.append({'raw': raw, 'valid': False, 'error': '需要至少 3 段：页号 | 模态 | 本页判断'})
            continue
        page_id, mod_raw, claim = parts[0], parts[1].lower(), parts[2]
        modality = next((item for item in MODALITIES if re.match(rf'^{item}\b', mod_raw)), '')
        evidence = parts[3] if len(parts) > 3 else ''
        condition = parts[4] if len(parts) > 4 else ''
        if '...' in claim or '…' == claim.strip():
            slides.append({'page': page_id, 'modality': modality, 'claim': claim, 'valid': False, 'error': '仍是占位符'})
            continue
        slides.append({
            'page': page_id,
            'modality': modality,
            'claim': claim,
            'evidence': evidence,
            'condition': condition,
            'valid': bool(modality and _real_len(claim) >= 4),
            'error': None if (modality and _real_len(claim) >= 4) else f'模态需为 {"/".join(MODALITIES)} 且写清本页判断',
        })
    return slides


def _is_cliche_only(thesis):
    cleaned = thesis
    for word in sorted(EMPTY_CLICHES, key=len, reverse=True):
        cleaned = cleaned.replace(word, '')
    cleaned = re.sub(r'(这份|本次|本篇|这个|科研|学术|技术|工作|报告|内容|全面|充分|有效|系统|深入|高质量)', '', cleaned)
    cleaned = re.sub(r'[的、，。；：！？\s与和及且让使更要做到呈现展示汇报PPT幻灯片]', '', cleaned)
    return len(cleaned) < 6


def read_brief(path):
    path = Path(path)
    text = path.read_text(encoding='utf-8')
    scene_raw = _extract_field(text, '场景').strip().strip('`').lower()
    scene = next((s for s in SCENES if re.match(rf'^{s}\b', scene_raw)), '')
    thesis = _extract_field(text, '命题')
    audience = _extract_field(text, '听众与场合')
    core_objects = _extract_field(text, '核心对象')
    tradeoff = _extract_field(text, '关键取舍')
    anti_goals = _extract_field(text, '不做')
    pilots = _extract_field(text, '代表双页')
    choice = _extract_field(text, '选择', last=True)
    critique_text = _extract_field(text, '批评', last=True)
    redo_text = _extract_field(text, '重做', last=True)
    critique = _real_len(critique_text) >= 8
    redo = _real_len(redo_text) >= 8
    drawn = []
    for line in re.findall(rf'{_LINE_PREFIX}(?:\*\*抽牌\*\*\s*[:：]|\*\*抽牌\s*[:：]\*\*|抽牌\s*[:：]).*$', text, re.MULTILINE):
        drawn.extend(re.findall(r'[AB]=(\d{2})', line))
    slides = _parse_slides(text)

    problems = []
    if not scene:
        problems.append(f'“场景：”必须以以下词之一开头：{", ".join(SCENES)}。')
    if _real_len(thesis) < 12:
        problems.append('“命题：”太短或未填写。请写一句换一篇论文/换一组实验就不成立的核心判断。')
    elif _is_cliche_only(thesis):
        problems.append('“命题：”停留在空泛形容词（清晰/严谨/专业等），请改成与本次真实内容绑定的句子。')
    if _real_len(audience) < 6:
        problems.append('“听众与场合：”未写清听众、时长或播放场景。')
    if _real_len(core_objects) < 6:
        problems.append('“核心对象：”未写清整场汇报最关键的 1–3 个视觉主角及其跨页一致性。')
    if _real_len(tradeoff) < 10:
        problems.append('“关键取舍：”未写清互相牵制的一对目标、先保哪个以及切换排法的条件。')
    if _real_len(anti_goals) < 6:
        problems.append('“不做：”未写清本次坚决不做的 2–3 项常见套路。')
    if _real_len(pilots) < 6:
        problems.append('“代表双页：”未写清用于 A/B 选型的 1 页定调页与 1 页最密证据/机制页。')
    valid_slides = [s for s in slides if s['valid']]
    if len(valid_slides) < 3:
        problems.append('“页面清单：”至少需要 3 条有效页面行（格式：- P01 | stage/diagram/evidence/decide | 判断 | 证据归属 | 条件）。')
    invalid_slides = [s for s in slides if not s['valid']]
    if invalid_slides:
        problems.append(f'“页面清单：”存在 {len(invalid_slides)} 条格式不完整或未替换占位符的行。')
    modalities_used = sorted({s['modality'] for s in valid_slides})
    if len(valid_slides) >= 4 and len(modalities_used) < 2:
        problems.append('“页面清单：”全部页面用了同一种视觉模态，整套汇报会节奏扁平；请按页区分 stage/diagram/evidence/decide。')

    return {
        'path': str(path.resolve()),
        'valid': not problems,
        'scene': scene,
        'thesis': thesis,
        'audience': audience,
        'core_objects': core_objects,
        'tradeoff': tradeoff,
        'anti_goals': anti_goals,
        'pilots': pilots,
        'slides': slides,
        'valid_slide_count': len(valid_slides),
        'modalities_used': modalities_used,
        'drawn': drawn,
        'choice': choice,
        'critique': critique_text,
        'redo': redo_text,
        'has_critique': critique,
        'has_redo': redo,
        'problems': problems,
    }


def try_brief(path):
    if not path:
        return None
    try:
        return read_brief(path)
    except OSError:
        return None


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('brief', type=Path, help='Path to deck-brief.md')
    parser.add_argument('--init', action='store_true', help='Write a blank deck-brief.md template if file does not exist')
    args = parser.parse_args()
    if args.init:
        if args.brief.exists():
            print(f'Refusing to overwrite existing brief: {args.brief}', file=sys.stderr)
            return 1
        args.brief.parent.mkdir(parents=True, exist_ok=True)
        args.brief.write_text(TEMPLATE, encoding='utf-8')
        print(json.dumps({'created': str(args.brief.resolve())}, ensure_ascii=False))
        return 0
    if not args.brief.is_file():
        print(f'未找到简报文件：{args.brief}\n\n请先创建并填好 deck-brief.md：\n\n{TEMPLATE}', file=sys.stderr)
        return 2
    info = read_brief(args.brief)
    if not info['valid']:
        print(f'{args.brief} 尚不完整，不能跳过设计简报直接铺开全稿：', file=sys.stderr)
        for item in info['problems']:
            print('  - ' + item, file=sys.stderr)
        print('\n模板参考：\n' + TEMPLATE, file=sys.stderr)
        return 2
    print(json.dumps(info, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
