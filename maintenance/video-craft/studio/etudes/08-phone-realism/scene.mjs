// 08 phone-realism — one scene, two renderers (A: Three.js realtime via kit/scene3d.js, B: Cycles via kit/scene2blend.mjs + cycles_render.py).
// A fictional, brand-neutral phone lying face down on honed stone. Units: metres. Phone length runs along z (top at -z).
const TEX = '../../../../../../VideoCraftLab/assets/tex/';
const HDRI = '../../../../../../VideoCraftLab/assets/hdri/';

export const META = { duration: 8, fps: 60, width: 1920, height: 1080 };
export const POST = { exposure: 1.0, bloom: 0.18, bloomThreshold: 1.6, vignette: 0.22, grain: 0.012 };

export const ENV = {
  hdri: HDRI + 'studio_small_09_2k.hdr', intensity: 0.32, rotation: 2.2, background: '#050506',
  panels: [
    { name: 'TopSoft', pos: [0.12, 0.9, 0.3], target: [0, 0, 0], size: [0.9, 0.42], color: '#ffffff', strength: 4.5 },
    { name: 'SideStrip', pos: [-0.7, 0.22, -0.12], target: [0, 0.004, 0], size: [0.06, 0.9], color: '#eef3ff', strength: 18 },
    { name: 'RimWarm', pos: [0.62, 0.26, -0.58], target: [0, 0.004, 0], size: [0.28, 0.6], color: '#ffe5c6', strength: 6 },
  ],
};

const tiColor = '#b3aea5';
export const MATERIALS = {
  titanium: { color: tiColor, metalness: 1, roughness: 0.34, roughnessMap: TEX + 'brushed_rough.png', normalMap: TEX + 'brushed_normal.png', normalScale: 0.35, uvScale: [28, 28] },
  tiPolished: { color: tiColor, metalness: 1, roughness: 0.1 },
  backGlass: { color: '#a39c90', roughness: 0.46, specularIntensity: 1 },
  plateau: { color: '#a39c90', roughness: 0.25, roughnessMap: TEX + 'smudge_rough.png', uvScale: [22, 22], clearcoat: 1, clearcoatRoughness: 0.03 },
  lensCover: { color: '#ffffff', roughness: 0, transmission: 1, ior: 1.77, thickness: 0.0004, shadowOpacity: 0.2 },
  barrel: { color: '#08080a', roughness: 0.35, three: { envIntensity: 0.12 } }, // A: baked-occlusion stand-in for the deep lens cavity
  element: { color: '#06070a', roughness: 0.04, iridescence: 1, iridescenceIOR: 1.38, filmNm: 330, clearcoat: 1 },
  flash: { color: '#ece2c9', roughness: 0.32 },
  plastic: { color: '#75716a', roughness: 0.55 },
  blackGlass: { color: '#050506', roughness: 0.08, clearcoat: 1 },
  stone: { color: '#4b4b4d', roughness: 0.78, map: TEX + 'stone_albedo.png', roughnessMap: TEX + 'stone_rough.png', normalMap: TEX + 'stone_normal.png', normalScale: 0.7, uvScale: [5, 5] },
};

// ---- phone dimensions
const W = 0.0715, L = 0.1466, T = 0.0082, R = 0.0108;
const FW = 0.0016;                         // frame band seen from the back
const P = 0.0372, PR = 0.0078, PH = 0.0012; // camera plateau
const PX = -W / 2 + 0.0045 + P / 2, PZ = -L / 2 + 0.0045 + P / 2;
const D = 0.0091;                           // lens grid offset
export const PLATEAU = [PX, T + PH, PZ];

function rrShape(THREE, w, h, r, seg = 20) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
function rrPath(THREE, w, h, r) { const s = rrShape(THREE, w, h, r); const p = new THREE.Path(); p.curves = s.curves; return p; }

// Extrude a rounded rectangle "up" (+y) so its outer size stays exactly w x h, spanning y0..y0+depth.
function slab(THREE, w, h, r, depth, bev, y0, { hole = null, seg = 6, curve = 24 } = {}) {
  const shape = rrShape(THREE, w - 2 * bev, h - 2 * bev, Math.max(1e-5, r - bev));
  if (hole) shape.holes.push(rrPath(THREE, hole[0] + 2 * bev, hole[1] + 2 * bev, hole[2] + bev));
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, bev);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

function lathe(THREE, pts, seg = 96) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

export function build(THREE) {
  const nodes = [];
  const add = (name, geometry, material, extra = {}) => nodes.push({ name, parent: 'Phone', geometry, material, ...extra });
  nodes.push({ name: 'Ground', geometry: new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), material: 'stone' });
  nodes.push({ name: 'Phone' });

  // body
  add('Frame', slab(THREE, W, L, R, T, 0.0007, 0, { hole: [W - 2 * FW, L - 2 * FW, R - FW], seg: 8, curve: 32 }), 'titanium');
  add('BackGlass', slab(THREE, W - 2 * FW - 0.0001, L - 2 * FW - 0.0001, R - FW, 0.0008, 0.00025, T - 0.001), 'backGlass');
  add('FrontGlass', slab(THREE, W - 2 * FW - 0.0001, L - 2 * FW - 0.0001, R - FW, 0.0009, 0.0003, 0.0001), 'blackGlass');
  add('Core', new THREE.BoxGeometry(W - 2 * FW - 0.001, T - 0.0024, L - 2 * FW - 0.001).translate(0, T / 2, 0), 'barrel');

  // camera plateau
  const plat = slab(THREE, P, P, PR, PH + 0.0004, 0.00035, T - 0.0004, { seg: 6 });
  plat.translate(PX, 0, PZ);
  add('Plateau', plat, 'plateau');

  const top = T + PH;
  const lensAt = [[-D, -D], [D, -D], [-D, D]];
  lensAt.forEach(([dx, dz], i) => {
    const x = PX + dx, z = PZ + dz;
    // the whole lens stack sits ON the plateau (real phones: rings stand ~2 mm proud)
    const ring = lathe(THREE, [[0.0074, -0.0002], [0.0074, 0.0017], [0.0071, 0.00212], [0.0063, 0.00225], [0.00585, 0.00195], [0.00575, 0.001]]);
    add(`LensRing${i}`, ring.translate(x, top, z), 'tiPolished');
    const barrel = lathe(THREE, [[0.00576, 0.0019], [0.0056, 0.0009], [0.0048, 0.0007], [0.0043, 0.00035], [0.0032, 0.00015], [0.003, 0.0003], [0.0029, 0.00012], [0, 0.00012]]);
    add(`Barrel${i}`, barrel.translate(x, top, z), 'barrel');
    const el = new THREE.SphereGeometry(0.0062, 72, 24, 0, Math.PI * 2, 0, 0.55).translate(0, -0.00513, 0);
    add(`Element${i}`, el.translate(x, top, z), 'element');
    const cover = lathe(THREE, [[0, 0.00205], [0.0055, 0.00205], [0.0057, 0.0019], [0.0057, 0.0016], [0.0055, 0.0014], [0, 0.0014]].reverse());
    add(`Cover${i}`, cover.translate(x, top, z), 'lensCover', { castShadow: false });
  });
  // flash + mic
  const fx = PX + D, fz = PZ + D;
  add('FlashRing', lathe(THREE, [[0.0040, -0.0002], [0.0040, 0.00025], [0.0037, 0.0003], [0.00345, 0.0001]]).translate(fx, top, fz), 'tiPolished');
  add('FlashLens', new THREE.CylinderGeometry(0.00345, 0.00345, 0.0003, 64).translate(fx, top + 0.00005, fz), 'flash');
  add('Mic', new THREE.CylinderGeometry(0.00055, 0.00055, 0.0002, 24).translate(PX + D, top + 0.00001, PZ - 0.0002), 'barrel');

  // buttons (stadiums) on the sides
  const button = (len, hgt, side, z) => {
    const g = slab(THREE, hgt, len, hgt / 2 - 0.00001, 0.0009, 0.00022, 0, { seg: 4, curve: 16 });
    g.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.translate(side * (W / 2 - 0.0004), T / 2, z);
    return g;
  };
  add('Power', button(0.0165, 0.0033, 1, -0.017), 'titanium');
  add('Action', button(0.0062, 0.0033, -1, -0.046), 'titanium');
  add('VolUp', button(0.0104, 0.0033, -1, -0.0315), 'titanium');
  add('VolDown', button(0.0104, 0.0033, -1, -0.0175), 'titanium');

  // antenna bands: plastic inserts through the flat frame wall
  const band = (axis, sign, pos) => {
    const g = axis === 'x' ? new THREE.BoxGeometry(0.0019, T - 0.0018, 0.0011) : new THREE.BoxGeometry(0.0011, T - 0.0018, 0.0019);
    if (axis === 'x') g.translate(sign * (W / 2 - 0.00094), T / 2, pos);
    else g.translate(pos, T / 2, sign * (L / 2 - 0.00094));
    return g;
  };
  add('Band0', band('x', 1, -0.061), 'plastic');
  add('Band1', band('x', 1, 0.061), 'plastic');
  add('Band2', band('x', -1, -0.061), 'plastic');
  add('Band3', band('x', -1, 0.061), 'plastic');
  add('Band4', band('z', -1, 0.022), 'plastic');
  add('Band5', band('z', 1, -0.022), 'plastic');
  // USB-C port on the bottom edge (+z)
  const port = slab(THREE, 0.0089, 0.0032, 0.0016 - 0.00001, 0.0003, 0.00008, 0, { seg: 2, curve: 16 });
  port.rotateX(Math.PI / 2); port.translate(0, T / 2, L / 2 - 0.00028);
  add('Port', port, 'barrel');

  return {
    nodes,
    lights: [{ name: 'Key', type: 'spot', color: '#fff6ea', intensity: 1.1, angle: 0.34, penumbra: 0.85, radius: 0.12, shadowRadius: 10, blurSamples: 24, shadowMap: 2048, near: 0.3, far: 2.5 }],
  };
}

// ---- motion
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const CUTS = [2.8, 5.2];

// phone-local point -> world, for a phone turned by `yaw` about y (Three.js rotation.y convention)
const rotY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];

export function pose(t) {
  let camera, yaw;
  if (t < CUTS[0]) {
    // S1 macro: low glide across the lenses; camera rides with the phone, highlights slide as it turns under the lights
    const k = sm(t / CUTS[0]);
    yaw = -0.22 + 0.16 * k;
    const pos = mix([PX + 0.058, T + 0.052, PZ + 0.068], [PX + 0.026, T + 0.058, PZ + 0.078], k);
    camera = { pos: rotY(pos, yaw), target: rotY([PX + 0.001, T + PH + 0.0008, PZ + 0.002], yaw), fov: 26, fStop: 11, maxBlur: 26 };
    camera.focus = focusDepth(camera, rotY([PX, T + PH + 0.0012, PZ + 0.004], yaw));
  } else if (t < CUTS[1]) {
    // S2 side edge: power button and antenna band
    const k = sm((t - CUTS[0]) / (CUTS[1] - CUTS[0]));
    yaw = 0.06 - 0.1 * k;
    const z = -0.045 + 0.04 * k;
    camera = { pos: rotY([W / 2 + 0.056, 0.034, z + 0.04], yaw), target: rotY([W / 2, T * 0.45, z - 0.004], yaw), fov: 26, fStop: 8, maxBlur: 26 };
    camera.focus = focusDepth(camera, rotY([W / 2, T / 2, -0.019], yaw));
  } else {
    // S3 hero: three-quarter top, slow pull back
    const k = sm((t - CUTS[1]) / (META.duration - CUTS[1]));
    camera = { pos: mix([0.098, 0.118, 0.148], [0.122, 0.142, 0.186], k), target: [0.0, 0.0, -0.006], fov: 30, fStop: 8, maxBlur: 22 };
    camera.focus = focusDepth(camera, [0, T, -0.012]);
    yaw = -0.42 + 0.14 * k;
  }
  return { camera, nodes: { Phone: { rot: [0, yaw, 0] } }, lights: { Key: { pos: [0.28, 0.78, 0.42], target: [0, 0, 0] } } };
}
// focus is measured along the view axis (planar depth), the way both Cycles and the DOF pass read it
function focusDepth(c, p) {
  const f = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]];
  const l = Math.hypot(...f);
  return ((p[0] - c.pos[0]) * f[0] + (p[1] - c.pos[1]) * f[1] + (p[2] - c.pos[2]) * f[2]) / l;
}

// Route-A-only helpers (scene2blend ignores these): soft contact shadow under the phone.
export const THREE_EXTRAS = { ao: { radius: 0.0035, intensity: 0.9 }, contact: { center: [0, 0, 0], size: [0.3, 0.3], height: 0.012, opacity: 0.85, darkness: 1.4, blur: 2.2, res: 1024, ignore: ['Ground'] } };
