// scene2blend.mjs — dump a scene3d scene module (geometry, materials, lights, env, per-frame poses) for cycles_render.py.
//   node scene2blend.mjs <scene.mjs> <out-dir> [--fps 60] [--duration s]
// Writes <out-dir>/scene.json and <out-dir>/mesh.bin (float32 positions/normals/uvs, uint32 indices).
// Everything stays in Three.js space (Y up, metres); cycles_render.py parents it all under one +90° X empty.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import * as THREE from './vendor/three/three.module.min.js';
import { mergeVertices } from './vendor/three/utils/BufferGeometryUtils.js';
import { panelBasis, SPOT_W_PER_UNIT } from './scenemath.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [scenePath, outDir] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!scenePath || !outDir) { console.error('usage: node scene2blend.mjs <scene.mjs> <out-dir> [--fps 60]'); process.exit(1); }
const sceneFile = resolve(scenePath);
const sceneDir = dirname(sceneFile);
const mod = await import(pathToFileURL(sceneFile).href);
const META = mod.META;
const fps = +(opt('fps', META.fps));
const duration = +(opt('duration', META.duration));
const frames = Math.round(duration * fps);

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const abs = (p) => p ? fileURLToPath(new URL(p, pathToFileURL(sceneDir + '/'))) : null;
const r6 = (x) => Math.round(x * 1e6) / 1e6;

// ---- geometry
const built = mod.build(THREE);
const chunks = [];
let offset = 0;
const push = (typed) => { const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength); chunks.push(buf); const o = offset; offset += buf.length; return o; };
const nodes = [];
for (const n of built.nodes) {
  const rec = { name: n.name, parent: n.parent || null, pos: n.pos || null, rot: n.rot || null, scale: n.scale ?? null };
  if (n.geometry) {
    let g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g = mergeVertices(g, 1e-5);
    // drop triangles that collapsed onto a repeated vertex (lathe poles, zero-width bevels): Blender rejects them
    const raw = g.index.array, keep = [];
    for (let i = 0; i < raw.length; i += 3) {
      const a = raw[i], b = raw[i + 1], c = raw[i + 2];
      if (a !== b && b !== c && a !== c) keep.push(a, b, c);
    }
    const idx = keep;
    rec.mesh = {
      material: n.material,
      vcount: g.attributes.position.count,
      icount: idx.length,
      pos: push(new Float32Array(g.attributes.position.array)),
      nrm: push(new Float32Array(g.attributes.normal.array)),
      uv: push(new Float32Array(g.attributes.uv.array)),
      idx: push(new Uint32Array(idx)),
    };
    rec.castShadow = n.castShadow ?? mod.MATERIALS[n.material]?.castShadow ?? true;
  }
  nodes.push(rec);
}

// ---- materials (route-B view: base spec + blender overrides)
const materials = {};
for (const [name, raw] of Object.entries(mod.MATERIALS)) {
  const s = { ...raw, ...(raw.blender || {}) };
  delete s.three; delete s.blender;
  for (const k of ['color', 'emissive', 'attenuationColor']) if (s[k]) s[k] = lin(s[k]);
  for (const k of ['map', 'roughnessMap', 'normalMap']) if (s[k]) s[k] = abs(s[k]);
  materials[name] = s;
}

// ---- env
const E = mod.ENV;
const env = {
  hdri: abs(E.hdri), intensity: E.intensity ?? 1, rotation: E.rotation ?? 0,
  background: lin(E.background ?? '#000000'),
  panels: (E.panels || []).map((p) => ({ name: p.name, pos: p.pos, size: p.size, ...panelBasis(p.pos, p.target), radiance: lin(p.color ?? '#ffffff').map((c) => c * p.strength) })),
};

// ---- lights (static part)
// three and Cycles both smoothstep the cone in cos space; three's penumbra is an angle fraction, Cycles' blend a cos fraction.
const spotBlend = (a, p) => (Math.cos(a * (1 - p)) - Math.cos(a)) / (1 - Math.cos(a));
const lights = (built.lights || []).map((l) => ({
  name: l.name, type: l.type, color: lin(l.color ?? '#ffffff'), power: (l.intensity ?? 10) * SPOT_W_PER_UNIT,
  spot_size: 2 * (l.angle ?? 0.5), blend: spotBlend(l.angle ?? 0.5, l.penumbra ?? 0.3), radius: l.radius ?? 0.05, castShadow: l.castShadow ?? true,
}));

// ---- poses
const cam = new THREE.PerspectiveCamera();
const quatOf = (pos, target, roll = 0) => {
  cam.position.fromArray(pos); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3().fromArray(target));
  if (roll) cam.rotateZ(roll);
  return cam.quaternion.toArray().map(r6);
};
const e = new THREE.Euler(), q = new THREE.Quaternion();
const poseFrames = [];
for (let f = 0; f < frames; f++) {
  const t = f / fps;
  const p = mod.pose(t);
  const c = p.camera;
  const fr = { t: r6(t), camera: { pos: c.pos.map(r6), quat: quatOf(c.pos, c.target, c.roll), fov: r6(c.fov), focus: c.focus ?? 0, fStop: c.fStop ?? 0 }, nodes: {}, lights: {} };
  for (const [name, n] of Object.entries(p.nodes || {})) {
    const o = {};
    if (n.pos) o.pos = n.pos.map(r6);
    if (n.rot) { e.set(n.rot[0], n.rot[1], n.rot[2], 'XYZ'); o.quat = q.setFromEuler(e).toArray().map(r6); }
    if (n.scale != null) o.scale = Array.isArray(n.scale) ? n.scale : [n.scale, n.scale, n.scale];
    if (n.visible != null) o.visible = n.visible;
    fr.nodes[name] = o;
  }
  for (const [name, l] of Object.entries(p.lights || {})) {
    const o = {};
    if (l.pos && l.target) { o.pos = l.pos.map(r6); o.quat = quatOf(l.pos, l.target); }
    if (l.intensity != null) o.power = r6(l.intensity * SPOT_W_PER_UNIT);
    if (l.color) o.color = lin(l.color);
    fr.lights[name] = o;
  }
  poseFrames.push(fr);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'mesh.bin'), Buffer.concat(chunks));
const out = { meta: { ...META, fps, duration, frames }, post: mod.POST || {}, env, materials, nodes, lights, frames: poseFrames };
writeFileSync(resolve(outDir, 'scene.json'), JSON.stringify(out));
const verts = nodes.reduce((a, n) => a + (n.mesh?.vcount || 0), 0);
console.log(`exported ${nodes.length} nodes (${verts} verts), ${lights.length} lights, ${frames} frames -> ${outDir}`);
