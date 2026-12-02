"""Smoke test that runs ON the Colab VM (via `colab run`), not locally.

    colab run --timeout 240 colab_smoke.py                 # CPU runtime
    colab run --timeout 240 --gpu T4 colab_smoke.py --gpu  # also require a GPU
    ... --gpu --expect A100                                # require a GPU model
"""
import argparse
import platform
import subprocess

ap = argparse.ArgumentParser()
ap.add_argument("--gpu", action="store_true", help="fail unless nvidia-smi lists a GPU")
ap.add_argument("--expect", help="GPU name fragment that must appear, e.g. T4 or A100")
args = ap.parse_args()

assert platform.system() == "Linux", "This probe must run on the Colab Linux runtime."
value = sum(i * i for i in range(10))
assert value == 285
print(f"COLAB_SMOKE_OK os={platform.system()} python={platform.python_version()}", flush=True)

if args.gpu or args.expect:
    out = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                         check=True, capture_output=True, text=True, timeout=20).stdout.strip()
    assert out, "nvidia-smi returned no GPU"
    if args.expect:
        assert args.expect.lower() in out.lower(), f"expected {args.expect}, got: {out}"
    print(f"COLAB_GPU_OK devices={out}", flush=True)
