import * as THREE from 'three';

/*
 * Three studio beams, as cones from above. Shared by the beam meshes and the
 * dust (which only shows where it drifts through a beam).
 */
export type Beam = { apex: THREE.Vector3; dir: THREE.Vector3; length: number; rTop: number; rBottom: number };

const beam = (apex: [number, number, number], target: [number, number, number], rTop: number, rBottom: number): Beam => {
  const a = new THREE.Vector3(...apex);
  const t = new THREE.Vector3(...target);
  return { apex: a, dir: t.clone().sub(a).normalize(), length: a.distanceTo(t), rTop, rBottom };
};

export const BEAMS: Beam[] = [
  beam([-3.6, 5.6, -3.6], [-1.2, -1.9, -2.0], 0.04, 0.42),
  beam([3.9, 6.0, -3.2], [1.3, -1.9, -1.8], 0.04, 0.36),
  beam([0.3, 6.4, -6.0], [0.1, -1.9, -3.0], 0.05, 0.6),
];
