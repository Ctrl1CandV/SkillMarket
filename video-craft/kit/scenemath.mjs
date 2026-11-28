// scenemath.mjs — pure math shared by scene3d.js (browser) and scene2blend.mjs (Node), so both routes agree exactly.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Light panel frame: n points from the panel toward its target (the emitting side), x/y span the rectangle.
export function panelBasis(pos, target = [0, 0, 0]) {
  const n = norm(sub(target, pos));
  const up = Math.abs(n[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  const x = norm(cross(up, n));
  const y = cross(n, x);
  return { n, x, y };
}

// Three.js units -> Blender watts for spot lights. Three: white Lambert at 1 m reads I/pi.
// Blender rates a spot as if it were a point light: radiance of white Lambert at 1 m is P / (4 pi^2).
// Calibrated against Cycles: a white Lambert floor under the same spot reads 0.78 (Three.js) vs 0.79 (Cycles).
export const SPOT_W_PER_UNIT = 4 * Math.PI;
