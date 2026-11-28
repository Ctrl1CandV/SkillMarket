// Calibration scene: matches light units, HDRI orientation and panel placement between pt3 (Three.js) and Cycles.
export const META = { duration: 1 / 60, fps: 60, width: 960, height: 540 };
export const ENV = {
  hdri: '../../../../../../VideoCraftLab/assets/hdri/studio_small_09_2k.hdr',
  intensity: 0.5, rotation: 0.6, background: '#101010',
  panels: [{ name: 'PanelLeft', pos: [-3, 1.5, 1], target: [0, 0.3, 0], size: [0.6, 2.4], color: '#ffd9a8', strength: 6 }],
};
export const POST = { exposure: 1, bloom: 0, vignette: 0, grain: 0 };
export const MATERIALS = {
  white: { color: '#cccccc', roughness: 1 },
  chrome: { color: '#ffffff', metalness: 1, roughness: 0.02 },
  glass: { color: '#ffffff', roughness: 0, transmission: 1, ior: 1.5, thickness: 0.4, shadowOpacity: 0.3 },
};
export function build(THREE) {
  const floor = new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2);
  return {
    nodes: [
      { name: 'Floor', geometry: floor, material: 'white' },
      { name: 'Chrome', geometry: new THREE.SphereGeometry(0.3, 96, 48), material: 'chrome', pos: [-0.75, 0.3, 0] },
      { name: 'Matte', geometry: new THREE.SphereGeometry(0.3, 96, 48), material: 'white', pos: [0, 0.3, 0] },
      { name: 'Glass', geometry: new THREE.SphereGeometry(0.3, 96, 48), material: 'glass', pos: [0.75, 0.3, 0] },
    ],
    lights: [{ name: 'Spot', type: 'spot', color: '#ffffff', intensity: 4, angle: 0.5, penumbra: 0.3, radius: 0.02 }],
  };
}
export function pose() {
  return {
    camera: { pos: [0, 1.6, 3.2], target: [0, 0.25, 0], fov: 30 },
    lights: { Spot: { pos: [1.6, 1.0, 0.8], target: [1.6, 0, 0.8] } },
  };
}
