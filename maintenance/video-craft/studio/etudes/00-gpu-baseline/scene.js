// 00-gpu-baseline — toolchain check for video-craft 1.2.0 tier 2 on the RTX 4060 Laptop, not an aesthetic study.
// A titanium slab with a crystal ring, grazing light sweep, macro -> wide camera, HDR bloom + ACES.
// Measures: per-frame render cost (window.__perf), seek determinism, bloom stability, 1080p60 output.
import { register, ease, seg, lerp } from '../../../../../video-craft/kit/kit.js';
import { THREE, createStage3D, studioEnv, addStudioRig, pbrMaterial, roundedSlab, orbitCamera } from '../../../../../video-craft/kit/stage3d.js';

const W = 1920, H = 1080, FPS = 60, DUR = 6;
const stage = createStage3D(W, H, { bg: '#07080b', bloom: 0.5, bloomThreshold: 1.1, dispersion: 0.0015, vignette: 0.28, grain: 0.015 });
document.getElementById('stage').appendChild(stage.canvas);
studioEnv(stage);
const rig = addStudioRig(stage);

const slab = new THREE.Mesh(roundedSlab(2.4, 3.6, 0.32, { radius: 0.34, bevel: 0.05, segments: 10 }), pbrMaterial('titanium'));
slab.castShadow = true;
stage.scene.add(slab);

const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 48, 160), pbrMaterial('crystal'));
ring.position.set(0, 0.55, 0.32);
stage.scene.add(ring);

// a thin HDR filament inside the ring: the only thing bright enough to bloom
const filament = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 16, 160), pbrMaterial('emissive', {}));
filament.material.emissive = new THREE.Color('#ffb15c');
filament.position.copy(ring.position);
stage.scene.add(filament);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), pbrMaterial('matte', { color: '#0c0d11', roughness: 0.42 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.95; floor.receiveShadow = true;
stage.scene.add(floor);

const amber = new THREE.Color('#ffb15c'), ice = new THREE.Color('#7cc4ff');
const perf = { frames: 0, total: 0, max: 0 };
window.__perf = perf;

function seek(t) {
  const t0 = performance.now();
  // shot: 0-3.2s macro glide along the ring edge, 3.2-6s pull back to the whole object
  const pull = seg(t, 3.0, 2.6, ease.inOut);
  orbitCamera(stage.camera, {
    target: [0, lerp(0.55, 0.1, pull), 0],
    radius: lerp(1.9, 7.2, pull),
    azimuth: lerp(-0.55, 0.35, t / DUR),
    elevation: lerp(0.05, 0.16, pull),
    roll: lerp(0.06, 0, pull),
    fov: lerp(24, 34, pull),
  });
  rig.sweep(lerp(-1.1, 1.3, t / DUR), 0);
  const k = seg(t, 1.2, 3.4, ease.inOut);
  filament.material.emissive.copy(amber).lerp(ice, k);
  filament.material.emissiveIntensity = lerp(2.6, 4.2, Math.sin(k * Math.PI));
  slab.rotation.y = lerp(-0.25, 0.18, t / DUR);
  ring.rotation.z = filament.rotation.z = t * 0.35;
  stage.render(t);
  const dt = performance.now() - t0;
  perf.frames++; perf.total += dt; perf.max = Math.max(perf.max, dt);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek });
seek(0);
