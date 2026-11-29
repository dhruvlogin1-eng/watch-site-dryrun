import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';

import { isMobile } from '../lib/media';
import { Floor } from './Floor';
import { Lighting } from './Lighting';
import { StoryRig, WATCH_FRAME } from './StoryRig';
import { Watch } from './watch/Watch';

const BG = '#0B0B0C';

/** The single fixed 3D canvas. The story rig drives everything in it. */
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
          gl.toneMappingExposure = 0;
        }}
      >
        <color attach="background" args={[BG]} />
        <Lighting />
        <StoryRig mobile={mobile}>
          <Watch mobile={mobile} />
        </StoryRig>
        <Floor y={-WATCH_FRAME.height / 2 - 0.07} mobile={mobile} />
      </Canvas>
    </div>
  );
}
