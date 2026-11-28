// 10 realtime-tier, version B — the 08 phone shot (same geometry, camera, timing) re-looked for what a rasteriser does
// well: a tone-on-tone matte colour studio. Body, plateau and seamless backdrop share one muted sage; one big soft key;
// every surface satin or matte; lens covers are opaque glossy discs, so nothing depends on refraction, fine glints or
// path-traced bounce. The backdrop colour comes back through the environment (tinted surround panels) and a fill.
import { build as build08, pose as pose08 } from '../08-phone-realism/scene.mjs';
export { META, CUTS, PLATEAU } from '../08-phone-realism/scene.mjs';

// key moved behind-left and high: the soft shadow falls toward the lens and grounds the phone in every shot
export function pose(t) {
  const p = pose08(t);
  p.lights = { Key: { pos: [-0.42, 0.66, -0.24], target: [0, 0, 0] } };
  return p;
}

// same geometry; the key is stronger and softer so shading has a direction and the shadow grounds the phone
export function build(THREE) {
  const b = build08(THREE);
  b.lights = b.lights.map((l) => ({ ...l, color: '#fff8ee', intensity: 4.2, radius: 0.2, shadowRadius: 14 }));
  return b;
}

const TEX = '../../../../../../VideoCraftLab/assets/tex/';
const HDRI = '../../../../../../VideoCraftLab/assets/hdri/';

const SAGE = '#82937b', SAGE_LIGHT = '#a4b39d', SAGE_DEEP = '#82947b';
export const POST = { exposure: 0.88, bloom: 0.06, bloomThreshold: 2.2, vignette: 0.2, grain: 0.008 };

export const ENV = {
  hdri: HDRI + 'studio_small_09_2k.hdr', intensity: 0.1, rotation: 2.2, background: '#6c7c66',
  panels: [
    { name: 'TopSoft', pos: [0.1, 0.9, 0.3], target: [0, 0, 0], size: [1.3, 0.9], color: '#fffaf2', strength: 1.3 },
    // soft strip behind and above: shows as a gradient bar in the lens discs and the plateau, and rims the edges
    { name: 'BackStrip', pos: [0, 0.32, -0.7], target: [0, 0, 0], size: [1.1, 0.22], color: '#ffffff', strength: 2.6 },
    // the coloured room: low surround panels in the backdrop colour stand in for bounce off the seamless paper
    { name: 'SurW', pos: [-0.9, 0.12, 0], target: [0, 0.04, 0], size: [1.8, 0.5], color: SAGE, strength: 0.5 },
    { name: 'SurE', pos: [0.9, 0.12, 0], target: [0, 0.04, 0], size: [1.8, 0.5], color: SAGE, strength: 0.5 },
    { name: 'SurN', pos: [0, 0.12, -0.9], target: [0, 0.04, 0], size: [1.8, 0.5], color: SAGE, strength: 0.5 },
    { name: 'SurS', pos: [0, 0.12, 0.9], target: [0, 0.04, 0], size: [1.8, 0.5], color: SAGE, strength: 0.5 },
  ],
};

export const MATERIALS = {
  // seamless paper backdrop
  stone: { color: SAGE, roughness: 0.94, roughnessMap: TEX + 'plaster_rough.png', normalMap: TEX + 'plaster_normal.png', normalScale: 0.12, uvScale: [6, 6] },
  // satin anodised frame and buttons, tinted to the room
  titanium: { color: SAGE_DEEP, metalness: 0.55, roughness: 0.36, roughnessMap: TEX + 'brushed_rough.png', normalMap: TEX + 'brushed_normal.png', normalScale: 0.2, uvScale: [28, 28] },
  tiPolished: { color: SAGE_DEEP, metalness: 0.6, roughness: 0.22 },
  // frosted back and a softly glossy camera plateau in the same hue
  backGlass: { color: SAGE_LIGHT, roughness: 0.6 },
  plateau: { color: SAGE_LIGHT, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.22 },
  // opaque lens covers: one clean soft reflection each, no see-through
  lensCover: { color: '#1b201a', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 },
  element: { color: '#1b201a', roughness: 0.3 },
  barrel: { color: '#2b3229', roughness: 0.6 },
  flash: { color: '#e9e7dc', roughness: 0.42 },
  plastic: { color: '#86937f', roughness: 0.55 },
  blackGlass: { color: '#1b1e1b', roughness: 0.2 },
};

export const THREE_EXTRAS = {
  ao: { radius: 0.0035, intensity: 0.8 },
  contact: { center: [0, 0, 0], size: [0.3, 0.3], height: 0.012, opacity: 0.9, darkness: 1.5, blur: 2.2, res: 1024, ignore: ['Ground'] },
  fills: [{ sky: '#eef2ea', ground: SAGE, base: 0.12 }],
};
