import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';

import { FORCE_HQ } from '../lib/debug';
import { isMobile } from '../lib/media';
import { Beams } from './atmosphere/Beams';
import { Dust } from './atmosphere/Dust';
import { Effects } from './Effects';
import { Floor } from './Floor';
import { LAYER_NO_REFLECT } from './look';
import { Lighting } from './Lighting';
import { StoryRig, WATCH_FRAME } from './StoryRig';
import { Watch } from './watch/Watch';

const BG = '#0B0B0C';

/**
 * The single fixed 3D canvas. The story rig drives everything in it.
 * Phones get a lighter scene. On any device, PerformanceMonitor steps the
 * pixel ratio down when frames drop, and falls back to the lighter scene if
 * the frame rate keeps swinging.
 */
export function Stage() {
  const mobile = useMemo(() => isMobile(), []);
  const maxDpr = mobile ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
  const [dpr, setDpr] = useState(maxDpr);
  const [fallback, setFallback] = useState(false);
  const lite = mobile || fallback;

  return (
    <div className="stage" aria-hidden="true">
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 8], fov: 30, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl, camera, scene }) => {
          // The main camera also sees what the floor reflection skips.
          camera.layers.enable(LAYER_NO_REFLECT);
          scene.fog = new THREE.Fog(BG, 10, 20);
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 0;
        }}
      >
        <color attach="background" args={[BG]} />
        {!FORCE_HQ && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(1, Math.round((d - 0.25) * 100) / 100))}
          onIncline={() => setDpr((d) => Math.min(maxDpr, Math.round((d + 0.25) * 100) / 100))}
          onFallback={() => {
            setDpr(1);
            setFallback(true);
          }}
        />
        )}
        <Lighting />
        <StoryRig mobile={mobile}>
          <Watch lite={lite} />
        </StoryRig>
        <Floor y={-WATCH_FRAME.height / 2 - 0.07} lite={lite} />
        <Beams />
        <Dust count={lite ? 160 : 700} />
        {/* Desktop only: no post-processing on phones or struggling devices. */}
        {!lite && <Effects />}
      </Canvas>
    </div>
  );
}
