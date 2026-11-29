import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, Vignette } from '@react-three/postprocessing';
import { Effect } from 'postprocessing';
import * as THREE from 'three';

import { look } from './look';

/*
 * Exposure and neutral tone mapping in one pass. The composer switches the
 * renderer's tone mapping off, so it happens here, after bloom, on HDR values.
 * Khronos PBR Neutral, without its toe: the darks pass through untouched, so
 * the studio black stays #0B0B0C.
 */
const toneFragment = /* glsl */ `
  uniform float exposure;
  vec3 neutralNoToe(vec3 color) {
    const float startCompression = 0.76;
    const float desaturation = 0.15;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < startCompression) return color;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    color *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(color, vec3(newPeak), g);
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    outputColor = vec4(neutralNoToe(inputColor.rgb * exposure), inputColor.a);
  }
`;

class ExposureToneMappingEffect extends Effect {
  constructor() {
    super('ExposureToneMapping', toneFragment, {
      uniforms: new Map([['exposure', new THREE.Uniform(1)]]),
    });
  }
  update() {
    (this.uniforms.get('exposure') as THREE.Uniform<number>).value = look.exposure;
  }
}

type DofEffect = {
  target: THREE.Vector3 | null;
  cocMaterial: { focusRange: number };
};

/**
 * Desktop only: subtle depth of field on the subject, gentle bloom on metal
 * highlights only (a high threshold: glints, never glow), and a vignette.
 */
export function Effects() {
  const tone = useMemo(() => new ExposureToneMappingEffect(), []);
  const dof = useRef<DofEffect>(null);

  useFrame(() => {
    if (!dof.current) return;
    dof.current.target?.copy(look.dofTarget);
    dof.current.cocMaterial.focusRange = look.focusRange;
  });

  return (
    <EffectComposer multisampling={4}>
      <DepthOfField
        ref={dof as never}
        target={[0, 0, 0]}
        focusRange={6}
        bokehScale={2.2}
        resolutionScale={0.5}
      />
      <Bloom mipmapBlur luminanceThreshold={3} luminanceSmoothing={0.4} intensity={0.14} radius={0.3} levels={4} />
      <primitive object={tone} />
      <Vignette offset={0.28} darkness={0.62} />
    </EffectComposer>
  );
}
