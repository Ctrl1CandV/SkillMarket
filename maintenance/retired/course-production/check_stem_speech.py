"""从仓库根目录运行 python -B maintenance/retired/course-production/check_stem_speech.py。"""
import sys
import unittest
from argparse import Namespace
from pathlib import Path
from tempfile import TemporaryDirectory

SKILL = Path(__file__).resolve().parent / "skill"
sys.path.insert(0, str(SKILL / "scripts"))
from parse_lecture import parse
from speak import speakify


class StemSpeechTest(unittest.TestCase):
    def test_quantity_and_code_readings(self):
        cases = {
            "荷载为6 kN，弯矩为12 kN·m。": "荷载为6千牛，弯矩为12千牛米。",
            "加速度为−9.81 m/s²。": "加速度为负九点八一米每二次方秒。",
            "加速度是 −9.81 m/s²。": "加速度是 负九点八一米每二次方秒。",
            "负载为 -2.50 kN。": "负载为 负二点五零千牛。",
            "  −0.25 ms。": "负零点二五毫秒。",
            "读数： -2 ms。": "读数：负2毫秒。",
            "6 kN - 2.5 kN": "6千牛 减二点五千牛",
            "6kN−2kN": "6千牛减2千牛",
            "$−0.25 N·m$": "负零点二五牛米",
            "延迟为12.050 ms。": "延迟为十二点零五零毫秒。",
            "荷载为120.20 kN。": "荷载为120点二零千牛。",
            "`a[i] = -0.25`": "a i 等于 负0.25",
            "取2 rad/s，延迟为2ms。": "取2弧度每秒，延迟为2毫秒。",
            "`p->next` 与 `a[n - 1]`": "p 的 next 与 a n 减 1",
            "`2 * ms`": "2 乘 ms",
            "`a[i] >= 1 && a[i] <= n`": "a i 大于等于 1 并且 a i 小于等于 n",
            "rank4ms、4ms_count、4 KiB": "rank4ms、4ms_count、4 KiB",
            "6 kN/m、2 kN²、3 kN * m": "6 kN/m、2 kN²、3 kN * m",
        }
        for source, expected in cases.items():
            with self.subTest(source=source):
                self.assertEqual(speakify(source), expected)

    def test_quantity_passes_lesson_narration_lint(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "video-craft" / "kit"))
        from narrate import lint_cues
        source = "向上取正，物体此刻的加速度为−9.81 m/s²，负号表示加速度指向下方。"
        options = Namespace(style="lesson", language="zh")
        self.assertEqual(lint_cues({"加速度": speakify(source)}, False, options), [])

    def test_action_preserves_printed_unit(self):
        with TemporaryDirectory() as scratch:
            manuscript = Path(scratch) / "试讲.md"
            manuscript.write_text("## P1 弯矩\n\n弯矩为12 kN·m【划：12 kN·m】，取正号。", encoding="utf-8")
            slides, warnings = parse(manuscript)
        self.assertEqual(warnings, [])
        step = slides[0]["steps"][0]
        self.assertEqual(step["text"], "弯矩为12千牛米，取正号。")
        self.assertEqual(step["ann"], [{"type": "underline", "find": "12 kN·m", "at_char": len("弯矩为12千牛米")}])

    def test_sensor_lesson(self):
        slides, warnings = parse(SKILL / "assets" / "worked-example.md")
        self.assertEqual(warnings, [])
        steps = [step for slide in slides for step in slide["steps"]]
        self.assertEqual(len(steps), 2)
        self.assertIn("x 大于等于 4", steps[1]["text"])
        self.assertEqual([mark["find"] for step in steps for mark in step["ann"]], ["4〔2〕", "Compare", "x >= 4"])


if __name__ == "__main__":
    unittest.main()
