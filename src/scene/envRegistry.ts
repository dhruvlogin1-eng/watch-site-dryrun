import type * as THREE from 'three';

/*
 * Materials that see their own rotation of the studio HDRI register here with
 * their resting rotation. The intro's light sweep turns every one of them
 * (and the scene environment) together, so highlights travel across the
 * whole watch as one light.
 */

type EnvMaterial = THREE.Material & { envMapRotation: THREE.Euler };
const entries = new Map<EnvMaterial, { x: number; y: number }>();

export function registerEnv(material: EnvMaterial, x: number, y: number) {
  entries.set(material, { x, y });
  material.envMapRotation.set(x, y, 0);
}

export function applyEnvSweep(offset: number) {
  for (const [m, { x, y }] of entries) m.envMapRotation.set(x, y + offset, 0);
}
