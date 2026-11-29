import { useMemo } from 'react';
import { MeshTransmissionMaterial } from '@react-three/drei';

import { crystalGeometry } from './geometry';

/**
 * Domed sapphire crystal. Desktop: MeshTransmissionMaterial (real refraction).
 * Mobile: a cheap clear physical material that keeps the reflections.
 */
export function Crystal({ mobile }: { mobile: boolean }) {
  const geometry = useMemo(() => crystalGeometry(), []);

  return (
    <group name="crystal">
      <mesh geometry={geometry} renderOrder={2}>
        {mobile ? (
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0}
            roughness={0.02}
            transparent
            opacity={0.14}
            clearcoat={1}
            clearcoatRoughness={0.02}
            ior={1.77}
            envMapIntensity={1.6}
            depthWrite={false}
          />
        ) : (
          <MeshTransmissionMaterial
            samples={6}
            resolution={768}
            transmission={1}
            thickness={0.9}
            roughness={0.02}
            ior={1.77}
            chromaticAberration={0.015}
            anisotropicBlur={0}
            distortion={0}
            clearcoat={1}
            clearcoatRoughness={0.02}
            envMapIntensity={1.4}
            color="#ffffff"
          />
        )}
      </mesh>
    </group>
  );
}
