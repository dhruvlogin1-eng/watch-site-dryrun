import { Canvas } from '@react-three/fiber';

import { isMobile } from '../lib/media';

const BG = '#0B0B0C';

/** The single fixed 3D canvas. Empty for now. */
export function Stage() {
  const mobile = isMobile();

  return (
    <div className="stage" aria-hidden="true">
      <Canvas
        dpr={mobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 0, 6], fov: 30, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[BG]} />
      </Canvas>
    </div>
  );
}
