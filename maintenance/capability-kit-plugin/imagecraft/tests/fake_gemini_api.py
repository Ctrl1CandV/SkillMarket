"""Local Gemini CLI fixture. Only writes synthetic data; never uses the network."""
import json
import os
from pathlib import Path
import struct
import sys
import zlib


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)


args = sys.argv[1:]
if args == ["--version"]:
    print("gemini-api 0.5.1\nBuilt: fixture")
    raise SystemExit(0)

assert args[0] == "image" and "--stdin" in args and "--auto-continue=false" in args
assert args[args.index("--output-format") + 1] == "json"
output = Path(args[args.index("--out") + 1])
preview = "--dry-run" in args
prompt = sys.stdin.buffer.read().decode("utf-8")
with open(os.environ["IMAGECRAFT_FAKE_GEMINI_LOG"], "a", encoding="utf-8") as log:
    log.write(json.dumps({"args": args, "prompt": prompt, "dry_run": preview}) + "\n")

mode = os.environ.get("IMAGECRAFT_FAKE_GEMINI_MODE", "success")
if mode in {"1", "2", "3"}:
    print("sk-private-fake-token")
    print("sk-private-fake-token", file=sys.stderr)
    raise SystemExit(int(mode))
if preview:
    print(json.dumps({"dry_run": True, "body": {"model": "gemini-test-image"}, "headers": {"x-goog-api-key": "[redacted]"}}))
    raise SystemExit(0)
if mode != "no-file":
    output.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 2, 1, 8, 2, 0, 0, 0))
                       + chunk(b"IDAT", zlib.compress(b"\0\x20\x30\x40\x50\x60\x70")) + chunk(b"IEND", b""))
response = {"path": str(output)}
if mode != "no-model":
    response["model"] = "gemini-test-image"
print(json.dumps(response))
