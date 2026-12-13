// stage3d.js — Tier-2 3D PBR, procedural HDR studio lightformers, InstancedMesh choreography,
// and multi-pass HDR Mipmap Bloom + ACES Filmic + Chromatic Dispersion post-processing (Three.js r160).
// Pure functions of `t` inside `seek(t)`: works offline over `file://` with zero external HDRI downloads,
// scales automatically with `render.mjs --draft`, and degrades safely under `VC_SOFTWARE_GL=1`.
import * as THREE from './vendor/three/three.module.min.js';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';

export { THREE, GLTFLoader };

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Pass 0: Karis-weighted 4-tap HDR prefilter + soft-knee threshold (prevents sub-pixel specular firefly strobing).
const PREFILTER_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uTexel;
uniform float uThreshold;
uniform float uKnee;
uniform float uClampMax;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 softThreshold(vec3 c) {
  float br = max(max(c.r, c.g), c.b);
  float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  rq = (rq * rq) / (4.0 * uKnee + 1e-5);
  float w = max(rq, br - uThreshold) / max(br, 1e-5);
  return min(c * max(0.0, w), vec3(uClampMax));
}

void main() {
  vec2 o = uTexel * 0.5;
  vec3 c0 = texture2D(tInput, vUv + vec2(-o.x, -o.y)).rgb;
  vec3 c1 = texture2D(tInput, vUv + vec2( o.x, -o.y)).rgb;
  vec3 c2 = texture2D(tInput, vUv + vec2(-o.x,  o.y)).rgb;
  vec3 c3 = texture2D(tInput, vUv + vec2( o.x,  o.y)).rgb;
  float w0 = 1.0 / (1.0 + luma(c0));
  float w1 = 1.0 / (1.0 + luma(c1));
  float w2 = 1.0 / (1.0 + luma(c2));
  float w3 = 1.0 / (1.0 + luma(c3));
  vec3 avg = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / max(1e-5, w0 + w1 + w2 + w3);
  gl_FragColor = vec4(softThreshold(avg), 1.0);
}`;

// 9-tap tent/box downsample
const DOWNSAMPLE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uTexel;
void main() {
  vec2 d = uTexel;
  vec3 s = texture2D(tInput, vUv).rgb * 4.0;
  s += texture2D(tInput, vUv + vec2(-d.x, -d.y)).rgb;
  s += texture2D(tInput, vUv + vec2( d.x, -d.y)).rgb;
  s += texture2D(tInput, vUv + vec2(-d.x,  d.y)).rgb;
  s += texture2D(tInput, vUv + vec2( d.x,  d.y)).rgb;
  s += texture2D(tInput, vUv + vec2( 0.0, -d.y)).rgb * 2.0;
  s += texture2D(tInput, vUv + vec2( 0.0,  d.y)).rgb * 2.0;
  s += texture2D(tInput, vUv + vec2(-d.x,  0.0)).rgb * 2.0;
  s += texture2D(tInput, vUv + vec2( d.x,  0.0)).rgb * 2.0;
  gl_FragColor = vec4(s / 16.0, 1.0);
}`;

// 9-tap tent upsample + blend with current pyramid level
const UPSAMPLE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 uTexel;
uniform float uRadius;
void main() {
  vec2 d = uTexel * 1.25;
  vec3 b = texture2D(tLow, vUv).rgb * 4.0;
  b += texture2D(tLow, vUv + vec2(-d.x,  0.0)).rgb * 2.0;
  b += texture2D(tLow, vUv + vec2( d.x,  0.0)).rgb * 2.0;
  b += texture2D(tLow, vUv + vec2( 0.0, -d.y)).rgb * 2.0;
  b += texture2D(tLow, vUv + vec2( 0.0,  d.y)).rgb * 2.0;
  b += texture2D(tLow, vUv + vec2(-d.x, -d.y)).rgb;
  b += texture2D(tLow, vUv + vec2( d.x, -d.y)).rgb;
  b += texture2D(tLow, vUv + vec2(-d.x,  d.y)).rgb;
  b += texture2D(tLow, vUv + vec2( d.x,  d.y)).rgb;
  vec3 lowBlur = b / 16.0;
  vec3 hi = texture2D(tHigh, vUv).rgb;
  gl_FragColor = vec4(mix(hi, hi + lowBlur, uRadius), 1.0);
}`;

// Final composite: optional radial chromatic dispersion + linear HDR bloom + ACES Filmic + vignette + deterministic grain + sRGB OETF
const COMPOSITE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tBase;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uExposure;
uniform float uDispersion;
uniform float uVignette;
uniform float uGrain;
uniform float uSeed;

vec3 acesFilmic(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 centered = vUv - 0.5;
  float r2 = dot(centered, centered);
  vec3 base;
  if (uDispersion > 1e-4) {
    vec2 shift = centered * r2 * uDispersion * 0.035;
    base.r = texture2D(tBase, clamp(vUv + shift, 0.001, 0.999)).r;
    base.g = texture2D(tBase, vUv).g;
    base.b = texture2D(tBase, clamp(vUv - shift, 0.001, 0.999)).b;
  } else {
    base = texture2D(tBase, vUv).rgb;
  }
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  vec3 hdr = max(vec3(0.0), (base + bloom * uBloom) * uExposure);
  vec3 mapped = acesFilmic(hdr);
  if (uVignette > 1e-4) {
    float vig = clamp(1.0 - uVignette * smoothstep(0.12, 0.68, r2), 0.0, 1.0);
    mapped *= vig;
  }
  vec3 srgb = linearToSrgb(mapped);
  if (uGrain > 1e-4) {
    float n = hash12(gl_FragCoord.xy + vec2(uSeed * 97.0, uSeed * 61.0)) - 0.5;
    srgb = clamp(srgb + n * uGrain, 0.0, 1.0);
  }
  gl_FragColor = vec4(srgb, 1.0);
}`;

// Optional thin-lens depth of field: scatter-as-gather disc blur driven by a separate depth pass.
// CoC radius in px = uK * |d - focus| / d (uK from focal length, f-stop and sensor height), capped at uMaxR.
const DOF_COMMON = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uFocus;
uniform float uK;
uniform float uMaxR;
float viewDist(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}
float cocR(float d) { return min(uMaxR, uK * abs(d - uFocus) / max(d, 1e-4)); }
`;
// Pass 1: largest CoC inside each 16x16 px tile. Pass 2: spread it to the tiles a blur that size can reach.
const DOF_TILE = 16;
const DOF_TILE_FRAG = DOF_COMMON + /* glsl */ `
uniform vec2 uTiles;
void main() {
  vec2 origin = floor(vUv * uTiles) * 16.0;
  float m = 0.0;
  for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) m = max(m, cocR(viewDist((origin + vec2(float(i), float(j)) + 0.5) * uTexel)));
  gl_FragColor = vec4(m / max(uMaxR, 1e-3), 0.0, 0.0, 1.0); // normalised: 8-bit targets on software GL
}`;
const DOF_DILATE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tTile;
uniform vec2 uTileTexel;
uniform float uReach;
void main() {
  float m = 0.0;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    if (abs(float(i)) > uReach || abs(float(j)) > uReach) continue;
    m = max(m, texture2D(tTile, vUv + vec2(float(i), float(j)) * uTileTexel).r);
  }
  gl_FragColor = vec4(m, 0.0, 0.0, 1.0);
}`;
// Pass 3: gather. Taps cover only the radius that can reach this pixel (its own CoC or the largest in the tile
// neighbourhood), about one tap per uPxPerTap px of disc, capped at uMaxTaps. The pattern rotates per pixel and per
// subframe (uSeed), so --shutter averaging also averages the sampling noise.
const DOF_FRAG = DOF_COMMON + /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tTile;
uniform float uSeed;
uniform float uPxPerTap;
uniform float uMaxTaps;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float d0 = viewDist(vUv);
  float c0 = cocR(d0);
  float R = min(uMaxR, max(c0, texture2D(tTile, vUv).r * uMaxR));
  vec3 c = texture2D(tColor, vUv).rgb;
  if (R < 0.5) { gl_FragColor = vec4(c, 1.0); return; }
  // Monte Carlo over the R disc: each pixel spreads its light over pi*c^2, each tap stands for pi*R^2/n px
  float n = clamp(ceil(3.14159265 * R * R / uPxPerTap), 16.0, uMaxTaps);
  float tapArea = R * R / n;
  float wsum = 1.0 / (3.14159265 * max(c0 * c0, 0.25));
  vec3 acc = c * wsum;
  float rot = hash12(gl_FragCoord.xy + vec2(uSeed * 13.17, uSeed * 7.31)) * 6.2831853;
  for (int i = 0; i < 1024; i++) {
    float fi = float(i) + 0.5;
    if (fi > n) break;
    float r = sqrt(fi / n) * R;
    float a = fi * 2.39996323 + rot;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
    float ds = viewDist(uv);
    float cs = cocR(ds);
    // a farther sample may only spread as far as this pixel's own blur (keeps sharp foreground edges clean)
    float reach = ds > d0 ? min(cs, c0) : cs;
    float w = clamp(reach - r + 1.0, 0.0, 1.0) * tapArea / max(cs * cs, 0.25);
    acc += texture2D(tColor, uv).rgb * w;
    wsum += w;
  }
  gl_FragColor = vec4(acc / wsum, 1.0);
}`;

// Optional screen-space ambient occlusion from the same depth pre-pass (rasteriser stand-in for path-traced occlusion:
// cavities, button seams, contact lines). Normals are rebuilt from depth; result is blurred depth-aware, then multiplied in.
const AO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform vec2 uTanHalf;
uniform float uRadius;
uniform float uSeed;

float viewDist(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}
vec3 viewPos(vec2 uv) {
  float d = viewDist(uv);
  return vec3((uv * 2.0 - 1.0) * uTanHalf * d, -d);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  float raw = texture2D(tDepth, vUv).x;
  if (raw >= 1.0) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPos(vUv);
  vec3 px1 = viewPos(vUv + vec2(uTexel.x, 0.0)) - p, px0 = p - viewPos(vUv - vec2(uTexel.x, 0.0));
  vec3 py1 = viewPos(vUv + vec2(0.0, uTexel.y)) - p, py0 = p - viewPos(vUv - vec2(0.0, uTexel.y));
  vec3 dx = abs(px1.z) < abs(px0.z) ? px1 : px0;
  vec3 dy = abs(py1.z) < abs(py0.z) ? py1 : py0;
  vec3 n = normalize(cross(dx, dy));
  if (dot(n, -p) < 0.0) n = -n;
  vec3 t = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, t);
  float rot = hash12(gl_FragCoord.xy + uSeed) * 6.2831853;
  float occ = 0.0;
  const int N = 24;
  for (int i = 0; i < N; i++) {
    float fi = float(i) + 0.5;
    float r = uRadius * mix(0.08, 1.0, pow(fi / float(N), 1.6));
    float a = fi * 2.39996323 + rot;
    float cz = 1.0 - fi / float(N);                       // cosine-ish spread toward the normal
    vec3 dir = normalize(t * cos(a) * sqrt(1.0 - cz * cz) + b * sin(a) * sqrt(1.0 - cz * cz) + n * max(cz, 0.15));
    vec3 s = p + dir * r;
    vec2 suv = (s.xy / -s.z) / uTanHalf * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.y < 0.0 || suv.x > 1.0 || suv.y > 1.0) continue;
    float sceneD = viewDist(suv);
    float diff = -s.z - sceneD;                            // > 0: geometry in front of the sample point
    occ += step(0.02 * r, diff) * smoothstep(0.0, 1.0, r / max(diff, 1e-6) * 0.6);
  }
  gl_FragColor = vec4(vec3(1.0 - occ / float(N)), 1.0);
}`;

const AO_BLUR_APPLY_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uIntensity;
float viewDist(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}
void main() {
  float d0 = viewDist(vUv);
  float s = 0.0, w = 0.0;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
    vec2 uv = vUv + vec2(float(x), float(y)) * uTexel * 2.0;
    float k = exp(-abs(viewDist(uv) - d0) / (0.02 * d0)) * exp(-float(x * x + y * y) / 12.0);
    s += texture2D(tAO, uv).r * k; w += k;
  }
  float ao = mix(1.0, s / max(w, 1e-5), uIntensity);
  gl_FragColor = vec4(texture2D(tColor, vUv).rgb * ao, 1.0);
}`;

function makePostPass(frag, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: frag,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

// Create a complete 3D PBR + HDR Bloom + ACES Filmic stage.
// Renders into `stage.canvas` (mount in DOM or draw into 2D canvas via `ctx.drawImage(stage.canvas, 0, 0, W, H)`).
export function createStage3D(width = 1920, height = 1080, {
  canvas = null,
  fov = 38,
  near = 0.1,
  far = 220,
  bg = '#090b10',
  scale = undefined,
  exposure = 1.0,
  bloom = 0.42,
  bloomThreshold = 0.92,
  bloomKnee = 0.35,
  bloomRadius = 0.68,
  bloomClamp = 9.0,
  dispersion = 0.0,
  vignette = 0.2,
  grain = 0.02,
  dof = null,
  ao = null,
} = {}) {
  const dprCap = typeof window !== 'undefined' && window.devicePixelRatio ? Math.min(1, window.devicePixelRatio) : 1;
  const renderScale = Math.max(0.2, Math.min(2, scale ?? dprCap));
  const rw = Math.max(2, Math.round(width * renderScale));
  const rh = Math.max(2, Math.round(height * renderScale));

  const domCanvas = canvas || document.createElement('canvas');
  domCanvas.width = rw;
  domCanvas.height = rh;

  const renderer = new THREE.WebGLRenderer({
    canvas: domCanvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(rw, rh, false);
  // Keep internal scene rendering strictly linear HDR; tone mapping + sRGB happen once in COMPOSITE_FRAG.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const glRendererName = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  const isSoftwareGL = /SwiftShader|llvmpipe|Software/i.test(glRendererName);
  const hasFloatBuffer = !!gl.getExtension('EXT_color_buffer_float');
  const rtType = hasFloatBuffer ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const msaaSamples = !isSoftwareGL && hasFloatBuffer ? Math.min(4, renderer.capabilities.maxSamples || 0) : 0;

  const scene = new THREE.Scene();
  if (bg !== null) scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, width / height, near, far);
  camera.position.set(0, 0.8, 6.2);

  const rtOpts = { type: rtType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const hdrTarget = new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, depthBuffer: true, samples: msaaSamples });

  const levels = 5;
  const downTargets = [];
  const upTargets = [];
  let mw = rw, mh = rh;
  for (let i = 0; i < levels; i++) {
    mw = Math.max(2, mw >> 1);
    mh = Math.max(2, mh >> 1);
    downTargets.push(new THREE.WebGLRenderTarget(mw, mh, rtOpts));
    if (i < levels - 1) upTargets.push(new THREE.WebGLRenderTarget(mw, mh, rtOpts));
  }

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  postScene.add(quad);

  const prefilterMat = makePostPass(PREFILTER_FRAG, {
    tInput: { value: null },
    uTexel: { value: new THREE.Vector2(1 / rw, 1 / rh) },
    uThreshold: { value: bloomThreshold },
    uKnee: { value: bloomKnee },
    uClampMax: { value: bloomClamp },
  });
  const downMat = makePostPass(DOWNSAMPLE_FRAG, {
    tInput: { value: null },
    uTexel: { value: new THREE.Vector2(1, 1) },
  });
  const upMat = makePostPass(UPSAMPLE_FRAG, {
    tLow: { value: null },
    tHigh: { value: null },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: bloomRadius },
  });
  const compMat = makePostPass(COMPOSITE_FRAG, {
    tBase: { value: hdrTarget.texture },
    tBloom: { value: upTargets[0].texture },
    uBloom: { value: bloom },
    uExposure: { value: exposure },
    uDispersion: { value: dispersion },
    uVignette: { value: vignette },
    uGrain: { value: grain },
    uSeed: { value: 0 },
  });

  // dof: null (off) or { focus: metres to the focal plane, fStop: 2.8, sensor: 24 (mm, vertical), maxRadius: 24 (px at 1080p), unit: 1 (metres per scene unit),
  //       maxSamples: cap on taps per pixel (512 on a GPU, 64 under software GL) }
  // ao:  null (off) or { radius: scene units (e.g. 0.004 for a phone, 0.3 for a room), intensity: 0..1 }
  const post = { exposure, bloom, bloomThreshold, bloomKnee, bloomRadius, bloomClamp, dispersion, vignette, grain, dof, ao };
  let fx = null;
  function fxResources() {
    if (fx) return fx;
    const depthRT = new THREE.WebGLRenderTarget(rw, rh, { depthBuffer: true });
    depthRT.depthTexture = new THREE.DepthTexture(rw, rh, THREE.FloatType);
    const texel = new THREE.Vector2(1 / rw, 1 / rh);
    const tw = Math.ceil(rw / DOF_TILE), th = Math.ceil(rh / DOF_TILE);
    const tileOpts = { type: rtType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false };
    const tileRT = new THREE.WebGLRenderTarget(tw, th, tileOpts), tileRT2 = new THREE.WebGLRenderTarget(tw, th, tileOpts);
    fx = {
      depthRT,
      depthMat: new THREE.MeshBasicMaterial({ colorWrite: false }),
      dofRT: new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, depthBuffer: true, samples: msaaSamples }),
      aoRT: new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, type: THREE.UnsignedByteType }),
      aoColorRT: new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, depthBuffer: true, samples: msaaSamples }),
      depthFillMat: new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT, uniforms: { tDepth: { value: depthRT.depthTexture } },
        fragmentShader: 'uniform sampler2D tDepth; varying vec2 vUv; void main() { gl_FragDepth = texture2D(tDepth, vUv).x; }',
        colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth,
      }),
      dofMat: makePostPass(DOF_FRAG, {
        tColor: { value: null }, tDepth: { value: depthRT.depthTexture }, uTexel: { value: texel },
        uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 1 }, uK: { value: 0 }, uMaxR: { value: 24 },
        tTile: { value: tileRT2.texture }, uSeed: { value: 0 }, uPxPerTap: { value: 2 }, uMaxTaps: { value: 512 },
      }),
      tileRT, tileRT2,
      tileMat: makePostPass(DOF_TILE_FRAG, {
        tDepth: { value: depthRT.depthTexture }, uTexel: { value: texel }, uTiles: { value: new THREE.Vector2(tw, th) },
        uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 1 }, uK: { value: 0 }, uMaxR: { value: 24 },
      }),
      dilateMat: makePostPass(DOF_DILATE_FRAG, { tTile: { value: tileRT.texture }, uTileTexel: { value: new THREE.Vector2(1 / tw, 1 / th) }, uReach: { value: 2 } }),
      aoMat: makePostPass(AO_FRAG, {
        tDepth: { value: depthRT.depthTexture }, uTexel: { value: texel }, uNear: { value: 0.1 }, uFar: { value: 100 },
        uTanHalf: { value: new THREE.Vector2() }, uRadius: { value: 0.1 }, uSeed: { value: 0 },
      }),
      aoApplyMat: makePostPass(AO_BLUR_APPLY_FRAG, {
        tColor: { value: null }, tAO: { value: null }, tDepth: { value: depthRT.depthTexture }, uTexel: { value: texel },
        uNear: { value: 0.1 }, uFar: { value: 100 }, uIntensity: { value: 1 },
      }),
    };
    return fx;
  }
  function renderDepth(R, overlay) {
    const bg = scene.background, om = scene.overrideMaterial, su = renderer.shadowMap.autoUpdate;
    scene.background = null; scene.overrideMaterial = R.depthMat; renderer.shadowMap.autoUpdate = false;
    for (const o of overlay) o.visible = false;
    renderer.setRenderTarget(R.depthRT);
    renderer.clear();
    renderer.render(scene, camera);
    for (const o of overlay) o.visible = true;
    scene.background = bg; scene.overrideMaterial = om; renderer.shadowMap.autoUpdate = su;
  }
  // Objects with userData.afterPost (in-focus glass) are drawn after AO and DOF, straight onto the processed image:
  // what is seen through them gets blurred, they stay sharp. Depth is seeded from the scene depth so they still occlude.
  function drawOverlay(baseTex, overlay) {
    let out = hdrTarget;
    if (baseTex !== hdrTarget.texture) {
      const R = fxResources();
      out = baseTex === R.dofRT.texture ? R.dofRT : R.aoColorRT;
      renderer.setRenderTarget(out);
      quad.material = R.depthFillMat;
      const ac0 = renderer.autoClear; renderer.autoClear = false;
      renderer.render(postScene, postCam);
      renderer.autoClear = ac0;
    }
    const ac = renderer.autoClear, su = renderer.shadowMap.autoUpdate, bg = scene.background, mask = camera.layers.mask;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.background = null;
    camera.layers.set(30);
    for (const o of overlay) o.layers.enable(30);
    renderer.setRenderTarget(out);
    renderer.render(scene, camera);
    for (const o of overlay) o.layers.disable(30);
    camera.layers.mask = mask; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = su; scene.background = bg;
  }
  function postFx(src, t, overlay = []) {
    const d = post.dof, a = post.ao;
    const useDof = !!(d && d.fStop > 0 && d.focus > 0), useAo = !!(a && a.radius > 0 && (a.intensity ?? 1) > 0);
    if (!useDof && !useAo) return src;
    const R = fxResources();
    renderDepth(R, overlay);
    let tex = src;
    if (useAo) {
      const u = R.aoMat.uniforms;
      u.uNear.value = camera.near; u.uFar.value = camera.far; u.uRadius.value = a.radius; u.uSeed.value = Math.round(t * 60) % 997;
      const th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      u.uTanHalf.value.set(th * camera.aspect, th);
      quad.material = R.aoMat;
      renderer.setRenderTarget(R.aoRT);
      renderer.render(postScene, postCam);
      const v = R.aoApplyMat.uniforms;
      v.tColor.value = tex; v.tAO.value = R.aoRT.texture; v.uNear.value = camera.near; v.uFar.value = camera.far; v.uIntensity.value = a.intensity ?? 1;
      quad.material = R.aoApplyMat;
      renderer.setRenderTarget(R.aoColorRT);
      renderer.render(postScene, postCam);
      tex = R.aoColorRT.texture;
    }
    if (useDof) {
      const sensor = d.sensor ?? 24, unit = (d.unit ?? 1) * 1000;
      const f = 0.5 * sensor / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const sd = Math.max(d.focus * unit, 1);
      // same pinhole-plus-aperture model as Cycles/Blender: CoC = f^2 |d - s| / (N d s), no macro magnification term
      const K = (f * f / (d.fStop * sd)) / sensor * rh * 0.5, maxR = (d.maxRadius ?? 24) * rh / 1080;
      for (const m of [R.tileMat, R.dofMat]) {
        const v = m.uniforms;
        v.uNear.value = camera.near; v.uFar.value = camera.far; v.uFocus.value = d.focus; v.uK.value = K; v.uMaxR.value = maxR;
      }
      quad.material = R.tileMat;
      renderer.setRenderTarget(R.tileRT);
      renderer.render(postScene, postCam);
      R.dilateMat.uniforms.uReach.value = Math.min(4, Math.ceil((maxR + 1) / DOF_TILE));
      quad.material = R.dilateMat;
      renderer.setRenderTarget(R.tileRT2);
      renderer.render(postScene, postCam);
      const u = R.dofMat.uniforms;
      u.tColor.value = tex;
      u.uSeed.value = (Math.round(t * 3840) + (d.seed ?? 0)) % 9973;
      u.uMaxTaps.value = d.maxSamples ?? (isSoftwareGL ? 64 : 512);
      u.uPxPerTap.value = d.pxPerSample ?? (isSoftwareGL ? 6 : 2);
      quad.material = R.dofMat;
      renderer.setRenderTarget(R.dofRT);
      renderer.render(postScene, postCam);
      tex = R.dofRT.texture;
    }
    return tex;
  }
  let envRT = null;

  function render(t = 0, overrides = null) {
    if (overrides) Object.assign(post, overrides);
    const overlay = [];
    scene.traverseVisible((o) => { if (o.userData.afterPost && o.material) overlay.push(o); });
    const ow = overlay.map((o) => [o.material.colorWrite, o.material.depthWrite]);
    for (const o of overlay) { o.material.colorWrite = false; o.material.depthWrite = false; } // still casts shadows
    renderer.setRenderTarget(hdrTarget);
    renderer.clear();
    renderer.render(scene, camera);
    overlay.forEach((o, i) => { [o.material.colorWrite, o.material.depthWrite] = ow[i]; });
    const baseTex = postFx(hdrTarget.texture, t, overlay);
    if (overlay.length) drawOverlay(baseTex, overlay);

    if (post.bloom > 1e-4) {
      // 0: Karis prefilter into downTargets[0]
      quad.material = prefilterMat;
      prefilterMat.uniforms.tInput.value = baseTex;
      prefilterMat.uniforms.uThreshold.value = post.bloomThreshold;
      prefilterMat.uniforms.uKnee.value = post.bloomKnee;
      prefilterMat.uniforms.uClampMax.value = post.bloomClamp;
      renderer.setRenderTarget(downTargets[0]);
      renderer.render(postScene, postCam);

      // 1..levels-1: progressive downsample
      quad.material = downMat;
      for (let i = 1; i < levels; i++) {
        const prev = downTargets[i - 1];
        downMat.uniforms.tInput.value = prev.texture;
        downMat.uniforms.uTexel.value.set(1 / prev.width, 1 / prev.height);
        renderer.setRenderTarget(downTargets[i]);
        renderer.render(postScene, postCam);
      }

      // Upsample & accumulate from smallest mip back to upTargets[0]
      quad.material = upMat;
      upMat.uniforms.uRadius.value = post.bloomRadius;
      let low = downTargets[levels - 1];
      for (let i = levels - 2; i >= 0; i--) {
        const high = downTargets[i];
        upMat.uniforms.tLow.value = low.texture;
        upMat.uniforms.tHigh.value = high.texture;
        upMat.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
        renderer.setRenderTarget(upTargets[i]);
        renderer.render(postScene, postCam);
        low = upTargets[i];
      }
      compMat.uniforms.tBloom.value = upTargets[0].texture;
    }

    quad.material = compMat;
    compMat.uniforms.tBase.value = baseTex;
    compMat.uniforms.uBloom.value = post.bloom;
    compMat.uniforms.uExposure.value = post.exposure;
    compMat.uniforms.uDispersion.value = post.dispersion;
    compMat.uniforms.uVignette.value = post.vignette;
    compMat.uniforms.uGrain.value = post.grain;
    compMat.uniforms.uSeed.value = Math.round(t * 60) % 8192;
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
    return domCanvas;
  }

  return {
    canvas: domCanvas,
    renderer,
    scene,
    camera,
    post,
    isSoftwareGL,
    renderScale,
    render,
    _setEnvRT(rt) { if (envRT && envRT !== rt) envRT.dispose(); envRT = rt; },
  };
}

// Bake a procedural HDR studio lightformer environment ONCE at setup via `PMREMGenerator.fromScene`.
// Do NOT call inside `seek(t)`: pair with `orbitCamera` or `addStudioRig` moving lights to sweep speculars!
// `panels`: array of `{ kind?: 'rect'|'ring', pos: [x,y,z], target?: [x,y,z], size?: [w,h] | r, color?: '#ffffff', intensity?: 6, feather?: 0..0.5 }`.
// `feather` (per panel or global) fades each panel's edges like a diffused softbox: 0 = hard-edged card (crisp graphic
// reflections), ~0.3-0.45 = soft falloff (no hard white wedges inside glass/crystal, highlights roll off along bevels).
function featherTexture(kind, feather) {
  const n = 128, data = new Uint8Array(n * n * 4);
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, v = (j + 0.5) / n;
    let a;
    if (kind === 'ring') {
      const r = Math.hypot(u - 0.5, v - 0.5) * 2; // 0 centre .. 1 outer edge; ring band is r in [0.78, 1]
      const w = (r - 0.78) / 0.22;
      a = ss(0, feather * 2, w) * ss(0, feather * 2, 1 - w);
    } else {
      a = ss(0, feather, u) * ss(0, feather, 1 - u) * ss(0, feather, v) * ss(0, feather, 1 - v);
    }
    const o = (j * n + i) * 4;
    data[o] = data[o + 1] = data[o + 2] = 255; data[o + 3] = Math.round(a * 255);
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function studioEnv(stage, panels = null, { domeTop = '#101522', domeBottom = '#05060a', domeIntensity = 0.6, feather = 0 } = {}) {
  const defaultPanels = [
    { kind: 'rect', pos: [0, 8, 2], size: [12, 3.2], color: '#ffffff', intensity: 6.5 },
    { kind: 'rect', pos: [-7, 2.5, 4], size: [2.2, 9], color: '#dbeafe', intensity: 5.0 },
    { kind: 'rect', pos: [7, 2.0, -3], size: [2.6, 8], color: '#fde68a', intensity: 4.5 },
    { kind: 'ring', pos: [0, -1, -8], size: 4.2, color: '#ffffff', intensity: 3.2 },
  ];
  const list = panels || defaultPanels;
  const envScene = new THREE.Scene();

  // Smooth gradient sky dome
  const domeGeo = new THREE.SphereGeometry(32, 32, 16);
  const cTop = new THREE.Color(domeTop).multiplyScalar(domeIntensity);
  const cBot = new THREE.Color(domeBottom).multiplyScalar(domeIntensity);
  const posAttr = domeGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const k = THREE.MathUtils.clamp(posAttr.getY(i) / 32 * 0.5 + 0.5, 0, 1);
    tmp.copy(cBot).lerp(cTop, k);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  envScene.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));

  for (const p of list) {
    const col = new THREE.Color(p.color ?? '#ffffff').multiplyScalar(p.intensity ?? 5);
    const fe = Math.min(0.5, Math.max(0, p.feather ?? feather));
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false });
    if (fe > 0) { mat.map = featherTexture(p.kind === 'ring' ? 'ring' : 'rect', fe); mat.transparent = true; mat.depthWrite = false; }
    let geo;
    if (p.kind === 'ring') {
      const r = typeof p.size === 'number' ? p.size : 3.5;
      // feathered rings are drawn as a full disc so the texture's radial profile maps onto it; the band stays at r*0.78..r
      geo = fe > 0 ? new THREE.CircleGeometry(r, 96) : new THREE.RingGeometry(r * 0.78, r, 64);
    } else {
      const [w, h] = Array.isArray(p.size) ? p.size : [p.size ?? 6, (p.size ?? 6) * 0.35];
      // a feathered panel grows by 1/(1-feather) so it emits about as much light as the hard card it replaces
      geo = new THREE.PlaneGeometry(w / (1 - fe), h / (1 - fe));
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...(p.pos || [0, 6, 0]));
    mesh.lookAt(...(p.target || [0, 0, 0]));
    envScene.add(mesh);
  }

  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  stage._setEnvRT(rt);
  stage.scene.environment = rt.texture;
  return rt.texture;
}

// Add real-time analytical key/rim/fill lights with a pure-function `sweep(t)` method so grazing highlights glide across bevels.
export function addStudioRig(stage, {
  keyColor = '#fff7ed', keyIntensity = 3.2,
  rimColor = '#93c5fd', rimIntensity = 4.0,
  fillColor = '#e2e8f0', fillIntensity = 1.1,
  radius = 8.5,
} = {}) {
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight(keyColor, keyIntensity);
  key.position.set(radius * 0.65, radius * 0.8, radius * 0.6);
  const rim = new THREE.DirectionalLight(rimColor, rimIntensity);
  rim.position.set(-radius * 0.75, radius * 0.45, -radius * 0.8);
  const fill = new THREE.DirectionalLight(fillColor, fillIntensity);
  fill.position.set(-radius * 0.5, -radius * 0.25, radius * 0.75);
  group.add(key, rim, fill);
  stage.scene.add(group);
  return {
    group, key, rim, fill,
    sweep(angleRad = 0, lift = 0) {
      group.rotation.y = angleRad;
      group.position.y = lift;
    },
  };
}

// Style-agnostic physical material builder with open presets ('metal', 'titanium', 'glass', 'crystal', 'iridescent', 'ceramic', 'matte', 'emissive').
const PBR_PRESETS = {
  metal: { color: '#d4d8e0', metalness: 0.96, roughness: 0.14, clearcoat: 0.35, clearcoatRoughness: 0.12, envMapIntensity: 1.4 },
  titanium: { color: '#2a2e37', metalness: 0.92, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 1.5 },
  glass: { color: '#ffffff', metalness: 0.0, roughness: 0.05, transmission: 0.96, ior: 1.52, thickness: 0.9, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.6 },
  crystal: { color: '#f8fafc', metalness: 0.0, roughness: 0.03, transmission: 0.98, ior: 1.75, thickness: 1.8, iridescence: 0.65, iridescenceIOR: 1.4, envMapIntensity: 1.8 },
  iridescent: { color: '#181824', metalness: 0.85, roughness: 0.16, iridescence: 1.0, iridescenceIOR: 1.38, iridescenceThicknessRange: [160, 620], clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.6 },
  ceramic: { color: '#f5f3ef', metalness: 0.04, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.2 },
  matte: { color: '#1e222b', metalness: 0.05, roughness: 0.84, envMapIntensity: 0.7 },
};

export function pbrMaterial(presetOrOpts = 'metal', overrides = {}) {
  const base = typeof presetOrOpts === 'string' ? (PBR_PRESETS[presetOrOpts] || PBR_PRESETS.metal) : presetOrOpts;
  const cfg = { ...base, ...(typeof presetOrOpts === 'string' ? overrides : {}) };
  if (presetOrOpts === 'emissive' || cfg.emissiveIntensity > 0) {
    const col = cfg.emissive ?? cfg.color ?? '#ffffff';
    return new THREE.MeshStandardMaterial({
      color: cfg.baseColor ?? '#050508',
      emissive: new THREE.Color(col),
      emissiveIntensity: cfg.emissiveIntensity ?? 3.2,
      roughness: cfg.roughness ?? 0.25,
      metalness: cfg.metalness ?? 0.1,
    });
  }
  return new THREE.MeshPhysicalMaterial(cfg);
}

// Smoothly bevelled 3D slab/chassis/monolith (never use sharp 90-degree BoxGeometry for hero objects!).
export function roundedSlab(w = 2.4, h = 3.8, d = 0.22, { radius = 0.22, bevel = 0.04, segments = 8 } = {}) {
  const r = Math.max(0.001, Math.min(radius, (w - 2 * bevel) * 0.48, (h - 2 * bevel) * 0.48));
  const iw = Math.max(0.01, w - 2 * bevel), ih = Math.max(0.01, h - 2 * bevel);
  const x0 = -iw * 0.5, y0 = -ih * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x0 + iw - r, y0);
  shape.quadraticCurveTo(x0 + iw, y0, x0 + iw, y0 + r);
  shape.lineTo(x0 + iw, y0 + ih - r);
  shape.quadraticCurveTo(x0 + iw, y0 + ih, x0 + iw - r, y0 + ih);
  shape.lineTo(x0 + r, y0 + ih);
  shape.quadraticCurveTo(x0, y0 + ih, x0, y0 + ih - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);

  const depthBody = Math.max(0.002, d - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthBody,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(2, segments),
    curveSegments: Math.max(6, segments * 2),
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

// High-count InstancedMesh controller for audio-reactive 3D fields, monolith cathedrals, or particle rings.
// Call `field.update(t, extra)` inside `seek(t)`.
export function instancedField(geometry, material, count, updateOne) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  function update(t, extra = null) {
    let usedColor = false;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      const hasCol = updateOne(i, dummy, col, t, extra);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (hasCol) {
        mesh.setColorAt(i, col);
        usedColor = true;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (usedColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { mesh, update };
}

// Pure spherical + Dutch-roll + dynamic FOV 3D camera rig.
export function orbitCamera(camera, {
  target = [0, 0, 0],
  radius = 6.0,
  azimuth = 0,
  elevation = 0.18,
  roll = 0,
  fov = null,
} = {}) {
  const [tx, ty, tz] = target;
  const el = THREE.MathUtils.clamp(elevation, -Math.PI * 0.48, Math.PI * 0.48);
  const cosE = Math.cos(el);
  camera.position.set(
    tx + radius * cosE * Math.sin(azimuth),
    ty + radius * Math.sin(el),
    tz + radius * cosE * Math.cos(azimuth),
  );
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(tx, ty, tz);
  if (fov !== null && Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

// Load a .glb/.gltf asset (e.g. from meshcraft: Sculta + Hullyeah + BoneDry) into stage3d.js.
// Normalizes scale/fitSize/grounding, preserves named parts/groups for procedural animation, wires baked aoMap,
// supports per-part `materials` overrides (restoring glass/emissive after Hullyeah AO baking),
// boosts glTF-clamped emissive materials for Karis HDR bloom, and exposes deterministic `update(t)` via AnimationMixer.
export async function loadGLB(url, {
  scale = 1,
  fitSize = null,
  center = false,
  ground = false,
  castShadow = true,
  receiveShadow = true,
  aoIntensity = 1.0,
  emissiveIntensity = 3.6,
  envMapIntensity = null,
  materials = null,
} = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const raw = gltf.scene;
  const root = new THREE.Group();
  root.name = 'glb_root';
  root.add(raw);

  if (fitSize && fitSize > 0) {
    raw.updateMatrixWorld(true);
    const fitBox = new THREE.Box3().setFromObject(raw);
    if (!fitBox.isEmpty()) {
      const s = fitBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(s.x, s.y, s.z);
      if (maxDim > 1e-6) raw.scale.multiplyScalar(fitSize / maxDim);
    }
  }
  if (Array.isArray(scale)) raw.scale.multiply(new THREE.Vector3(scale[0], scale[1], scale[2]));
  else if (scale !== 1) raw.scale.multiplyScalar(scale);

  if (center || ground) {
    raw.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(raw);
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      if (center) {
        raw.position.x -= c.x;
        raw.position.z -= c.z;
        if (!ground) raw.position.y -= c.y;
      }
      if (ground) raw.position.y -= box.min.y;
    }
  }

  const parts = {};
  raw.traverse((obj) => {
    if (obj.name && !(obj.name in parts)) parts[obj.name] = obj;
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;
    if (materials) {
      let cur = obj;
      while (cur && cur !== raw) {
        if (cur.name && materials[cur.name]) {
          obj.material = materials[cur.name];
          break;
        }
        cur = cur.parent;
      }
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.aoMap && aoIntensity !== null) m.aoMapIntensity = aoIntensity;
      if (m.emissive && (m.emissive.r > 1e-4 || m.emissive.g > 1e-4 || m.emissive.b > 1e-4) && emissiveIntensity !== null) {
        m.emissiveIntensity = Math.max(m.emissiveIntensity ?? 1, emissiveIntensity);
      }
      if (envMapIntensity !== null && 'envMapIntensity' in m) m.envMapIntensity = envMapIntensity;
    }
  });

  const animations = gltf.animations || [];
  let mixer = null;
  let actions = [];
  if (animations.length) {
    mixer = new THREE.AnimationMixer(raw);
    actions = animations.map((clip) => mixer.clipAction(clip));
  }
  let activeIdx = -1;
  function update(t, clipIndex = 0) {
    if (!mixer || !actions.length) return;
    const idx = Math.max(0, Math.min(actions.length - 1, clipIndex | 0));
    if (idx !== activeIdx) {
      for (let i = 0; i < actions.length; i++) {
        if (i === idx) actions[i].reset().play();
        else actions[i].stop();
      }
      activeIdx = idx;
    }
    mixer.setTime(Math.max(0, t));
  }

  return { root, scene: raw, parts, animations, mixer, update, gltf };
}
