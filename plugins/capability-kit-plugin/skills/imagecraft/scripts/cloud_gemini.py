#!/usr/bin/env python3
"""Generate one authorized image through the official Gemini CLI."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import struct
import subprocess
import sys

from ic.common import Error, atomic_json, emit, job_path, now, sha256

UNKNOWN = "未提供"
SETUP = "`capability-route` 技能（和本技能同在插件的 `skills/` 目录下）的 `references/gemini-setup.md`"
CLI_ERRORS = {
    1: "Gemini 请求失败。检查网络、限流、额度和账单；如果已经发起请求，不要自动重交。",
    2: "Gemini CLI 拒绝了参数。检查 `gemini-api image --help`、画幅、尺寸和参考图。",
    3: f"Gemini 认证或授权失败。请用户按 {SETUP} 检查配置和权限。",
}
TIMEOUT_SECONDS = 600


def parser():
    p = argparse.ArgumentParser(description="Generate one image with the official Gemini CLI; no automatic retries.")
    p.add_argument("--prompt-file", type=Path, required=True, help="UTF-8 prompt file")
    p.add_argument("--output", type=Path, required=True, help="New job directory, relative to the project or absolute")
    p.add_argument("--approve-cloud", action="store_true", help="Required; confirms approval for this prompt and these references")
    p.add_argument("--gemini-api", help="Gemini CLI executable (default: GEMINI_API or gemini-api on PATH)")
    p.add_argument("--key-index", type=int, help="Select GEMINI_API_KEYn from the shared capability-route file")
    p.add_argument("--aspect-ratio", help="Gemini image aspect ratio, e.g. 16:9")
    p.add_argument("--image-size", choices=("512", "1K", "2K", "4K"))
    p.add_argument("--reference", action="append", type=Path, default=[], help="Local reference image; repeat for each file")
    p.add_argument("--dry-run", action="store_true", help="Show the CLI request preview; do not upload or create a job directory")
    return p


def cli_command(value: str | None) -> list[str]:
    executable = shutil.which(value or os.environ.get("GEMINI_API") or "gemini-api")
    if not executable or (os.name == "nt" and Path(executable).suffix.lower() != ".exe"):
        raise Error(f"找不到 Gemini CLI。请用 --gemini-api 指定可执行文件，或参见 {SETUP}。")
    return [str(Path(executable).resolve())]


def request_cli(args, command):
    # Never forward a shared key to a custom executable or a test double.
    custom = command or args.gemini_api or os.environ.get("GEMINI_API")
    helper = Path(__file__).resolve().parents[2] / "capability-route/scripts/gemini_env.py"
    if not custom and helper.is_file() and (args.key_index is not None or not os.getenv("GEMINI_API_KEY")):
        shared = runpy.run_path(str(helper))
        path = shared["global_file"]()
        if path.is_file() or args.key_index is not None:
            exe = shared["gemini_exe"]()
            if not exe:
                raise Error(f"未找到默认 Gemini CLI。见 {SETUP}。")
            try:
                return [exe], shared["key_environment"](path, args.key_index)
            except (ValueError, OSError):
                raise Error(f"无法加载全局 Gemini key，请检查文件和编号。见 {SETUP}。") from None
    if args.key_index is not None:
        raise Error("--key-index 需要同插件的 capability-route 和默认 Gemini CLI，不支持自定义命令。")
    return command or cli_command(args.gemini_api), None


def invoke(command, *, prompt=None, timeout=TIMEOUT_SECONDS, env=None):
    # Binary stdin preserves the exact UTF-8 bytes hashed in the receipt on Windows too.
    return subprocess.run(command, input=prompt, capture_output=True, timeout=timeout, env=env)


def cli_version(command) -> str:
    try:
        response = invoke(command + ["--version"], timeout=15)
    except (OSError, subprocess.SubprocessError):
        return UNKNOWN
    version = re.search(r"(?m)^gemini-api [vV]?\d[\w.+-]*\s*$", response.stdout.decode("utf-8", "replace"))
    return version[0].strip() if version and not response.returncode else UNKNOWN


def cli_model(stdout: bytes) -> str:
    try:
        obj = json.loads(stdout)
    except ValueError:
        return UNKNOWN
    if isinstance(obj, dict):
        for item in (obj, obj.get("interaction"), obj.get("response")):
            if isinstance(item, dict):
                for key in ("modelVersion", "model_version", "model"):
                    model = item.get(key)
                    if isinstance(model, str) and re.fullmatch(r"(?:models/)?[A-Za-z][A-Za-z0-9_.-]{0,127}", model):
                        return model
    return UNKNOWN


def image_header(path: Path) -> tuple[str, int, int]:
    """Read PNG/JPEG dimensions without decoding pixels or depending on Pillow."""
    with path.open("rb") as stream:
        header = stream.read(24)
        if header.startswith(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR") and len(header) == 24:
            width, height = struct.unpack(">II", header[16:24])
            if width and height:
                return "PNG", width, height
        elif header.startswith(b"\xff\xd8"):
            stream.seek(2)
            for _ in range(1024):
                if stream.read(1) != b"\xff":
                    break
                marker = stream.read(1)
                while marker == b"\xff":
                    marker = stream.read(1)
                if not marker or marker in (b"\xda", b"\xd9"):
                    break
                length = int.from_bytes(stream.read(2), "big")
                if length < 2:
                    break
                if marker[0] in {0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf}:
                    frame = stream.read(5) if length >= 8 else b""
                    if len(frame) == 5:
                        height, width = struct.unpack(">HH", frame[1:])
                        if width and height:
                            return "JPEG", width, height
                    break
                stream.seek(length - 2, os.SEEK_CUR)
    raise Error("Gemini CLI 返回的文件没有可识别的 JPEG 或 PNG 尺寸。请检查原任务产物。")


def run(args, command=None) -> int:
    if not args.approve_cloud:
        raise Error("需要显式传 --approve-cloud，确认本次提示词和参考图的上传授权。")
    if args.output.is_symlink():
        raise Error("输出目录必须是全新的，不接受已存在的目录或链接。")
    root = job_path(args.output)
    if root.exists():
        raise Error("输出目录已经存在；不会覆盖或重新提交。")
    if not args.prompt_file.is_file() or args.prompt_file.stat().st_size > 48003:
        raise Error("请提供含 1–12,000 字符的 UTF-8 提示词文件。")
    prompt = args.prompt_file.read_text(encoding="utf-8-sig")
    if not 1 <= len(prompt.strip()) <= 12000:
        raise Error("请提供含 1–12,000 字符的 UTF-8 提示词文件。")
    prompt_bytes = prompt.encode("utf-8")
    references = [p.expanduser().resolve() for p in args.reference]
    if any(not reference.is_file() for reference in references):
        raise Error("--reference 只接受明确指定的本地文件。")
    command, env = request_cli(args, command)
    target = root / "image.jpg"
    request = command + ["image", "--stdin", "--out", str(target), "--output-mime-type", "image/jpeg",
                         "--output-format", "json", "--auto-continue=false"]
    if args.aspect_ratio:
        request += [f"--aspect-ratio={args.aspect_ratio}"]
    if args.image_size:
        request += ["--image-size", args.image_size]
    for reference in references:
        request += ["-i", str(reference)]

    if args.dry_run:
        result = invoke(request + ["--dry-run"], prompt=prompt_bytes, env=env)
        if result.returncode == 0:
            # The official CLI redacts credentials in its preview. Never print raw stderr.
            print(result.stdout.decode("utf-8", "replace"), end="")
            return 0
        note = CLI_ERRORS.get(result.returncode, "Gemini CLI 未能生成请求预览。")
        print(note, file=sys.stderr)
        return result.returncode if result.returncode in CLI_ERRORS else 1

    root.mkdir(parents=True, exist_ok=False)
    receipt = root / "job.json"
    job = {"schema": "imagecraft.cloud-job/1", "backend": "official-gemini-api",
           "created_at": now(), "output": str(root), "prompt_sha256": hashlib.sha256(prompt_bytes).hexdigest(),
           "client_version": cli_version(command), "image_model": UNKNOWN, "submitted_at": now(),
           "state": "unknown", "submission": {"state": "attempted", "attempts": 1}}
    atomic_json(receipt, job)
    code = 1
    try:
        result = invoke(request, prompt=prompt_bytes, env=env)
        job["cli_exit_code"] = result.returncode
        if result.returncode:
            code = result.returncode if result.returncode in CLI_ERRORS else 1
            job["error"] = CLI_ERRORS.get(result.returncode, "Gemini CLI 异常退出。请先检查原任务，不要自动重交。")
            if code in (2, 3):
                job["state"] = "rejected"
        else:
            job["state"] = "no_verified_image"
            job["image_model"] = cli_model(result.stdout)
            if not target.is_file() or target.is_symlink() or target.resolve().parent != root:
                raise Error("Gemini CLI 未在任务目录内写出指定图片。请检查原任务，不要自动重交。")
            image_format, width, height = image_header(target)
            if image_format == "PNG":
                png = target.with_suffix(".png")
                if png.exists() or png.is_symlink():
                    raise Error("任务目录中已存在同名 PNG；不会覆盖。")
                target.rename(png)
                target = png
            job["artifact"] = {"file": target.name, "width": width, "height": height,
                               "bytes": target.stat().st_size, "sha256": sha256(target), "format": image_format}
            job["retrieval"] = {"state": "saved", "visual_review": "required"}
            job["state"], code = "downloaded", 0
    except subprocess.TimeoutExpired:
        job["error"] = "等待 Gemini CLI 超时。提交结果不明，先检查原任务，不要自动重交。"
    except Error as exc:
        job["error"] = str(exc)
    except OSError:
        job["error"] = "未能启动 Gemini CLI 或读取图片。请检查原任务目录和 CLI，不要自动重交。"
    finally:
        job["updated_at"] = now()
        atomic_json(receipt, job)
    if "error" in job:
        print(job["error"], file=sys.stderr)
    emit(job)
    return code


def main(argv=None, *, command=None) -> int:
    args = parser().parse_args(argv)
    try:
        return run(args, command)
    except Error as exc:
        print(exc, file=sys.stderr)
        return 2
    except (OSError, UnicodeError):
        print("无法读取输入、创建任务目录或写入回执；如已存在任务目录，请先检查它。", file=sys.stderr)
        return 2
    except subprocess.TimeoutExpired:
        print("等待 Gemini CLI 预览超时。", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("操作已中断。如已发起请求，先检查原任务，不要自动重交。", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
