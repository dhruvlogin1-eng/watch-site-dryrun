import type * as THREE from 'three';

import type { WatchMaterials } from './watch/materials';

/*
 * Handles the story rig needs: the watch's part groups (found by name once
 * the watch mounts), its materials for the steel-to-gold change, the key
 * light, and the floor.
 */
export const parts: {
  watch?: THREE.Object3D;
  materials?: WatchMaterials;
  print?: THREE.MeshStandardMaterial;
  keyLight?: THREE.DirectionalLight;
  sweepLight?: THREE.PointLight;
  crystalFull?: THREE.Mesh;
  crystalCheap?: THREE.Mesh;
  /** Extra minutes on the hands while the time is being set. */
  handOffsetMinutes?: number;
  floor?: { setOpacity: (k: number) => void };
} = {};
