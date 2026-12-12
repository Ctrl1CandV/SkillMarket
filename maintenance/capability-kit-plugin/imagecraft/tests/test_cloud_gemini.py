"""Gemini backend regression tests. The fake CLI is the only child process."""
from contextlib import redirect_stderr, redirect_stdout
import hashlib
from importlib import import_module
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "plugins/capability-kit-plugin/skills/imagecraft/scripts"))
cloud = import_module("cloud_gemini")


class GeminiTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.output = self.root / "job name"
        self.prompt = "旧书桌上的陶杯\n以晨光照亮。"
        self.prompt_file = self.root / "prompt.txt"
        self.prompt_file.write_text(self.prompt, encoding="utf-8-sig")
        self.log = self.root / "cli.jsonl"
        self.command = [sys.executable, "-B", str(Path(__file__).with_name("fake_gemini_api.py"))]

    def invoke(self, *extra, approve=True, mode="success"):
        args = ["--prompt-file", str(self.prompt_file), "--output", str(self.output), *extra]
        if approve:
            args.append("--approve-cloud")
        env = {"IMAGECRAFT_FAKE_GEMINI_LOG": str(self.log), "IMAGECRAFT_FAKE_GEMINI_MODE": mode}
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()) as out, redirect_stderr(io.StringIO()) as err:
            code = cloud.main(args, command=self.command)
        self.assertNotIn("sk-private-fake-token", out.getvalue() + err.getvalue())
        return code, out.getvalue(), err.getvalue()

    def read_job(self):
        text = (self.output / "job.json").read_text(encoding="utf-8")
        self.assertNotIn("sk-private-fake-token", text)
        self.assertNotIn(self.prompt.splitlines()[0], text)
        return json.loads(text)

    def test_generates_and_receipts_dimensions_hash_and_model(self):
        refs = [self.root / "ref 一.png", self.root / "ref two.jpg"]
        for ref in refs:
            ref.touch()
        code, stdout, stderr = self.invoke("--aspect-ratio", "16:9", "--image-size", "2K",
                                            "--reference", str(refs[0]), "--reference", str(refs[1]))
        self.assertEqual((code, stderr), (0, ""))
        job = self.read_job()
        self.assertEqual(json.loads(stdout), job)
        self.assertEqual(job["backend"], "official-gemini-api")
        self.assertEqual(job["client_version"], "gemini-api 0.5.1")
        self.assertEqual(job["image_model"], "gemini-test-image")
        self.assertEqual(job["state"], "downloaded")
        self.assertTrue(job["submitted_at"])
        self.assertEqual(job["prompt_sha256"], hashlib.sha256(self.prompt.encode()).hexdigest())
        image = (self.output / "image.png").read_bytes()
        self.assertEqual(job["artifact"], {"file": "image.png", "width": 2, "height": 1, "bytes": len(image),
                                           "sha256": hashlib.sha256(image).hexdigest(), "format": "PNG"})
        self.assertEqual(job["retrieval"]["visual_review"], "required")
        call = json.loads(self.log.read_text(encoding="utf-8"))
        self.assertEqual(call["prompt"], self.prompt)
        args = call["args"]
        self.assertNotIn(self.prompt, args)
        self.assertIn("--aspect-ratio=16:9", args)
        self.assertEqual(args[args.index("--image-size") + 1], "2K")
        self.assertEqual([args[i + 1] for i, value in enumerate(args) if value == "-i"], [str(p) for p in refs])

    def test_cli_exit_codes_are_explained_without_raw_diagnostics(self):
        for index, explanation in [(1, "检查网络"), (2, "image --help"), (3, "references/gemini-setup.md")]:
            with self.subTest(index=index):
                self.output = self.root / f"job-{index}"
                code, _, err = self.invoke(mode=str(index))
                self.assertEqual(code, index)
                self.assertIn(explanation, err)
                job = self.read_job()
                self.assertIn(explanation, job["error"])
                self.assertEqual(job["cli_exit_code"], index)
                self.assertNotIn("artifact", job)
        self.assertEqual(len(self.log.read_text(encoding="utf-8").splitlines()), 3)

    def test_refuses_existing_output_even_for_preview(self):
        self.output.mkdir()
        existing = self.output / "keep.txt"
        existing.write_text("keep", encoding="utf-8")
        for extra in ((), ("--dry-run",)):
            with self.subTest(extra=extra):
                self.assertEqual(self.invoke(*extra)[0], 2)
        self.assertEqual(list(self.output.iterdir()), [existing])
        self.assertFalse(self.log.exists())

    def test_refuses_missing_approval(self):
        for extra in ((), ("--dry-run",)):
            with self.subTest(extra=extra):
                self.assertIn("--approve-cloud", self.invoke(*extra, approve=False)[2])
        self.assertFalse(self.output.exists())
        self.assertFalse(self.log.exists())

    def test_dry_run_relays_preview_without_job_or_artifact(self):
        code, out, err = self.invoke("--dry-run")
        self.assertEqual((code, err), (0, ""))
        self.assertTrue(json.loads(out)["dry_run"])
        self.assertEqual(json.loads(out)["headers"]["x-goog-api-key"], "[redacted]")
        self.assertTrue(json.loads(self.log.read_text(encoding="utf-8"))["dry_run"])
        self.assertFalse(self.output.exists())

    def test_missing_model_is_not_inferred_from_defaults(self):
        self.assertEqual(self.invoke(mode="no-model")[0], 0)
        self.assertEqual(self.read_job()["image_model"], "未提供")

    def test_cli_success_without_image_is_not_success(self):
        self.assertEqual(self.invoke(mode="no-file")[0], 1)
        self.assertEqual(self.read_job()["state"], "no_verified_image")

    def test_reads_jpeg_dimensions_from_frame_not_exif(self):
        path = self.root / "frame.jpg"
        path.write_bytes(bytes.fromhex("ffd8 ffe1 0006 11223344 ffc2 000b 08 0100 0200 01 011100 ffd9"))
        self.assertEqual(cloud.image_header(path), ("JPEG", 512, 256))

    def test_shared_key_is_only_passed_to_default_image_cli(self):
        first, second = 'AIza' + 'a' * 35, 'AQ.' + 'b' * 35
        shared = self.root / '.config/gemini-api/.env'
        shared.parent.mkdir(parents=True)
        shared.write_text(f'GEMINI_API_KEY1={first}\nGEMINI_API_KEY2={second}')
        exe = self.root / ('Programs/gemini-api/gemini-api.exe' if os.name == 'nt' else '.local/bin/gemini-api')
        exe.parent.mkdir(parents=True)
        exe.touch(mode=0o700)
        args = ['--prompt-file', str(self.prompt_file), '--output', str(self.output), '--approve-cloud', '--dry-run']
        with patch.object(Path, 'home', return_value=self.root), \
                patch.dict(os.environ, {'LOCALAPPDATA': str(self.root), 'PATH': ''}, clear=True), \
                patch.object(cloud.subprocess, 'run') as run, redirect_stdout(io.StringIO()) as out, \
                redirect_stderr(io.StringIO()) as err:
            run.return_value.returncode = 0
            run.return_value.stdout = b'{}'
            for options, expected in [([], first), (['--key-index', '2'], second)]:
                self.assertEqual(cloud.main(args + options), 0)
                self.assertEqual(run.call_args[0][0][0], str(exe))
                self.assertEqual(run.call_args[1]['env']['GEMINI_API_KEY'], expected)
                self.assertNotIn('GEMINI_API_KEY', os.environ)
            run.reset_mock()
            self.assertEqual(cloud.main(args + ['--key-index', '3']), 2)
            self.assertEqual(cloud.main(args + ['--key-index', '2'], command=self.command), 2)
            run.assert_not_called()
            self.assertEqual(cloud.main(args, command=self.command), 0)
            self.assertIsNone(run.call_args[1]['env'])
            for value in (first, second):
                self.assertNotIn(value, out.getvalue() + err.getvalue())

    def test_executable_override_precedes_environment_and_path(self):
        with patch.dict(os.environ, {"GEMINI_API": "env-gemini"}), patch.object(cloud.shutil, "which", return_value=sys.executable) as which:
            cloud.cli_command("explicit-gemini")
            which.assert_called_once_with("explicit-gemini")
            which.reset_mock()
            cloud.cli_command(None)
            which.assert_called_once_with("env-gemini")
        with patch.dict(os.environ, {"GEMINI_API": ""}), patch.object(cloud.shutil, "which", return_value=sys.executable) as which:
            cloud.cli_command(None)
            which.assert_called_once_with("gemini-api")


if __name__ == "__main__":
    unittest.main()
