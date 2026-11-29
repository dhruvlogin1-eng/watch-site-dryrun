import * as THREE from 'three';

import { leatherNormalTexture, sunburstAnisotropyMap, sunburstNormalMap } from './textures';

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

  // The bezel gets its own reflection setup (see Watch.tsx).
  const bezelSteel = polishedSteel.clone();
  bezelSteel.name = 'bezelSteel';

  // The case back's centre cover dissolves into sapphire in the story.
  const coverSteel = polishedSteel.clone();
  coverSteel.name = 'coverSteel';

  // The buckle follows the case metal; the bracelet is always steel.
  const buckleSteel = polishedSteel.clone();
  buckleSteel.name = 'buckleSteel';

  const brushedSteel = new THREE.MeshPhysicalMaterial({
    name: 'brushedSteel',
    color: '#c3c4c8',
    metalness: 1,
    roughness: 0.3,
    anisotropy: 0.75,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  });

  const braceletBrushed = new THREE.MeshPhysicalMaterial({
    name: 'braceletBrushed',
    color: '#c3c4c8',
    metalness: 1,
    roughness: 0.3,
    anisotropy: 0.7,
    anisotropyRotation: Math.PI / 2, // brushed along the bracelet
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  });
  const braceletPolished = new THREE.MeshPhysicalMaterial({
    name: 'braceletPolished',
    color: '#d2d3d7',
    metalness: 1,
    roughness: 0.14,
    clearcoat: 0.6,
    clearcoatRoughness: 0.04,
  });

  const handSteel = new THREE.MeshPhysicalMaterial({
    name: 'handSteel',
    color: '#eceef1',
    metalness: 1,
    roughness: 0.2,
    envMapIntensity: 1.3,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });

  // The darker facet of hands and markers: still polished, it simply faces
  // away from the light.
  const handShade = new THREE.MeshPhysicalMaterial({
    name: 'handShade',
    color: '#55575c',
    metalness: 1,
    roughness: 0.2,
    envMapIntensity: 1.3,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  const goldAccent = new THREE.MeshPhysicalMaterial({
    name: 'goldAccent',
    color: GOLD_ACCENT,
    metalness: 1,
    roughness: 0.16,
    clearcoat: 0.6,
    clearcoatRoughness: 0.05,
  });

  const dial = new THREE.MeshPhysicalMaterial({
    name: 'dialSunburst',
    color: '#232327',
    metalness: 1,
    roughness: 0.3,
    anisotropy: 1,
    anisotropyMap: sunburstAnisotropyMap(),
    normalMap: sunburstNormalMap(),
    normalScale: new THREE.Vector2(1, 1),
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  const flange = new THREE.MeshPhysicalMaterial({
    name: 'flange',
    color: '#141416',
    metalness: 0.6,
    roughness: 0.45,
  });

  const leather = new THREE.MeshPhysicalMaterial({
    name: 'leatherBrown',
    color: '#3f2617',
    metalness: 0,
    roughness: 0.6,
    normalMap: leatherNormalTexture(),
    normalScale: new THREE.Vector2(0.55, 0.55),
    // Leather is not glossy: keep grazing reflections from turning it grey.
    specularIntensity: 0.35,
    envMapIntensity: 0.75,
    sheen: 0.18,
    sheenColor: new THREE.Color('#5a3a26'),
    sheenRoughness: 0.6,
  });

  // Hand-painted strap edges: darker, smoother, a little glossy.
  const edgePaint = new THREE.MeshPhysicalMaterial({
    name: 'edgePaint',
    color: '#1d110a',
    metalness: 0,
    roughness: 0.4,
    clearcoat: 0.3,
    clearcoatRoughness: 0.3,
  });

  const stitch = new THREE.MeshStandardMaterial({
    name: 'stitch',
    color: '#8f7759',
    roughness: 0.85,
    metalness: 0,
  });

  return {
    polishedSteel,
    bezelSteel,
    buckleSteel,
    coverSteel,
    braceletBrushed,
    braceletPolished,
    brushedSteel,
    handSteel,
    handShade,
    goldAccent,
    dial,
    flange,
    leather,
    edgePaint,
    stitch,
  };
}

export type WatchMaterials = ReturnType<typeof createWatchMaterials>;
