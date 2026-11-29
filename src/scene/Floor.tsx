import { useMemo } from 'react';

import { ContactShadow } from './ContactShadow';
import { floorPoolTexture } from './watch/textures';

/**
 * An implied floor: a small, faint pool of key light (falloff only) and a
 * tight, soft contact shadow where the strap meets it.
 */
export function Floor({ y, mobile }: { y: number; mobile: boolean }) {
  const pool = useMemo(() => floorPoolTexture(), []);
  return (
    <group position={[0, y, -0.55]}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} renderOrder={-1}>
        <planeGeometry args={[2.0, 1.5]} />
        <meshBasicMaterial
          color="#1d1c1a"
          map={pool}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <ContactShadow
        width={1.8}
        depth={1.8}
        far={0.25}
        blur={mobile ? 3 : 4}
        opacity={0.9}
        resolution={mobile ? 128 : 256}
      />
    </group>
  );
}
