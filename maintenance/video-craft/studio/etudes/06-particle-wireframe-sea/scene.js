// 06-particle-wireframe-sea — 14 400 points that are first an LED wall (light pillars, then a rolling wave), then a sea.
// 因为本片要说“屏幕上的波形就是海”，所以 LED 墙和海面用同一组点：墙上滚动的正弦波就是海浪的预告。
// Single variable (window.MORPH): A = hard cut at 3.0 s from the LED wall to the sea, B = the same points tip backwards off
// the wall and settle into the sea while the camera drops from frontal to low-angle (3.0-4.8 s). From ~4.9 s on, both are identical.
import { register, ease, seg, lerp, clamp, loadFonts } from '../../../../../video-craft/kit/kit.js';
import { THREE, createStage3D } from '../../../../../video-craft/kit/stage3d.js';

const W = 1920, H = 1080, FPS = 60, DUR = 9.0;
const MORPH = window.MORPH === 'b';
const T_M = 3.0, T_M1 = 4.8; // morph window (B); hard cut at T_M (A)
const NX = 160, NY = 90, N = NX * NY;
const F = '../../fonts/';
await loadFonts([
  ['Instrument Serif', F + 'instrument-serif-latin-400-normal.woff2', { weight: '400' }],
  ['JetBrains Mono', F + 'jetbrains-mono-latin-500-normal.woff2', { weight: '500' }],
]);

const stage = createStage3D(W, H, { bg: '#030406', fov: 30, far: 200, bloom: 0.55, bloomThreshold: 0.9, vignette: 0.32, grain: 0.012 });
document.getElementById('stage').prepend(stage.canvas);

// shared positions for the points and the row lines
const pos = new Float32Array(N * 3), pcol = new Float32Array(N * 3), lcol = new Float32Array(N * 3);
const posAttr = new THREE.BufferAttribute(pos, 3);
const pg = new THREE.BufferGeometry();
pg.setAttribute('position', posAttr); pg.setAttribute('aCol', new THREE.BufferAttribute(pcol, 3));
const dotMat = new THREE.ShaderMaterial({
  uniforms: { uSize: { value: 0.07 }, uPx: { value: 1 } },
  vertexShader: `attribute vec3 aCol; uniform float uSize, uPx; varying vec3 vCol;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      float s = uSize * uPx / max(-mv.z, 0.05); gl_PointSize = clamp(s, 1.6, 26.0);
      vCol = aCol * min(1.0, s / 1.6); }`, // sub-pixel dots dim instead of popping
  fragmentShader: `varying vec3 vCol; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vCol * smoothstep(0.5, 0.3, r), 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const dots = new THREE.Points(pg, dotMat); dots.frustumCulled = false; stage.scene.add(dots);
const lg = new THREE.BufferGeometry();
lg.setAttribute('position', posAttr); lg.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
const idx = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX - 1; i++) idx.push(j * NX + i, j * NX + i + 1);
lg.setIndex(idx);
const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
lines.frustumCulled = false; stage.scene.add(lines);

// --- the LED wall: 16 x 9 units, frontal camera
const LED_PITCH = 0.1, LED_D = 4.5 / Math.tan(THREE.MathUtils.degToRad(15));
const ledCam = { pos: [0, 0, LED_D], at: [0, 0, 0], fov: 30 };
const lit = new THREE.Color('#bdf2ff'), dim = new THREE.Color('#16242b'), crestC = new THREE.Color('#dff8ff'), deepC = new THREE.Color('#1d6f86');
function ledBright(i, j, t) {
  // 40 light pillars (3 lit dots + 1 gap), pseudo-spectrum heights quantised to rows; then they melt into a rolling sine
  const b = Math.floor(i / 4), inBar = (i % 4) !== 3;
  const env = 0.5 + 0.5 * Math.sin(b * 0.37 + 1.3) * Math.sin(b * 0.11);
  const hgt = Math.floor(NY * clamp(0.18 + 0.62 * env * (0.6 + 0.4 * Math.sin(t * (2.3 + (b % 5) * 0.7) + b * 1.7)), 0, 0.95));
  const barH = Math.floor(hgt * seg(t, 0.15 + b * 0.012, 0.5, ease.out));
  const bar = inBar && j < barH ? (j === barH - 1 ? 2.6 : 1.4) : 0;
  const y = NY * 0.5 + NY * 0.22 * Math.sin(i / NX * Math.PI * 4 - t * 3.0);
  const wave = Math.abs(j - y) < 1.6 ? 2.2 : 0;
  return lerp(bar, wave, seg(t, 2.0 + (i / NX) * 0.45, 0.4, ease.inOut));
}
// --- the sea: rows run away from the camera; the LED bottom row becomes the nearest sea row
const SX = 0.22, SZ = 0.3;
function seaH(x, z, t) {
  return 0.34 * Math.sin(0.55 * x + 0.35 * z - 1.6 * t)
    + 0.22 * Math.sin(-0.3 * x + 0.8 * z - 1.1 * t + 1.3)
    + 0.12 * Math.sin(1.3 * x - 0.4 * z - 2.3 * t + 0.4)
    + 0.06 * Math.sin(2.1 * x + 1.7 * z - 3.1 * t);
}
const seaCam = (t) => {
  const u = clamp((t - T_M) / (DUR - T_M)), up = seg(t, 7.0, 2.0, ease.inOut);
  return { pos: [lerp(-0.4, 0.5, u), lerp(1.15, 3.6, up) + 0.08 * Math.sin(t * 0.9), lerp(4.2, 2.6, u)], at: [0, lerp(-0.1, -1.2, up), -10], fov: 46 };
};

const V = new THREE.Vector3();
function setCam(c) {
  const cam = stage.camera; cam.position.set(...c.pos); cam.lookAt(V.set(...c.at));
  if (Math.abs(cam.fov - c.fov) > 1e-4) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  dotMat.uniforms.uPx.value = H / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
}
const mixCam = (a, b, k) => ({ pos: a.pos.map((v, i) => lerp(v, b.pos[i], k)), at: a.at.map((v, i) => lerp(v, b.at[i], k)), fov: lerp(a.fov, b.fov, k) });

document.getElementById('ui').innerHTML = `
  <div class="abs line" style="left:120px; top:820px"><span class="in serif" id="title" style="font-size:120px">Tide</span></div>
  <div class="abs mono" id="sub" style="left:126px; top:965px">14 400 points &nbsp;·&nbsp; <span style="font-family:'Noto Sans SC',sans-serif;letter-spacing:0.12em">潮汐</span></div>`;
const $ = (id) => document.getElementById(id);

const cA = new THREE.Color(), cB = new THREE.Color();
function seek(t) {
  const sea = t >= T_M; // A: hard cut; B: morph from T_M
  const camK = MORPH ? ease.inOut(seg(t, T_M, T_M1 - T_M, ease.linear)) : (sea ? 1 : 0);
  setCam(camK <= 0 ? ledCam : mixCam(ledCam, seaCam(t), camK));
  dotMat.uniforms.uSize.value = lerp(0.07, 0.04, camK);
  const tl = Math.min(t, T_M); // the wall's picture freezes at the moment it starts to fall
  for (let j = 0; j < NY; j++) {
    // B: bottom rows tip over first, the top of the wall arrives last
    const kj = !sea ? 0 : MORPH ? ease.inOut(seg(t, T_M + (j / NY) * 0.55, 1.25, ease.linear)) : 1;
    for (let i = 0; i < NX; i++) {
      const o = (j * NX + i) * 3;
      const lx = (i - (NX - 1) / 2) * LED_PITCH, ly = (j - (NY - 1) / 2) * LED_PITCH;
      const lb = kj < 1 ? ledBright(i, j, tl) : 0;
      cA.copy(lb > 0 ? lit : dim);
      let x = lx, y = ly, z = 0, c = lb > 0 ? lb : 0.12, lineB = 0;
      if (kj > 0) {
        const sx = (i - (NX - 1) / 2) * SX, sz = -j * SZ, h = seaH(sx, sz, t);
        const fog = Math.exp(-Math.max(0, -sz) * 0.075);
        const crest = clamp((h + 0.1) / 0.6);
        const sb = (0.22 + 1.5 * crest * crest) * fog;
        x = lerp(lx, sx, kj); y = lerp(ly, h - 1.2, kj); z = lerp(0, sz, kj);
        c = lerp(c, sb, kj);
        cB.copy(deepC).lerp(crestC, crest); cA.lerp(cB, kj);
        lineB = 0.16 * fog * (0.5 + crest) * clamp((kj - 0.6) / 0.4);
      }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pcol[o] = cA.r * c; pcol[o + 1] = cA.g * c; pcol[o + 2] = cA.b * c;
      lcol[o] = 0.45 * lineB; lcol[o + 1] = 0.9 * lineB; lcol[o + 2] = lineB;
    }
  }
  posAttr.needsUpdate = true; pg.attributes.aCol.needsUpdate = true; lg.attributes.color.needsUpdate = true;
  stage.render(t);
  $('title').style.transform = `translateY(${(1 - seg(t, 7.1, 0.7, ease.out)) * 150}%)`;
  $('sub').style.opacity = seg(t, 7.45, 0.5, ease.out).toFixed(3);
}

register({ duration: DUR, fps: FPS, width: W, height: H, seek, meta: { morph: MORPH ? 'continuous' : 'cut' } });
seek(0);
