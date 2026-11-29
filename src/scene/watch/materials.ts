import * as THREE from 'three';

import { leatherGrainTexture, sunburstAnisotropyMap } from './textures';

/*
 * Metals follow the CLAUDE.md quality bar: MeshPhysicalMaterial, metalness 1,
 * roughness 0.15 to 0.3, with clearcoat.
 */

const STEEL = '#cfd0d4';
const GOLD_ACCENT = '#c8a96a';

export function createWatchMaterials() {
  const polishedSteel = new THREE.MeshPhysicalMaterial({
    name: 'polishedSteel',
    color: STEEL,
    metalness: 1,
    roughness: 0.15,
    clearcoat: 0.6,
    clearcoatRoughness: 0.04,
  });

  const brushedSteel = new THREE.MeshPhysicalMaterial({
    name: 'brushedSteel',
    color: '#c3c4c8',
    metalness: 1,
    roughness: 0.3,
    anisotropy: 0.75,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  });

  const handSteel = new THREE.MeshPhysicalMaterial({
    name: 'handSteel',
    color: '#e0e1e4',
    metalness: 1,
    roughness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });

  const goldAccent = new THREE.MeshPhysicalMaterial({
    name: 'goldAccent',
    color: GOLD_ACCENT,
    metalness: 1,
    roughness: 0.2,
    clearcoat: 0.6,
    clearcoatRoughness: 0.05,
  });

  const dial = new THREE.MeshPhysicalMaterial({
    name: 'dialSunburst',
    color: '#1b1b1e',
    metalness: 0.9,
    roughness: 0.3,
    anisotropy: 1,
    anisotropyMap: sunburstAnisotropyMap(),
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  const flange = new THREE.MeshPhysicalMaterial({
    name: 'flange',
    color: '#141416',
    metalness: 0.6,
    roughness: 0.45,
  });

  const movementPlate = new THREE.MeshPhysicalMaterial({
    name: 'movementPlate',
    color: '#bdbec2',
    metalness: 1,
    roughness: 0.3,
    clearcoat: 0.3,
  });

  const grain = leatherGrainTexture();
  grain.repeat.set(1, 1);
  const leather = new THREE.MeshPhysicalMaterial({
    name: 'leatherBrown',
    color: '#3b2416',
    metalness: 0,
    roughness: 0.68,
    sheen: 0.35,
    sheenColor: new THREE.Color('#6e4a30'),
    sheenRoughness: 0.55,
    bumpMap: grain,
    bumpScale: 0.6,
    clearcoat: 0.15,
    clearcoatRoughness: 0.6,
  });

  const stitch = new THREE.MeshStandardMaterial({
    name: 'stitch',
    color: '#8f7759',
    roughness: 0.85,
    metalness: 0,
  });

  return {
    polishedSteel,
    brushedSteel,
    handSteel,
    goldAccent,
    dial,
    flange,
    movementPlate,
    leather,
    stitch,
  };
}

export type WatchMaterials = ReturnType<typeof createWatchMaterials>;
