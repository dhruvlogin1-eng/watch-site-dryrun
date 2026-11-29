import { Environment } from '@react-three/drei';

import { parts } from './parts';

import { HDRI_STUDIO } from '../lib/assets';

/** Self-hosted studio HDRI for reflections, plus one soft warm key light. */
export function Lighting() {
  return (
    <>
      <Environment
        files={HDRI_STUDIO}
        environmentIntensity={0.95}
        environmentRotation={[0, Math.PI * 0.15, 0]}
      />
      <directionalLight
        ref={(l) => {
          parts.keyLight = l ?? undefined;
        }}
        position={[-3.5, 4, 5]}
        intensity={1.6}
        color="#fff3e3"
      />
      <pointLight
        ref={(l) => {
          parts.sweepLight = l ?? undefined;
        }}
        intensity={0}
        distance={6}
        decay={2}
      />
    </>
  );
}
