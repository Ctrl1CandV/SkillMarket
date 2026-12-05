"""在仓库根目录运行 python -B maintenance/retired/course-production/check_video_cues.py。"""
import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[3]
SKILL = Path(__file__).resolve().parent / "skill"
sys.path.insert(0, str(ROOT / "video-craft" / "kit"))
from narrate import lint_cues, read_cues


class VideoCuesTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name) / "本次 工作"
        self.manuscript = Path(temp.name) / "试讲.md"

    def parse(self, manuscript, work, *options, expected=0):
        run = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", str(SKILL / "scripts/parse_lecture.py"),
             str(manuscript), str(work), *options],
            capture_output=True, encoding="utf-8",
        )
        self.assertEqual(run.returncode, expected, run.stdout + run.stderr)
        return run.stderr

    def accepted_cues(self):
        cues, is_spot = read_cues(self.work / "cues.json")
        self.assertFalse(is_spot)
        self.assertEqual(lint_cues(cues, is_spot, SimpleNamespace(style="lesson", language="zh")), [])
        return cues

    def test_bundled_example_and_default_outputs(self):
        example = SKILL / "assets/worked-example.md"
        plain = self.work.parent / "旧入口"
        self.parse(example, plain)
        self.assertEqual({p.name for p in plain.iterdir()}, {"script.json", "口播核对.txt"})
        self.parse(example, self.work, "--video-cues")
        for original in plain.iterdir():
            self.assertEqual(original.read_bytes(), (self.work / original.name).read_bytes())
        self.assertEqual(list(self.accepted_cues()), ["s1_00", "s2_00"])

    def test_actions_and_silent_sections(self):
        self.manuscript.write_text(
            "## P1 自由落体\n\n【PPT动画·1击】\n\n先约定向上为正。\n\n"
            "【点击】按向上的正方向记录，加速度为−9.81 m/s²【划：−9.81 m/s²】。\n\n【停顿2秒】\n\n"
            "## P2 教师备查（不口播）\n\n这段不念。\n\n"
            "## P3 变式\n\n如果把正方向翻过来，球的加速度指向哪里？\n", encoding="utf-8",
        )
        self.parse(self.manuscript, self.work, "--video-cues")
        cues = self.accepted_cues()
        self.assertEqual(list(cues), ["s1_00", "s1_01", "s3_00"])
        self.assertEqual(cues["s1_01"], "按向上的正方向记录，加速度为负九点八一米每二次方秒。")
        step = json.loads((self.work / "script.json").read_text(encoding="utf-8"))["slides"][0]["steps"][1]
        self.assertTrue(step["click"])
        self.assertEqual((step["ann"][0]["find"], step["pause"]), ("−9.81 m/s²", 2))

    def test_rejected_inputs(self):
        self.manuscript.write_text("## P1 教师笔记（不口播）\n\n结论留待讨论。", encoding="utf-8")
        self.assertIn("没有可供配音", self.parse(self.manuscript, self.work, "--video-cues", expected=1))
        self.assertFalse(self.work.exists())
        self.work.mkdir()
        marker = self.work / "cues.json"
        marker.write_bytes(b"preserve")
        self.assertIn("新建或空", self.parse(self.manuscript, self.work, "--video-cues", expected=1))
        self.assertEqual(marker.read_bytes(), b"preserve")


if __name__ == "__main__":
    unittest.main()
