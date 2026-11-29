import { useMemo } from 'react';
import { ContactShadows } from '@react-three/drei';

import { floorPoolTexture } from './watch/textures';

/**
 * An implied floor: a faint pool of key light (falloff only) with a soft
 * contact shadow grounding the watch.
 */
export function Floor({ y, mobile }: { y: number; mobile: boolean }) {
  const pool = useMemo(() => floorPoolTexture(), []);
  return (
    <group position-y={y}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} renderOrder={-1}>
        <planeGeometry args={[3.6, 2.2]} />
        <meshBasicMaterial
          color="#1d1c1a"
          map={pool}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <ContactShadows
        scale={[4, 3]}
        resolution={mobile ? 256 : 512}
        far={1.2}
        blur={2.4}
        opacity={0.85}
        color="#000000"
        frames={Infinity}
      />
    </group>
  );
}
