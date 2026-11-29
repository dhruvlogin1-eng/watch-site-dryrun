import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { FROZEN_YAW } from '../lib/debug';
import { isMobile, prefersReducedMotion } from '../lib/media';
import { CameraRig, type Framing } from './CameraRig';
import { Floor } from './Floor';
import { Lighting } from './Lighting';
import { WATCH_HALF_HEIGHT_MM } from './watch/geometry';
import { WATCH_SCALE, Watch } from './watch/Watch';

const BG = '#0B0B0C';

const HALF_H = WATCH_HALF_HEIGHT_MM * WATCH_SCALE;

const DESKTOP_FRAMING: Framing = {
  width: 2.0,
  height: HALF_H * 2,
  marginTop: 0.11,
  marginBottom: 0.11,
  maxWidth: 0.5,
  elevation: 4,
};

const MOBILE_FRAMING: Framing = {
  width: 2.0,
  height: HALF_H * 2,
  marginTop: 0.08,
  marginBottom: 0.22,
  maxWidth: 0.82,
  elevation: 4,
};

/** Very slow turn: about 18 degrees either side over 28 seconds. */
function Turntable({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const still = useMemo(() => prefersReducedMotion(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    if (FROZEN_YAW !== null) {
      ref.current.rotation.y = FROZEN_YAW;
      return;
    }
    ref.current.rotation.y = still ? -0.22 : -0.22 + Math.sin((t / 28) * Math.PI * 2) * 0.31;
  });
  return <group ref={ref}>{children}</group>;
}

/** The single fixed 3D canvas. */
export function Stage() {
  const mobile = useMemo(() => isMobile(), []);

  return (
    <div className="stage" aria-hidden="true">
      <Canvas
        dpr={mobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 0, 8], fov: 30, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1;
        }}
      >
        <color attach="background" args={[BG]} />
        <CameraRig framing={mobile ? MOBILE_FRAMING : DESKTOP_FRAMING} />
        <Lighting />
        <Turntable>
          <Watch mobile={mobile} />
        </Turntable>
        <Floor y={-HALF_H - 0.03} mobile={mobile} />
      </Canvas>
    </div>
  );
}
