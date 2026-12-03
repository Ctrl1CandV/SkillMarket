"""检查技能正文。可选参数为技能目录；无参数时从仓库内定位。"""
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


DEFAULT = Path(__file__).resolve().parents[3] / 'de-ai-flavor'
BANNED = (
    '连资格都没有', '习惯每天扫地', '第 12 页', '47 个模块', '20%',
    '拧杯→点头→擦桌→办手续', 'v3.1 新增、三栏布局', '37°C', '冷淡白描',
    '动作录像机', '一票否决区', '金句中毒', '金句限流', '2026 金句表演腔',
    '连接词拐杖', '节拍器节奏', '微闭环', '播音员腔', '热 AI', '冷 AI',
    '动刀', '快剪', '压透', '砸进去', '写一条、配一坑', '3 秒扫',
    '严禁', '绝不', '一律', '杜绝', '务必',
)
FENCE = re.compile(r'^ {0,3}(`{3,}|~{3,})(.*)$')
# 当前正文用 Markdown 行内链接。也接受图片、引用定义及尖括号包住的路径。
DEST = r'(?:<([^>]+)>|((?:[^()\s]|\([^()\s]*\))+))'
LINK = re.compile(r'\]\(\s*' + DEST + r'|^ {0,3}\[[^\]]+\]:\s*' + DEST)
BOLD = re.compile(r'(\*\*|__)(?=\S)(.+?)(?<=\S)\1', re.S)
RULES = (
    (r'——', '破折号'), (r'不是[^。！？!?；;]*?而是|而非|与其说', '对称句式'),
    (r'(?:^|(?<=[。！？!?；;\n]))[”」]?\s*[“「]?\s*(综上|总之|可见)[^。！？!?]*[。！？!?]?[”」]?\s*\Z', '总结式收尾'),
)


def prose(lines):
    """忽略代码示例，保留行号。"""
    fence = ''
    for n, line in enumerate(lines, 1):
        match = FENCE.match(line)
        if fence:
            if re.fullmatch(re.escape(fence[0]) + '{' + str(len(fence)) + ',}', line.strip()):
                fence = ''
        elif match:
            fence = match[1]
        else:
            yield n, re.sub(r'(`+).*?\1', '', line)


def drafts(lines):
    errors, seen, heading = [], [], ''
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if re.match(r'^## 例\s*\d+', line):
            heading = line[3:]
        if not re.fullmatch(r'改后稿[：:]?', line):
            i += 1
            continue
        label = f'examples.md:{i + 1} {heading or "缺少例号"}'
        i += 1
        while i < len(lines) and not lines[i].strip():
            i += 1
        match = FENCE.match(lines[i]) if i < len(lines) else None
        if not match:
            errors.append(f'{label}：改后稿缺少代码块')
            continue
        start = i + 1
        i = start
        while i < len(lines) and not re.fullmatch(match[1][0] + '{' + str(len(match[1])) + ',}', lines[i].strip()):
            i += 1
        text = '\n'.join(lines[start:i])
        if not text.strip() or i == len(lines):
            errors.append(f'{label}：代码块为空或未闭合')
        for pattern, reason in RULES:
            for hit in re.finditer(pattern, text):
                pos = hit.start(1) if hit.lastindex else hit.start()
                n = start + 1 + text.count('\n', 0, pos)
                errors.append(f'examples.md:{n} {heading}：{reason}')
        seen.append(heading.split('：')[0].replace(' ', ''))
        i += 1
    expected = [f'例{n}' for n in range(1, 10)] + ['例9']
    # 第九例有两份独立材料；还允许可选的第十例。
    if seen != expected and seen != expected + ['例10']:
        errors.append(f'examples.md：改后稿编号或数量不符，读到 {seen}')
    return errors, len(seen)


def check(root):
    passed = True

    def result(title, errors, detail=''):
        nonlocal passed
        print(f'[{"失败" if errors else "通过"}] {title}' + (f'：{detail}' if detail else ''))
        for error in errors:
            print(f'  {error}')
        passed &= not errors

    files = {p.relative_to(root).as_posix(): p.read_text(encoding='utf-8-sig').splitlines()
             for p in sorted(root.rglob('*.md'))}
    needed = {'SKILL.md', 'references/genres.md', 'references/examples.md',
              'references/revision-and-diagnosis.md'}
    result('文件结构', sorted(needed - files.keys()) + sorted(files.keys() - needed), f'{len(files)} 个 Markdown 文件')
    for title, terms in [('禁用例句、用词', BANNED), ('旧技能名和旧文件名', ('write-with-judgment', 'exemplars.md'))]:
        errors = [f'{path}:{n} {term}' for path, lines in files.items()
                  for n, line in enumerate(lines, 1) for term in terms if term in line]
        result(title, errors)
    skill = files.get('SKILL.md', [])
    examples = files.get('references/examples.md', [])
    header = skill[1:skill.index('---', 1)] if skill[:1] == ['---'] and '---' in skill[1:] else []
    description = next((s.removeprefix('description: ') for s in header if s.startswith('description: ')), '')
    valid = ('name: de-ai-flavor' in header and 'metadata:\n  version: "4.0.0"' in '\n'.join(header)
             and 0 < len(description) <= 200)
    result('名称、版本、描述长度', [] if valid else ['请核对 SKILL.md 文件头'], f'描述 {len(description)} 字符')
    for name, lines, low, high in [('SKILL.md', skill, 80, 120), ('examples.md', examples, 150, 230)]:
        result(f'{name} 行数', [] if low <= len(lines) <= high else [f'需要 {low} 至 {high} 行'], str(len(lines)))
    bold = len(BOLD.findall('\n'.join(line for _, line in prose(skill))))
    result('SKILL.md 粗体', ['超过 6 处'] if bold > 6 else [], f'{bold} 处')
    errors, count = [], 0
    for path, lines in files.items():
        for n, line in prose(lines):
            for hit in LINK.finditer(line):
                url = urlsplit(next(value for value in hit.groups() if value is not None))
                if url.scheme or url.netloc or not url.path:
                    continue
                count += 1
                if not (root / path).parent.joinpath(unquote(url.path)).is_file():
                    errors.append(f'{path}:{n} 找不到 {url.path}')
    result('相对文件链接', errors, f'{count} 处')
    errors, count = drafts(examples)
    result('改后稿代码块及句式', errors, f'{count} 块')
    return 0 if passed else 1


if __name__ == '__main__':
    sys.exit(check(Path(sys.argv[1]) if len(sys.argv) == 2 else DEFAULT))
