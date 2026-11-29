import * as THREE from 'three';

/*
 * The look of the current frame, written by the story rig and read by the
 * atmosphere (beams, dust, floor) and the post-processing.
 */
export const look = {
  /** Overall exposure (intro fade, chapter moods). */
  exposure: 1,
  /** Beam opacity and colour. */
  beams: 0.5,
  beamColor: new THREE.Color('#ffe2b8'),
  /** Dust visibility, 0..1. */
  dust: 1,
  /** Floor reflection strength. */
  reflect: 1,
  /** Depth of field: the point in focus and the depth that stays sharp (world units). */
  dofTarget: new THREE.Vector3(),
  focusRange: 6,
};

/** Layer for things the floor reflection and contact shadow should skip. */
export const LAYER_NO_REFLECT = 1;
/** Layer the contact shadow renders: only the parts that touch the floor. */
export const LAYER_FLOOR_CONTACT = 2;
