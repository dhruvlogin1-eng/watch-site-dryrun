import { useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';

import { ContactShadow } from './ContactShadow';
import { parts } from './parts';
import { floorPoolTexture } from './watch/textures';

/**
 * An implied floor: a small, faint pool of key light (falloff only) and a
 * tight, soft contact shadow where the strap meets it.
 */
export function Floor({ y, mobile }: { y: number; mobile: boolean }) {
  const pool = useMemo(() => floorPoolTexture(), []);
  const poolMat = useRef<THREE.MeshBasicMaterial>(null);
  const shadow = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    parts.floor = {
      setOpacity: (k) => {
        if (poolMat.current) poolMat.current.opacity = k;
        if (shadow.current) shadow.current.visible = k > 0.01;
        if (shadow.current) {
          shadow.current.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
            if (m && 'opacity' in m && m.map) m.opacity = 0.9 * k;
          });
        }
      },
    };
    return () => {
      parts.floor = undefined;
    };
  }, []);
  return (
    <group position={[0, y, -0.55]}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} renderOrder={-1}>
        <planeGeometry args={[2.0, 1.5]} />
        <meshBasicMaterial
          ref={poolMat}
          color="#1d1c1a"
          map={pool}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={shadow}>
        <ContactShadow
          width={1.8}
          depth={1.8}
          far={0.25}
          blur={mobile ? 3 : 4}
          opacity={0.9}
          resolution={mobile ? 128 : 256}
        />
      </group>
    </group>
  );
}
