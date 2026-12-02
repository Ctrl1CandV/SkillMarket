// scene3d.js — one scene module, two renderers: build it live in Three.js (fast preview, or the final for non-photoreal
// looks), or play its Cycles path-traced frames through the same stage3d post chain (photoreal masters).
//   liveScene(S, sceneUrl)            page bootstrap: build scene module S in createStage3D and register seek(t)
//   cyclesPlates(S, framesDir, base)  page bootstrap: show <framesDir>/f_0001.hdr ... (from cycles_render.py) as the image
// Scene -> Blender: node <kit>/scene2blend.mjs scene.mjs out/cycles, then
//   blender -b --factory-startup --python <kit>/cycles_render.py -- --scene out/cycles --out out/cycles/frames
//
// A scene module (scene.mjs) exports pure data and pure functions, so the same file also feeds scene2blend.mjs:
//   META      { duration, fps, width, height }
//   ENV       { hdri, intensity, rotation, background, size, panels: [{ name, pos, target, size: [w, h], color, strength }] }
//   POST      createStage3D post settings shared by both routes (exposure, bloom, vignette, grain ...)
//   MATERIALS { name: { color, metalness, roughness, ior, transmission, thickness, clearcoat, clearcoatRoughness,
//               iridescence, iridescenceIOR, filmNm, emissive, emissiveIntensity, map, roughnessMap, normalMap,
//               normalScale, uvScale, attenuationColor, attenuationDistance, shadowOpacity,
//               three: { ...route-A overrides }, blender: { ...route-B overrides } } }
//   build(THREE) -> { nodes: [{ name, parent?, geometry?, material?, castShadow?, receiveShadow? }],
//                     lights: [{ name, type: 'spot', color, intensity, angle, penumbra, radius, castShadow }] }
//   pose(t)   -> { camera: { pos, target, fov, focus, fStop, maxBlur }, nodes: { name: { pos, rot, scale } },
//                  lights: { name: { pos, target, intensity, color } } }
//   THREE_EXTRAS (optional, live route only) { ao: { radius, intensity }, contact: { center, size, height, ... },
//                  fills: [{ sky, ground, at(t) }], shadowType: 'vsm' | 'pcf' }: stand-ins for what path tracing
//                  gives for free (occlusion, contact shadow, bounce light). Use them for previews; don't chase the
//                  Cycles look with them. Shadows default to VSM (soft, blur radius per light); use 'pcf' when one
//                  caster sits in another's shadow pattern (an object in light through blinds or leaves): VSM leaks
//                  light through the second caster's shadow there.
// Units are metres. Light intensity is in Three.js units (white Lambert at 1 m reads intensity / pi);
// scene2blend.mjs converts to Blender watts.
import { register } from './kit.js';
import { createStage3D, THREE } from './stage3d.js';
import { panelBasis } from './scenemath.mjs';

// ---- Radiance RGBE (.hdr) reader
// Returns linear float RGB rows ordered bottom-first (row 0 = bottom), ready for a THREE.DataTexture.
// Decoding follows the OpenImageIO convention (mantissa / 256 · 2^(e-128)) so Blender-written frames
// and Poly Haven HDRIs read back the same values Blender sees.
export function parseRGBE(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let pos = 0;
  const line = () => {
    let s = '';
    while (pos < bytes.length && bytes[pos] !== 0x0a) s += String.fromCharCode(bytes[pos++]);
    pos++;
    return s;
  };
  const magic = line();
  if (!magic.startsWith('#?')) throw new Error('not a Radiance HDR file');
  for (;;) { const l = line(); if (l === '') break; if (pos >= bytes.length) throw new Error('bad HDR header'); }
  const dims = line().trim().split(/\s+/);
  if (dims[0] !== '-Y' || dims[2] !== '+X') throw new Error('unsupported HDR orientation ' + dims.join(' '));
  const height = +dims[1], width = +dims[3];
  const rgbe = new Uint8Array(width * height * 4);
  const scan = new Uint8Array(width * 4);
  for (let y = 0; y < height; y++) {
    const isRle = width >= 8 && width < 32768 && bytes[pos] === 2 && bytes[pos + 1] === 2 && !(bytes[pos + 2] & 0x80);
    if (isRle) {
      if (((bytes[pos + 2] << 8) | bytes[pos + 3]) !== width) throw new Error('HDR scanline width mismatch');
      pos += 4;
      for (let c = 0; c < 4; c++) {
        let x = 0;
        while (x < width) {
          let count = bytes[pos++];
          if (count > 128) {
            count -= 128;
            const v = bytes[pos++];
            for (let k = 0; k < count; k++) scan[(x++) * 4 + c] = v;
          } else {
            for (let k = 0; k < count; k++) scan[(x++) * 4 + c] = bytes[pos++];
          }
        }
      }
    } else {
      scan.set(bytes.subarray(pos, pos + width * 4));
      pos += width * 4;
    }
    rgbe.set(scan, (height - 1 - y) * width * 4); // flip: file is top-first
  }
  const data = new Float32Array(width * height * 4);
  for (let i = 0, n = width * height; i < n; i++) {
    const e = rgbe[i * 4 + 3];
    if (e) {
      const f = Math.pow(2, e - 136);
      data[i * 4] = rgbe[i * 4] * f;
      data[i * 4 + 1] = rgbe[i * 4 + 1] * f;
      data[i * 4 + 2] = rgbe[i * 4 + 2] * f;
    }
    data[i * 4 + 3] = 1;
  }
  return { width, height, data };
}

export async function fetchHDR(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${url}: ${res.status}`);
  return parseRGBE(await res.arrayBuffer());
}

const EQ_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const MAX_PANELS = 8;
const EQ_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tHdri;
uniform float uIntensity;
uniform float uRot;
uniform int uCount;
uniform vec3 uC[${MAX_PANELS}];
uniform vec3 uN[${MAX_PANELS}];
uniform vec3 uX[${MAX_PANELS}];
uniform vec3 uY[${MAX_PANELS}];
uniform vec2 uHalf[${MAX_PANELS}];
uniform vec3 uRad[${MAX_PANELS}];
void main() {
  float phi = (vUv.x - 0.5) * 6.28318531;
  float lat = (vUv.y - 0.5) * 3.14159265;
  vec3 dir = vec3(cos(phi) * cos(lat), sin(lat), sin(phi) * cos(lat));
  vec3 col = texture2D(tHdri, vec2(vUv.x - uRot / 6.28318531, vUv.y)).rgb * uIntensity;
  for (int i = 0; i < ${MAX_PANELS}; i++) {
    if (i >= uCount) break;
    float dn = dot(dir, uN[i]);
    if (dn >= 0.0) continue;               // panel only emits toward its target side
    float tt = dot(uC[i], uN[i]) / dn;
    if (tt <= 0.0) continue;
    vec3 q = dir * tt - uC[i];
    if (abs(dot(q, uX[i])) < uHalf[i].x && abs(dot(q, uY[i])) < uHalf[i].y) col += uRad[i];
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function linearRGB(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function hdrTexture(hdr) {
  const half = new Uint16Array(hdr.data.length);
  for (let i = 0; i < hdr.data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(hdr.data[i], 65000));
  const tex = new THREE.DataTexture(half, hdr.width, hdr.height, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// HDRI (+ analytic rectangular light panels) -> equirect -> PMREM -> scene.environment. Background stays a flat colour.
export async function loadEnv(stage, env, base) {
  const { renderer, scene } = stage;
  const hdri = hdrTexture(await fetchHDR(new URL(env.hdri, base).href));
  const W = env.size ?? 4096, H = W / 2;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const panels = (env.panels || []).slice(0, MAX_PANELS);
  const v3 = () => Array.from({ length: MAX_PANELS }, () => new THREE.Vector3());
  const u = {
    tHdri: { value: hdri }, uIntensity: { value: env.intensity ?? 1 }, uRot: { value: env.rotation ?? 0 }, uCount: { value: panels.length },
    uC: { value: v3() }, uN: { value: v3() }, uX: { value: v3() }, uY: { value: v3() },
    uHalf: { value: Array.from({ length: MAX_PANELS }, () => new THREE.Vector2()) }, uRad: { value: v3() },
  };
  panels.forEach((p, i) => {
    const b = panelBasis(p.pos, p.target);
    u.uC.value[i].fromArray(p.pos); u.uN.value[i].fromArray(b.n); u.uX.value[i].fromArray(b.x); u.uY.value[i].fromArray(b.y);
    u.uHalf.value[i].set(p.size[0] / 2, p.size[1] / 2);
    const c = linearRGB(p.color ?? '#ffffff');
    u.uRad.value[i].set(c[0] * p.strength, c[1] * p.strength, c[2] * p.strength);
  });
  const mat = new THREE.ShaderMaterial({ vertexShader: EQ_VERT, fragmentShader: EQ_FRAG, uniforms: u, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const tmp = new THREE.Scene(); tmp.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(tmp, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(rt.texture);
  pmrem.dispose(); rt.dispose(); hdri.dispose(); mat.dispose();
  scene.environment = envRT.texture;
  scene.background = new THREE.Color(env.background ?? '#000000');
  stage._setEnvRT?.(envRT);
  return envRT;
}

const texCache = new Map();
function loadTex(url, srgb, repeat) {
  const key = url + '|' + srgb + '|' + repeat;
  if (!texCache.has(key)) {
    texCache.set(key, new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (repeat) t.repeat.set(repeat[0], repeat[1]);
      t.anisotropy = 8;
      res(t);
    }, undefined, rej)));
  }
  return texCache.get(key);
}

// Realtime thin glass: reflections are added at full strength (not scaled by opacity) and the background is dimmed by a
// Fresnel-driven alpha, clear face-on and denser at grazing edges. fresnelAlpha = [faceOn, edge, power].
function glassBlend(m, [a0, a1, pw = 3]) {
  m.transparent = true; m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `float vcFr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), ${pw.toFixed(3)});
      diffuseColor.a = mix(${a0.toFixed(4)}, ${a1.toFixed(4)}, vcFr);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'vcglass' + a0 + a1 + pw;
}

export async function makeMaterials(specs, base) {
  const out = {};
  for (const [name, raw] of Object.entries(specs)) {
    const s = { ...raw, ...(raw.three || {}) };
    const m = new THREE.MeshPhysicalMaterial({
      color: s.color ?? '#ffffff', metalness: s.metalness ?? 0, roughness: s.roughness ?? 0.5,
      ior: s.ior ?? 1.5, transmission: s.transmission ?? 0, thickness: s.thickness ?? 0,
      clearcoat: s.clearcoat ?? 0, clearcoatRoughness: s.clearcoatRoughness ?? 0,
      emissive: s.emissive ?? '#000000', emissiveIntensity: s.emissiveIntensity ?? 0,
      transparent: !!s.transparent, opacity: s.opacity ?? 1, side: s.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      envMapIntensity: s.envIntensity ?? 1, specularIntensity: s.specularIntensity ?? 1,
    });
    if (s.attenuationColor) { m.attenuationColor = new THREE.Color(s.attenuationColor); m.attenuationDistance = s.attenuationDistance ?? Infinity; }
    if (s.iridescence) { m.iridescence = s.iridescence; m.iridescenceIOR = s.iridescenceIOR ?? 1.3; m.iridescenceThicknessRange = [s.filmNm ?? 400, s.filmNm ?? 400]; }
    if (s.anisotropy) { m.anisotropy = s.anisotropy; m.anisotropyRotation = s.anisotropyRotation ?? 0; }
    const rep = s.uvScale;
    if (s.map) m.map = await loadTex(new URL(s.map, base).href, true, rep);
    if (s.roughnessMap) m.roughnessMap = await loadTex(new URL(s.roughnessMap, base).href, false, rep);
    if (s.normalMap) { m.normalMap = await loadTex(new URL(s.normalMap, base).href, false, rep); m.normalScale = new THREE.Vector2(s.normalScale ?? 1, s.normalScale ?? 1); }
    if (s.fresnelAlpha) glassBlend(m, s.fresnelAlpha);
    m.userData.spec = s;
    out[name] = m;
  }
  return out;
}

// Build nodes and lights into stage.scene. Returns { nodes, lights } keyed by name for applyPose.
export function buildScene(stage, built, mats) {
  const nodes = {}, lights = {};
  for (const n of built.nodes) {
    let obj;
    if (n.geometry) {
      obj = new THREE.Mesh(n.geometry, mats[n.material]);
      if (!obj.material) throw new Error(`node ${n.name}: unknown material ${n.material}`);
      const spec = obj.material.userData.spec || {};
      obj.castShadow = n.castShadow ?? spec.castShadow ?? true;
      obj.receiveShadow = n.receiveShadow ?? true;
      if (spec.shadowOpacity != null && spec.shadowOpacity < 1) {
        // partial shadow for glass and water: hashed alpha in the shadow pass only
        obj.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaHash: true, transparent: false, opacity: spec.shadowOpacity });
      }
      // glass is drawn after DOF/AO by default (in-focus glass over a blurred background); afterPost: false opts out
      obj.userData.afterPost = spec.afterPost ?? !!spec.fresnelAlpha;
      if (n.renderOrder != null) obj.renderOrder = n.renderOrder;
    } else {
      obj = new THREE.Group();
    }
    obj.name = n.name;
    if (n.pos) obj.position.fromArray(n.pos);
    if (n.rot) obj.rotation.set(n.rot[0], n.rot[1], n.rot[2], 'XYZ');
    if (n.scale != null) Array.isArray(n.scale) ? obj.scale.fromArray(n.scale) : obj.scale.setScalar(n.scale);
    (n.parent ? nodes[n.parent] : stage.scene).add(obj);
    nodes[n.name] = obj;
  }
  for (const l of built.lights || []) {
    if (l.type !== 'spot') throw new Error('scene3d: only spot lights are supported');
    const s = new THREE.SpotLight(l.color ?? '#ffffff', l.intensity ?? 10, 0, l.angle ?? 0.5, l.penumbra ?? 0.3, 2);
    s.castShadow = l.castShadow ?? true;
    s.shadow.mapSize.set(l.shadowMap ?? 2048, l.shadowMap ?? 2048);
    s.shadow.camera.near = l.near ?? 0.05;
    s.shadow.camera.far = l.far ?? 20;
    s.shadow.bias = l.bias ?? -0.0002;
    s.shadow.normalBias = l.normalBias ?? 0.002;
    s.shadow.radius = l.shadowRadius ?? 4;
    s.shadow.blurSamples = l.blurSamples ?? 16;
    stage.scene.add(s, s.target);
    s.userData.spec = l;
    lights[l.name] = s;
  }
  return { nodes, lights };
}

export function applyPose(stage, handles, p) {
  const cam = stage.camera;
  cam.position.fromArray(p.camera.pos);
  cam.fov = p.camera.fov;
  cam.up.set(0, 1, 0);
  cam.lookAt(new THREE.Vector3().fromArray(p.camera.target));
  if (p.camera.roll) cam.rotateZ(p.camera.roll);
  cam.updateProjectionMatrix();
  if (stage.post.dof !== undefined && p.camera.fStop) stage.post.dof = { focus: p.camera.focus, fStop: p.camera.fStop, maxRadius: p.camera.maxBlur ?? 28 };
  for (const [name, q] of Object.entries(p.nodes || {})) {
    const o = handles.nodes[name];
    if (!o) continue;
    if (q.pos) o.position.fromArray(q.pos);
    if (q.rot) o.rotation.set(q.rot[0], q.rot[1], q.rot[2], 'XYZ');
    if (q.scale != null) Array.isArray(q.scale) ? o.scale.fromArray(q.scale) : o.scale.setScalar(q.scale);
    if (q.visible != null) o.visible = q.visible;
  }
  for (const [name, q] of Object.entries(p.lights || {})) {
    const s = handles.lights[name];
    if (!s) continue;
    if (q.pos) s.position.fromArray(q.pos);
    if (q.target) s.target.position.fromArray(q.target);
    if (q.intensity != null) s.intensity = q.intensity;
    if (q.color) s.color.set(q.color);
  }
}

// Route-A-only grounding: render the objects from below into a darkness map, blur it, lay it on the ground.
// Path tracing gets this for free; a rasteriser lit mostly by an environment map otherwise leaves objects floating.
const BLUR_FRAG = `
precision highp float; varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uDir;
void main() {
  vec4 s = vec4(0.0); float w = 0.0;
  for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 18.0); s += texture2D(tIn, vUv + uDir * float(i)) * k; w += k; }
  gl_FragColor = s / w;
}`;
export function contactShadow(stage, { center = [0, 0, 0], size = [1, 1], height = 0.05, opacity = 0.8, darkness = 1.2, blur = 1.5, res = 1024, ignore = [] } = {}) {
  const { renderer, scene } = stage;
  const rtOpt = { depthBuffer: true };
  const rtA = new THREE.WebGLRenderTarget(res, Math.round(res * size[1] / size[0]), rtOpt);
  const rtB = new THREE.WebGLRenderTarget(rtA.width, rtA.height, rtOpt);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: rtA.texture, transparent: true, opacity, depthWrite: false, color: 0x000000 }));
  plane.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor = vec4(0.0, 0.0, 0.0, texture2D(map, vMapUv).a);'); };
  plane.position.set(center[0], center[1] + 0.0002, center[2]);
  plane.renderOrder = 1;
  scene.add(plane);
  const cam = new THREE.OrthographicCamera(-size[0] / 2, size[0] / 2, size[1] / 2, -size[1] / 2, 0, height);
  cam.position.set(center[0], center[1], center[2]);
  cam.rotation.x = Math.PI / 2; // look up
  cam.scale.y = -1;             // keep texture v aligned with the ground plane's uv
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
  depthMat.onBeforeCompile = (sh) => {
    sh.uniforms.uDark = { value: darkness };
    sh.fragmentShader = 'uniform float uDark;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * uDark );');
  };
  depthMat.side = THREE.DoubleSide;
  const blurMat = new THREE.ShaderMaterial({ vertexShader: EQ_VERT, fragmentShader: BLUR_FRAG, uniforms: { tIn: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat); quad.frustumCulled = false;
  const blurScene = new THREE.Scene(); blurScene.add(quad);
  const orth = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return function update() {
    const bg = scene.background, om = scene.overrideMaterial;
    const hidden = [plane, ...ignore].map((o) => [o, o.visible]);
    hidden.forEach(([o]) => { o.visible = false; });
    scene.background = null; scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    scene.background = bg; scene.overrideMaterial = om;
    hidden.forEach(([o, v]) => { o.visible = v; });
    for (let i = 0; i < 2; i++) {
      blurMat.uniforms.tIn.value = rtA.texture; blurMat.uniforms.uDir.value.set(blur / rtA.width, 0);
      renderer.setRenderTarget(rtB); renderer.render(blurScene, orth);
      blurMat.uniforms.tIn.value = rtB.texture; blurMat.uniforms.uDir.value.set(0, blur / rtA.height);
      renderer.setRenderTarget(rtA); renderer.render(blurScene, orth);
    }
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
  };
}

// Route B: show pre-rendered linear Cycles frames (Radiance .hdr) through the same post chain.
export function platePlayer(stage, dir, fps, base) {
  const scene = stage.scene;
  for (const c of [...scene.children]) scene.remove(c);
  scene.background = null;
  scene.environment = null;
  const mat = new THREE.ShaderMaterial({
    vertexShader: EQ_VERT,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tPlate; void main() { gl_FragColor = vec4(texture2D(tPlate, vUv).rgb, 1.0); }`,
    uniforms: { tPlate: { value: null } }, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  stage.post.dof = null;
  let shown = -1, tex = null;
  return async function show(t) {
    const f = Math.round(t * fps + 1e-6) + 1;
    if (f !== shown) {
      const url = new URL(`${dir}/f_${String(f).padStart(4, '0')}.hdr`, base).href;
      const res = await fetch(url);
      if (!res.ok) throw new Error('missing plate ' + url);
      const hdr = parseRGBE(await res.arrayBuffer());
      const data = new Float32Array(hdr.data.length);
      data.set(hdr.data);
      if (tex) tex.dispose();
      tex = new THREE.DataTexture(data, hdr.width, hdr.height, THREE.RGBAFormat, THREE.FloatType);
      tex.minFilter = tex.magFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      mat.uniforms.tPlate.value = tex;
      shown = f;
    }
  };
}

// ---- page bootstraps
function mount(stage, W, H) {
  document.body.style.margin = '0';
  document.body.style.background = '#000';
  stage.canvas.style.cssText = `display:block;width:${W}px;height:${H}px`;
  document.body.appendChild(stage.canvas);
}

export async function liveScene(S, sceneUrl) {
  const { width: W, height: H, duration, fps } = S.META;
  const stage = createStage3D(W, H, { fov: 30, near: 0.005, far: 30, ...S.POST, dof: {}, ao: (S.THREE_EXTRAS || {}).ao || null });
  stage.renderer.shadowMap.type = (S.THREE_EXTRAS || {}).shadowType === 'pcf' ? THREE.PCFShadowMap : THREE.VSMShadowMap;
  mount(stage, W, H);
  const env = { ...S.ENV, ...(S.ENV.three || {}) };
  await loadEnv(stage, env, sceneUrl);
  const mats = await makeMaterials(S.MATERIALS, sceneUrl);
  const h = buildScene(stage, S.build(THREE), mats);
  const x = S.THREE_EXTRAS || {};
  // fake bounce: diffuse-only hemisphere fills whose intensity follows the key lights (path tracing gets this for free)
  const fills = (x.fills || []).map((f) => { const l = new THREE.HemisphereLight(f.sky ?? '#ffffff', f.ground ?? f.sky ?? '#ffffff', 0); stage.scene.add(l); return [l, f]; });
  const updFills = (t) => { for (const [l, f] of fills) l.intensity = f.at ? f.at(t) : (f.base ?? 0) + Object.entries(f.follow || {}).reduce((a, [n, k]) => a + k * (h.lights[n]?.intensity ?? 0), 0); };
  const cs = x.contact ? contactShadow(stage, { ...x.contact, ignore: (x.contact.ignore || []).map((n) => h.nodes[n]) }) : null;
  // debug knobs: ?ao=radius,intensity  ?nodof=1  ?dofs=maxSamples,pxPerSample,seed  ?hide=Name1,Name2
  const q = new URLSearchParams(window.__DBG || location.search);
  if (q.get('ao')) { const [r, i] = q.get('ao').split(',').map(Number); stage.post.ao = { radius: r, intensity: i ?? 1 }; }
  if (q.get('nofill')) fills.length = 0;
  for (const n of (q.get('hide') || '').split(',').filter(Boolean)) if (h.nodes[n]) h.nodes[n].visible = false;
  const seek = (t) => { applyPose(stage, h, S.pose(t)); if (q.get('nodof')) stage.post.dof = {}; else if (q.get('dofs')) { const [m, p, sd] = q.get('dofs').split(',').map(Number); Object.assign(stage.post.dof, { maxSamples: m, pxPerSample: p, seed: sd || 0 }); } updFills(t); if (cs) cs(); stage.render(t); };
  seek(0);
  register({ duration, fps, width: W, height: H, seek });
  return { stage, handles: h };
}

export async function cyclesPlates(S, platesDir, base) {
  const { width: W, height: H, duration, fps } = S.META;
  const stage = createStage3D(W, H, { ...S.POST });
  mount(stage, W, H);
  const plate = platePlayer(stage, platesDir, fps, base);
  const seek = async (t) => { await plate(t); stage.render(t); };
  await seek(0).catch(() => {}); // frame 1 may not be rendered yet when previewing single stills
  register({ duration, fps, width: W, height: H, seek });
}
