import * as THREE from 'three';

/**
 * Colour of a light source at a colour temperature (Tanner Helland's fit).
 * Kept between 2700 K and 5600 K: warm tungsten to neutral daylight, never blue.
 */
export function kelvin(k: number, out = new THREE.Color()) {
  const t = THREE.MathUtils.clamp(k, 2700, 5600) / 100;
  const r = 255;
  const g = 99.4708025861 * Math.log(t) - 161.1195681661;
  const b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v: number) => THREE.MathUtils.clamp(v, 0, 255) / 255;
  return out.setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}
