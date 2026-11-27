// 05-pbr-titanium-crystal — tier-2 product reveal for a fictional desk lamp "Halo One" (titanium body, crystal ring).
// 因为本片卖的是“钛和水晶怎样接住光”，所以三个镜头都让光在材质上走：水晶环里的折射 → 钛合金倒角上滑过的高光 → 全貌签名。
// Single variable (window.LIGHT): A = studioEnv hard-edged lightformer cards (kit default), B = feathered softboxes (feather 0.4).
// Everything else (geometry, camera, rig sweep, bloom, text) is identical.
import { register, ease, seg, lerp, clamp, kf, loadFonts } from '../../../../../video-craft/kit/kit.js';
import { THREE, createStage3D, studioEnv, addStudioRig, pbrMaterial, roundedSlab, orbitCamera } from '../../../../../video-craft/kit/stage3d.js';

const W = 1920, H = 1080, FPS = 60, DUR = 8.0;
const LIGHT = window.LIGHT === 'b' ? 'b' : 'a';
const T1 = 2.6, T2 = 5.0; // hard cuts, on frame boundaries (156 / 300)
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['Instrument Serif', F + 'instrument-serif-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const stage = createStage3D(W, H, { bg: '#07080b', bloom: 0.45, bloomThreshold: 1.05, dispersion: 0.0012, vignette: 0.3, grain: 0.014 });
document.getElementById('stage').prepend(stage.canvas);
// same layout in A and B: a wide top box, a NARROW left strip (its reflection becomes a band that crosses the flat face
// as the lamp turns), a warm-white right box, a back ring. Only the edge feather differs.
studioEnv(stage, [
  { kind: 'rect', pos: [0, 8, 2], size: [12, 3.2], color: '#ffffff', intensity: 6.5 },
  { kind: 'rect', pos: [-7, 2.5, 4], size: [0.9, 9], color: '#eef4ff', intensity: 8 },
  { kind: 'rect', pos: [7, 2.0, -3], size: [2.6, 8], color: '#ffe9c8', intensity: 3.6 },
  { kind: 'ring', pos: [0, -1, -8], size: 4.2, color: '#ffffff', intensity: 3.2 },
], { feather: LIGHT === 'b' ? 0.4 : 0 });
const rig = addStudioRig(stage);

// the lamp: a titanium slab on a short titanium foot, crystal ring set into the face, amber filament inside the ring
const body = new THREE.Group();
stage.scene.add(body);
const slab = new THREE.Mesh(roundedSlab(2.4, 3.6, 0.32, { radius: 0.34, bevel: 0.05, segments: 10 }), pbrMaterial('titanium', { roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.02 })) // polished: edge softness only shows on near-mirror finishes;
slab.castShadow = true; body.add(slab);
const foot = new THREE.Mesh(roundedSlab(1.5, 0.16, 0.9, { radius: 0.07, bevel: 0.03, segments: 6 }), pbrMaterial('titanium', { roughness: 0.3 }));
foot.position.set(0, -1.88, 0); body.add(foot);
const RING_Y = 0.62;
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.15, 64, 200), pbrMaterial('crystal'));
ring.position.set(0, RING_Y, 0.3); body.add(ring);
const filament = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.011, 16, 200), pbrMaterial('emissive', { emissive: '#ffb15c', emissiveIntensity: 0 }));
filament.position.copy(ring.position); body.add(filament);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), pbrMaterial('matte', { color: '#0b0c10', roughness: 0.38 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.96; floor.receiveShadow = true;
stage.scene.add(floor);
stage.scene.fog = new THREE.Fog('#07080b', 9, 19); // floor fades into the backdrop, no hard horizon line
const V = new THREE.Vector3();
function look(pos, at, fov, roll = 0) {
  const c = stage.camera; c.position.set(...pos); c.up.set(Math.sin(roll), Math.cos(roll), 0); c.lookAt(V.set(...at));
  if (Math.abs(c.fov - fov) > 1e-3) { c.fov = fov; c.updateProjectionMatrix(); }
}
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// 2D type over the 3D plate (stays vector-crisp)
const ui = document.getElementById('ui');
ui.innerHTML = `
  <div class="abs mono" id="cap" style="left:1160px; top:930px">01 — Grade 5 titanium, one piece &nbsp;·&nbsp; <span style="font-family:'Noto Sans SC',sans-serif;letter-spacing:0.1em">一体钛合金机身</span></div>
  <div class="abs line" style="left:1130px; top:388px"><span class="in serif" id="title" style="font-size:150px">Halo <i>One</i></span></div>
  <div class="abs line" style="left:1138px; top:578px"><span class="in zh" id="zh" style="font-size:44px">钛与光</span></div>
  <div class="rule" id="rule" style="left:1138px; top:664px; width:520px"></div>
  <div class="abs mono" id="spec" style="left:1138px; top:690px">Titanium · Crystal · 2700 K</div>`;
const $ = (id) => document.getElementById(id);
const rise = (el, k) => { el.style.transform = `translateY(${(1 - k) * 150}%)`; };

function seek(t) {
  // camera: three setups, hard cuts between them
  if (t < T1) {
    const k = t / T1; // macro glide along the crystal ring's right shoulder
    const e = ease.inOutSoft(k); // the ring's upper-right quadrant and the face around it, drifting in
    look(mix3([1.05, 1.35, 2.2], [0.62, 1.12, 1.75], e), [0.32, 0.78, 0.3], 22, 0.04);
    rig.sweep(lerp(-0.9, -0.2, k), 0);
  } else if (t < T2) {
    const k = (t - T1) / (T2 - T1); // grazing along the right bevel, the highlight travels up the edge
    const e = ease.inOutSoft(k); // low at the bottom-right corner looking up the right edge; rising lets the reflections glide
    look(mix3([2.3, -1.45, 1.55], [2.1, -0.55, 1.8], e), [0.8, 0.95, 0.05], 26, -0.02);
    rig.sweep(lerp(-0.4, 1.0, k), lerp(-1.2, 1.2, k));
  } else {
    const k = (t - T2) / (DUR - T2); // hero three-quarter, slow push; object on the left third, type on the right
    orbitCamera(stage.camera, { target: [1.75, 0.35, 0], radius: lerp(8.1, 7.3, ease.outSoft(k)), azimuth: lerp(0.46, 0.36, k), elevation: -0.03, roll: 0, fov: 30 }); // low hero angle: the face mirrors the top softbox
    rig.sweep(lerp(0.6, 0.95, k), 0);
  }
  // the filament warms up once, early, and stays lit (continuity across cuts)
  const ign = seg(t, 0.7, 1.3, ease.inOut);
  filament.material.emissiveIntensity = 3.6 * ign;
  body.rotation.y = t < T2 ? lerp(-0.06, 0.06, t / DUR) : lerp(-0.05, -0.5, ease.inOut(seg(t, T2, DUR - T2, ease.linear))); // hero: the face turns into the left strip light, its reflection sweeps across
  ring.rotation.z = filament.rotation.z = t * 0.25;
  stage.render(t);

  // type
  const capK = seg(t, T1 + 0.45, 0.5, ease.out) * (1 - seg(t, T2 - 0.35, 0.3, ease.in));
  $('cap').style.opacity = capK.toFixed(3);
  rise($('title'), seg(t, T2 + 0.55, 0.7, ease.out));
  rise($('zh'), seg(t, T2 + 0.75, 0.6, ease.out));
  $('rule').style.transform = `scaleX(${seg(t, T2 + 0.9, 0.7, ease.inOut).toFixed(4)})`;
  $('spec').style.opacity = seg(t, T2 + 1.15, 0.5, ease.out).toFixed(3);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { light: LIGHT } });
seek(0);
