"""texgen.py - procedural, tileable PBR maps shared by both render routes (Three.js and Cycles read the same PNGs).

    python texgen.py <out-dir> [names...]

All noise is synthesised in the frequency domain, so every map tiles seamlessly.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

N = 2048
rng = np.random.default_rng(7)

def spectral(beta, n=N, lo=1.0, hi=None, aniso=(1.0, 1.0), seed=None):
    g = np.random.default_rng(seed) if seed is not None else rng
    w = g.standard_normal((n, n))
    fy = np.fft.fftfreq(n)[:, None] * n * aniso[1]
    fx = np.fft.fftfreq(n)[None, :] * n * aniso[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = 1.0 / f ** beta
    amp[f < lo] = 0.0
    if hi:
        amp *= np.exp(-(f / hi) ** 2)
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * amp))
    out -= out.mean()
    return out / (out.std() + 1e-9)

def save(path, arr, mode="L"):
    a = np.clip(arr, 0, 1)
    if mode == "L":
        Image.fromarray((a * 255 + 0.5).astype(np.uint8), "L").save(path)
    else:
        Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGB").save(path)

def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    nx, ny, nz = -gx, gy, np.ones_like(h)  # OpenGL convention (+Y up in tangent space; image rows go down)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, nz / l * 0.5 + 0.5], -1)

def stone(out):
    mott = spectral(1.6, lo=2, seed=1)
    grain = spectral(0.2, lo=40, seed=2)
    specks = (spectral(0.0, lo=200, seed=3) > 2.6).astype(float)
    alb = 0.88 + 0.025 * mott + 0.03 * grain + 0.09 * specks
    save(out / "stone_albedo.png", np.stack([alb * 0.995, alb, alb * 1.01], -1), "RGB")
    save(out / "stone_rough.png", 0.82 + 0.035 * mott + 0.05 * grain)
    h = 0.6 * spectral(0.6, lo=60, hi=500, seed=4) + 0.4 * spectral(1.2, lo=8, seed=5)
    save(out / "stone_normal.png", normal_from_height(h, 0.035), "RGB")

def brushed(out):
    streak = spectral(1.0, lo=2, aniso=(18.0, 1.0), seed=11)  # long along x
    fine = spectral(0.3, lo=80, aniso=(12.0, 1.0), seed=12)
    save(out / "brushed_rough.png", 0.82 + 0.08 * streak + 0.06 * fine)
    h = 0.7 * fine + 0.3 * streak
    save(out / "brushed_normal.png", normal_from_height(h, 0.02), "RGB")

def smudge(out):
    blobs = spectral(2.2, lo=3, seed=21)
    mask = np.clip((blobs - 0.6) * 0.9, 0, 1)
    swirl = spectral(0.8, lo=60, hi=400, seed=22)
    r = 0.18 + 0.55 * mask * (0.7 + 0.3 * swirl)  # x roughness 0.25 -> 0.045 clean, up to ~0.18 on smudges
    save(out / "smudge_rough.png", r)

def wood(out):
    # flat-sawn oak-ish: rings along y bent by low-frequency noise, pores as fine dark streaks along x
    yy, xx = np.mgrid[0:N, 0:N] / N
    warp = spectral(1.8, lo=1, seed=31) * 0.03 + spectral(1.2, lo=4, seed=32) * 0.006
    rings = np.sin((yy + warp) * 2 * np.pi * 26)
    ring = 0.5 + 0.5 * np.sign(rings) * np.abs(rings) ** 0.6
    pores = spectral(0.4, lo=120, aniso=(14.0, 1.0), seed=33)
    fib = spectral(0.9, lo=8, aniso=(10.0, 1.0), seed=34)
    tone = 0.80 + 0.10 * ring + 0.05 * fib - 0.06 * np.clip(pores - 0.8, 0, 3)
    base = np.array([0.62, 0.43, 0.29])  # multiplied with material colour (white) -> warm oak
    save(out / "wood_albedo.png", tone[..., None] * base[None, None, :] / base.max(), "RGB")
    save(out / "wood_rough.png", 0.72 + 0.10 * ring + 0.12 * np.clip(pores - 0.5, 0, 2))
    h = 0.5 * ring + 0.4 * fib - 0.6 * np.clip(pores - 0.8, 0, 3)
    save(out / "wood_normal.png", normal_from_height(h, 0.05), "RGB")

def plaster(out):
    h = 0.55 * spectral(1.1, lo=6, hi=700, seed=41) + 0.45 * spectral(0.5, lo=60, hi=500, seed=42)
    save(out / "plaster_normal.png", normal_from_height(h, 0.06), "RGB")
    save(out / "plaster_rough.png", 0.88 + 0.06 * spectral(1.5, lo=3, seed=43))

def pages(out):
    # book page block: dense paper lines along x
    yy = np.arange(N)[:, None] / N
    lines = 0.5 + 0.5 * np.sin(yy * 2 * np.pi * 380 + spectral(1.6, lo=2, seed=51) * 0.6)
    var = spectral(0.8, lo=20, aniso=(6.0, 1.0), seed=52)
    tone = 0.90 + 0.05 * lines + 0.03 * var
    save(out / "pages_albedo.png", np.stack([tone, tone * 0.975, tone * 0.93], -1), "RGB")

MAKERS = {"stone": stone, "brushed": brushed, "smudge": smudge, "wood": wood, "plaster": plaster, "pages": pages}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or MAKERS:
        MAKERS[name](out)
        print("made", name)
