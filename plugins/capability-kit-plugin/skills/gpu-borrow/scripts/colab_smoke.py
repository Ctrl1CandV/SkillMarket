"""Smoke test that runs ON the Colab VM (via `colab run`), not locally.

Put `--` before the script path: `colab run` otherwise parses options that
follow the script itself, and its own `--gpu` takes a value.

    colab run --timeout 240 -- colab_smoke.py                                # CPU runtime
    colab run --timeout 240 --gpu T4 -- colab_smoke.py --require-gpu         # also require a GPU
    colab run --timeout 240 --gpu T4 -- colab_smoke.py --expect T4           # require a GPU model
"""
import argparse
import platform
import subprocess

ap = argparse.ArgumentParser()
ap.add_argument("--require-gpu", "--gpu", dest="require_gpu", action="store_true",
                help="fail unless nvidia-smi lists a GPU (--gpu is an old alias)")
ap.add_argument("--expect", help="GPU name fragment that must appear, e.g. T4 or A100")
args = ap.parse_args()

assert platform.system() == "Linux", "This probe must run on the Colab Linux runtime."
value = sum(i * i for i in range(10))
assert value == 285
print(f"COLAB_SMOKE_OK os={platform.system()} python={platform.python_version()}", flush=True)

if args.require_gpu or args.expect:
    out = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                         check=True, capture_output=True, text=True, timeout=20).stdout.strip()
    assert out, "nvidia-smi returned no GPU"
    if args.expect:
        assert args.expect.lower() in out.lower(), f"expected {args.expect}, got: {out}"
    print(f"COLAB_GPU_OK devices={out}", flush=True)
