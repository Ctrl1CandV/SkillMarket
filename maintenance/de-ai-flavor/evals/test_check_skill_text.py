"""用法：python -B test_check_skill_text.py <任务指定的临时目录>。"""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from unittest import TestCase, main

from check_skill_text import DEFAULT, check


class CheckSkillTextTest(TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(dir=SCRATCH)
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / 'skill'
        shutil.copytree(DEFAULT, self.root)

    def result(self):
        with redirect_stdout(StringIO()) as output:
            status = check(self.root)
        return status, output.getvalue()

    def test_published_text_passes(self):
        self.assertEqual(self.result()[0], 0)

    def test_bad_draft_reports_example_and_source_lines(self):
        path = self.root / 'references/examples.md'
        src = path.read_text(encoding='utf-8')
        pos = src.index('\n', src.index('```text', src.index('改后稿：', src.index('## 例 6')))) + 1
        end = src.index('\n```', pos)
        lines = ['状态——暂停。', '不是甲，', '而是乙。', '应为甲而非乙。', '与其说甲。', '总之，结束。']
        path.write_text(src[:pos] + '\n'.join(lines) + src[end:], encoding='utf-8')
        first = src[:pos].count('\n') + 1
        status, out = self.result()
        self.assertEqual(status, 1)
        for offset in (0, 1, 3, 4, 5):
            self.assertIn(f'examples.md:{first + offset} 例 6', out)

    def test_missing_draft_fails(self):
        path = self.root / 'references/examples.md'
        path.write_text(path.read_text(encoding='utf-8').replace('改后稿：', '正文：', 1), encoding='utf-8')
        status, out = self.result()
        self.assertEqual(status, 1)
        self.assertIn('改后稿编号或数量不符', out)

    def test_bad_text_and_link_fail_independently(self):
        with (self.root / 'SKILL.md').open('a', encoding='utf-8') as f:
            f.write('\n严禁 exemplars.md [断链](references/missing.md#section)\n' + '**词** ' * 7 + '\n' * 130)
        status, out = self.result()
        self.assertEqual(status, 1)
        for title in ('禁用例句、用词', '旧技能名和旧文件名', '相对文件链接', 'SKILL.md 行数', 'SKILL.md 粗体'):
            self.assertIn(f'[失败] {title}', out)


if __name__ == '__main__':
    SCRATCH = Path(sys.argv.pop(1))
    SCRATCH.mkdir(parents=True, exist_ok=True)
    main()
