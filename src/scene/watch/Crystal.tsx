import { useLayoutEffect, useMemo, useRef } from 'react';
import { MeshTransmissionMaterial, useEnvironment } from '@react-three/drei';
import * as THREE from 'three';

import { HDRI_STUDIO } from '../../lib/assets';
import { registerEnv } from '../envRegistry';
import { parts } from '../parts';
import { crystalGeometry, crystalRimGeometry } from './geometry';

/*
 * The crystal sees its own rotations of the studio HDRI:
 * - the dome catches a softbox edge, so a faint diagonal reflection crosses
 *   one side of the glass while the rest of the dial stays black;
 * - the rim chamfer catches a different softbox, a thin bright edge line.
 */
const DOME_ENV_ROTATION = new THREE.Euler(0, Math.PI * 0.62, 0);
const RIM_ENV_ROTATION = new THREE.Euler(Math.PI * 0.06, Math.PI * 1.5, 0);

/**
 * Domed sapphire crystal. Desktop: MeshTransmissionMaterial. Mobile: the
 * reflection only, added on top of the dial (cheap, no extra render pass).
 */
export function Crystal({ mobile }: { mobile: boolean }) {
  const domeGeo = useMemo(() => crystalGeometry(), []);
  const rim = useMemo(() => crystalRimGeometry(), []);
  const env = useEnvironment({ files: HDRI_STUDIO });
  const dome = useRef<THREE.Mesh>(null);
  const rimMesh = useRef<THREE.Mesh>(null);
  // Join the intro's light sweep.
  useLayoutEffect(() => {
    const d = dome.current?.material as THREE.MeshPhysicalMaterial | undefined;
    const r = rimMesh.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (d) registerEnv(d, DOME_ENV_ROTATION.x, DOME_ENV_ROTATION.y);
    const f = parts.crystalFull?.material as THREE.MeshPhysicalMaterial | undefined;
    if (f) registerEnv(f, DOME_ENV_ROTATION.x, DOME_ENV_ROTATION.y);
    if (r) registerEnv(r, RIM_ENV_ROTATION.x, RIM_ENV_ROTATION.y);
  }, [mobile]);

  return (
    <group name="crystal">
      {/* Cheap glass: phones, and on desktop whenever the crystal is lifted
          away (exploded view, close-up), so the refraction pass is skipped. */}
      <mesh name="sapphireCheap" ref={dome} geometry={domeGeo} renderOrder={2} visible={mobile}>
          <meshPhysicalMaterial
            color="#000000"
            metalness={0}
            roughness={0.03}
            ior={1.77}
            envMap={env}
            envMapRotation={DOME_ENV_ROTATION}
            envMapIntensity={1.15}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
      </mesh>
      {!mobile && (
        <mesh
          name="sapphire"
          geometry={domeGeo}
          renderOrder={2}
          ref={(m) => {
            parts.crystalFull = m ?? undefined;
            parts.crystalCheap = dome.current ?? undefined;
          }}
        >
          {/* transmissionSampler: refract through three's own transmission
              buffer, which is full resolution and multisampled, so thin parts
              under the glass (the seconds needle) stay crisp and unbroken. */}
            <MeshTransmissionMaterial
              transmissionSampler
              transmission={1}
              thickness={0.9}
              roughness={0.03}
              ior={1.77}
              chromaticAberration={0}
              anisotropicBlur={0}
              distortion={0}
              envMap={env}
              envMapRotation={DOME_ENV_ROTATION}
              envMapIntensity={1.15}
              color="#ffffff"
            />
        </mesh>
      )}
      <mesh name="sapphireRim" ref={rimMesh} geometry={rim} renderOrder={3}>
        <meshPhysicalMaterial
          color="#000000"
          metalness={0}
          roughness={0.04}
          ior={1.77}
          envMap={env}
          envMapRotation={RIM_ENV_ROTATION}
          envMapIntensity={3}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
