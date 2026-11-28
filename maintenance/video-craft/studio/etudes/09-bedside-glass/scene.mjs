// 09 bedside-glass — the 07 still life rebuilt in 3D: a half glass of water and a paperback on an oak nightstand at night.
// Light only comes through real blind slats: a steady sodium streetlight, then a passing car sweeps its stripes across
// the wall, the book and the glass. One scene, two renderers (A: Three.js realtime, B: Cycles). Units: metres, y up,
// nightstand top surface at y = 0, back wall at z = -0.25, window wall at x = -0.62.
const TEX = '../../../../../../VideoCraftLab/assets/tex/';
const HDRI = '../../../../../../VideoCraftLab/assets/hdri/';

export const META = { duration: 8, fps: 60, width: 1920, height: 1080 };
export const POST = { exposure: 1.0, bloom: 0.22, bloomThreshold: 1.4, vignette: 0.28, grain: 0.016 };

export const ENV = {
  hdri: HDRI + 'small_empty_room_2_2k.hdr', intensity: 0.012, rotation: 0.0, background: '#020203', panels: [],
};

export const MATERIALS = {
  glass: { color: '#ffffff', roughness: 0.0, transmission: 1, ior: 1.5, thickness: 0.004, shadowOpacity: 0.18, castShadow: true,
    three: { transmission: 0, color: '#000000', fresnelAlpha: [0.03, 0.65, 3] } },
  water: { color: '#ffffff', roughness: 0.0, transmission: 1, ior: 1.333, thickness: 0.05, attenuationColor: '#dfeeee', attenuationDistance: 0.35, shadowOpacity: 0.3 },
  oak: { color: '#ffffff', roughness: 0.6, map: TEX + 'wood_albedo.png', roughnessMap: TEX + 'wood_rough.png', normalMap: TEX + 'wood_normal.png', normalScale: 0.5, uvScale: [1.4, 1.2], clearcoat: 0.35, clearcoatRoughness: 0.3 },
  oakDark: { color: '#7a6656', roughness: 0.7, map: TEX + 'wood_albedo.png', roughnessMap: TEX + 'wood_rough.png', uvScale: [1.2, 1.4] },
  plaster: { color: '#d6d1c8', roughness: 0.92, roughnessMap: TEX + 'plaster_rough.png', normalMap: TEX + 'plaster_normal.png', normalScale: 0.7, uvScale: [6, 6] },
  floor: { color: '#3b2f26', roughness: 0.55, map: TEX + 'wood_albedo.png', uvScale: [3, 3] },
  cloth: { color: '#33445f', roughness: 0.82 },
  pages: { color: '#ffffff', roughness: 0.85, map: TEX + 'pages_albedo.png' },
  slat: { color: '#dcd9d2', roughness: 0.45 },
};

const GX = 0.03, GZ = 0.03;            // glass position on the nightstand
const LEVEL = 0.052;                     // water line
export const GLASS_CENTER = [GX, 0.045, GZ];

export function build(THREE) {
  const nodes = [];
  const n = (name, geometry, material, extra = {}) => nodes.push({ name, geometry, material, ...extra });
  const lathe = (pts, seg = 160) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

  // room
  // a closed box, not a plane: VSM shadows ignore back faces, so a plane lets light from behind straight through in A
  n('Wall', new THREE.BoxGeometry(3.42, 3, 0.02).translate(1.09, 0.8, -0.26), 'plaster');
  n('Floor', new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0.8, -0.56, 1.5), 'floor');
  // window wall with an opening z -0.2..0.6, y 0.0..0.85 (outside is -x)
  const WX = -0.62;
  const wallPiece = (z0, z1, y0, y1) => new THREE.BoxGeometry(0.06, y1 - y0, z1 - z0).translate(WX - 0.03, (y0 + y1) / 2, (z0 + z1) / 2);
  n('WinWallL', wallPiece(-0.25, -0.2, -0.6, 2.3), 'plaster');
  n('WinWallR', wallPiece(0.6, 3.5, -0.6, 2.3), 'plaster');
  n('WinWallB', wallPiece(-0.2, 0.6, -0.6, 0.0), 'plaster');
  n('WinWallT', wallPiece(-0.2, 0.6, 0.85, 2.3), 'plaster');
  // blinds: 38 tilted slats filling the opening, slightly inside the room
  const slats = [];
  for (let i = 0; i < 38; i++) {
    const g = new THREE.BoxGeometry(0.024, 0.0007, 0.8);
    g.rotateZ(0.05);
    g.translate(WX + 0.02, 0.012 + i * 0.0222, 0.2);
    slats.push(g);
  }
  n('Blinds', mergeGeoms(THREE, slats), 'slat');

  // nightstand
  const top = new THREE.BoxGeometry(0.5, 0.026, 0.42, 1, 1, 1).translate(0.02, -0.013, -0.04);
  n('Top', top, 'oak');
  n('Body', new THREE.BoxGeometry(0.47, 0.53, 0.39).translate(0.02, -0.026 - 0.265, -0.055), 'oakDark');

  // glass tumbler: solid of revolution with a 2.5 mm wall and a 9 mm base
  n('Glass', lathe([[0, 0], [0.029, 0], [0.031, 0.0022], [0.037, 0.095], [0.0369, 0.0962], [0.0359, 0.0966], [0.0349, 0.0961], [0.0345, 0.095], [0.0287, 0.011], [0.026, 0.009], [0, 0.009]]).translate(GX, 0, GZ), 'glass');
  const rIn = (y) => 0.0287 + (y - 0.011) / 0.084 * 0.0058;
  n('Water', lathe([[0, 0.0092], [0.0261, 0.0092], [0.0288, 0.0115], [rIn(LEVEL - 0.0008) + 0.0001, LEVEL - 0.0008], [rIn(LEVEL) - 0.0002, LEVEL + 0.0008], [rIn(LEVEL) - 0.0016, LEVEL + 0.0002], [rIn(LEVEL) - 0.005, LEVEL], [0, LEVEL]]).translate(GX, 0, GZ), 'water');

  // paperback lying behind-right of the glass
  nodes.push({ name: 'Book', pos: [0.15, 0, -0.1], rot: [0, -0.32, 0] });
  const bk = (name, g, m) => nodes.push({ name, parent: 'Book', geometry: g, material: m });
  bk('CoverBottom', new THREE.BoxGeometry(0.132, 0.0022, 0.2).translate(0, 0.0011, 0), 'cloth');
  bk('Pages', new THREE.BoxGeometry(0.126, 0.026, 0.194).translate(0.002, 0.0022 + 0.013, 0), 'pages');
  bk('CoverTop', new THREE.BoxGeometry(0.132, 0.0022, 0.2).translate(0, 0.0022 + 0.026 + 0.0011, 0), 'cloth');
  bk('Spine', new THREE.CylinderGeometry(0.0155, 0.0155, 0.2, 32, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2).scale(0.22, 1, 1).translate(-0.066, 0.0153, 0), 'cloth');

  return {
    nodes,
    lights: [
      { name: 'Street', type: 'spot', color: '#ffae62', intensity: 3.5, angle: 0.15, penumbra: 0.7, radius: 0.03, shadowMap: 2048, shadowRadius: 4, blurSamples: 16, near: 1.0, far: 8 },
      { name: 'Car', type: 'spot', color: '#fff0d8', intensity: 0, angle: 0.32, penumbra: 0.35, radius: 0.02, shadowMap: 4096, shadowRadius: 6, blurSamples: 24, near: 1.0, far: 9 },
    ],
  };
}

function mergeGeoms(THREE, list) {
  const pos = [], nrm = [], uv = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function pose(t) {
  const k = sm(t / META.duration);
  const camera = {
    pos: mix([0.27, 0.16, 0.44], [0.205, 0.125, 0.335], k),
    target: mix([0.0, 0.05, -0.04], [0.02, 0.045, -0.01], k),
    fov: 32, fStop: 2.8, maxBlur: 30,
  };
  camera.focus = focusDepth(camera, [GX + 0.02, 0.05, GZ + 0.02]);
  const { z: carZ, I: carI } = car(t);
  return {
    camera,
    nodes: {},
    lights: {
      Street: { pos: [-3.6, 2.3, 1.6], target: [0.12, 0.12, -0.25] },
      Car: { pos: [-3.4, 0.85, carZ], target: [0.0, 0.05, 0.05 + 0.25 * (carZ - 0.2) / 3], intensity: carI },
    },
  };
}
// a car passes outside: its headlights slide along the street (z), fading in and out
function car(t) {
  const c = clamp((t - 1.0) / 5.8);
  return { z: 3.2 - 6.0 * c, I: 14 * sm((t - 0.9) / 0.9) * (1 - sm((t - 6.0) / 1.0)) };
}
function focusDepth(c, p) {
  const f = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]];
  const l = Math.hypot(...f);
  return ((p[0] - c.pos[0]) * f[0] + (p[1] - c.pos[1]) * f[1] + (p[2] - c.pos[2]) * f[2]) / l;
}

// Route-A-only helpers: room-scale SSAO, a soft contact shadow under the book, and a fake bounce that follows the lights.
// VSM blur radius (texels) is set per light to roughly match the Cycles penumbra of `radius` at the blinds-to-wall distance.
export const THREE_EXTRAS = {
  // bounce strength keyed by hand: high while the car paints the back wall, low once it only clips the table corner
  fills: [{ sky: '#8a6a52', ground: '#e09a62', at: (t) => { const c = car(t); return 0.035 + c.I * (0.002 + 0.0095 * sm((c.z + 1.6) / 2.6)); } }],
  ao: { radius: 0.03, intensity: 0.8 },
  contact: { center: [0.1, 0, -0.05], size: [0.5, 0.42], height: 0.04, opacity: 0.7, darkness: 1.2, blur: 2.0, res: 1024, ignore: ['Top', 'Wall', 'Floor', 'Body', 'Glass', 'Water', 'Blinds', 'WinWallL', 'WinWallR', 'WinWallB', 'WinWallT'] },
};
