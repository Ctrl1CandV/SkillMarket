// 11 realtime-glass, version B — the 09 bedside glass (same geometry, camera, timing) re-lit for what a rasteriser does
// well with glass. Morning sun through the blinds paints bright stripes on the wall and the table right behind the glass,
// so the glass reads bright-field: dark Fresnel edges over a lit background, the water bending the stripes behind it,
// a sun glint on the rim, a real shadow on the table. Nothing depends on what a rasteriser can't give glass at night:
// reflections of the room's own lit surfaces (an environment map doesn't hold them), caustics, glass-in-glass refraction,
// bounce light filling a dark room. A cool window panel and a hemisphere fill stand in for the sky; the 1-7 s headlight
// sweep becomes sun glinting off a passing car's windscreen.
import { build as build09, pose as pose09 } from '../09-bedside-glass/scene.mjs';
export { META } from '../09-bedside-glass/scene.mjs';

const TEX = '../../../../../../VideoCraftLab/assets/tex/';
const HDRI = '../../../../../../VideoCraftLab/assets/hdri/';

export function build(THREE) {
  const b = build09(THREE);
  b.lights = [
    // the 09 streetlight position, now a small bright sun: crisp stripes; the cone's soft edge keeps the frame edges darker.
    // near/far hug the blinds-to-table range for depth precision
    { ...b.lights[0], name: 'Sun', color: '#ffeedb', intensity: 60, angle: 0.1, penumbra: 0.7, radius: 0.01, shadowMap: 4096, shadowRadius: 3, near: 3.0, far: 5.5 },
    // the 09 car path, as a narrow reflected-sun patch that slides over the wall, the book, the glass and the table
    { ...b.lights[1], name: 'Glint', color: '#fff1dc', angle: 0.11, penumbra: 0.45, shadowMap: 4096, shadowRadius: 3, near: 2.5, far: 6 },
  ];
  return b;
}

export function pose(t) {
  const p = pose09(t);
  const car = p.lights.Car;
  p.lights = {
    Sun: { pos: [-3.6, 2.3, 1.6], target: [0.0, 0.06, -0.12] },
    Glint: { pos: car.pos, target: car.target, intensity: car.intensity * 1.8 },
  };
  return p;
}

export const POST = { exposure: 0.9, bloom: 0.16, bloomThreshold: 1.6, vignette: 0.3, grain: 0.01 };

export const ENV = {
  hdri: HDRI + 'small_empty_room_2_2k.hdr', intensity: 0.03, rotation: 0.0, background: '#d8dee6',
  panels: [
    // the sky behind the blinds: cool light from the window side for the shadowed parts
    { name: 'Window', pos: [-0.6, 0.42, 0.2], target: [0.03, 0.05, 0.03], size: [0.8, 0.85], color: '#dce8ff', strength: 1.6 },
  ],
};

export const MATERIALS = {
  // realtime thin glass (see scene3d glassBlend); half-strength shadows for glass and water
  glass: { color: '#000000', roughness: 0.04, fresnelAlpha: [0.03, 0.65, 3], castShadow: true, shadowOpacity: 0.5 },
  water: { color: '#ffffff', roughness: 0.0, transmission: 1, ior: 1.333, thickness: 0.05, attenuationColor: '#e4f1f0', attenuationDistance: 0.35, shadowOpacity: 0.5 },
  oak: { color: '#ffffff', roughness: 0.6, map: TEX + 'wood_albedo.png', roughnessMap: TEX + 'wood_rough.png', normalMap: TEX + 'wood_normal.png', normalScale: 0.5, uvScale: [1.4, 1.2], clearcoat: 0.35, clearcoatRoughness: 0.3 },
  oakDark: { color: '#7a6656', roughness: 0.7, map: TEX + 'wood_albedo.png', roughnessMap: TEX + 'wood_rough.png', uvScale: [1.2, 1.4] },
  plaster: { color: '#e6e1d8', roughness: 0.92, roughnessMap: TEX + 'plaster_rough.png', normalMap: TEX + 'plaster_normal.png', normalScale: 0.7, uvScale: [6, 6] },
  floor: { color: '#3b2f26', roughness: 0.55, map: TEX + 'wood_albedo.png', uvScale: [3, 3] },
  cloth: { color: '#33445f', roughness: 0.82 },
  pages: { color: '#ffffff', roughness: 0.85, map: TEX + 'pages_albedo.png' },
  slat: { color: '#e8e5de', roughness: 0.45 },
};

export const THREE_EXTRAS = {
  // the glass stands in the blinds' stripes: under VSM its shadow leaks away, PCF keeps it
  shadowType: 'pcf',
  fills: [{ sky: '#c8d6ec', ground: '#d8ae86', base: 0.1 }],
  ao: { radius: 0.03, intensity: 0.8 },
  contact: { center: [0.1, 0, -0.05], size: [0.5, 0.42], height: 0.04, opacity: 0.7, darkness: 1.2, blur: 2.0, res: 1024, ignore: ['Top', 'Wall', 'Floor', 'Body', 'Glass', 'Water', 'Blinds', 'WinWallL', 'WinWallR', 'WinWallB', 'WinWallT'] },
};
