import { useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';

import { StudioFloor } from './atmosphere/StudioFloor';
import { ContactShadow } from './ContactShadow';
import { LAYER_NO_REFLECT } from './look';
import { parts } from './parts';
import { floorPoolTexture } from './watch/textures';

/**
 * The studio floor. Desktop: a dark glossy floor that softly reflects the
 * watch and fades into the dark with distance (fog). Phones: an implied
 * floor only. Both get a faint pool of key light and a tight contact shadow.
 */
export function Floor({ y, lite }: { y: number; lite: boolean }) {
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
      {!lite && <StudioFloor background="#0B0B0C" />}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={-0.002}
        renderOrder={-1}
        onUpdate={(m) => m.layers.set(LAYER_NO_REFLECT)}
      >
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
          blur={lite ? 3 : 4}
          opacity={0.9}
          resolution={lite ? 96 : 256}
        />
      </group>
    </group>
  );
}
