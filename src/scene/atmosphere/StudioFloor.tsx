import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

import { look } from '../look';

/*
 * A dark glossy studio floor. It is unlit on purpose: its base is exactly the
 * page black (so there is no horizon line and no light can turn it grey), and
 * on top of that it adds a soft reflection of the watch that blurs and fades
 * with distance, like polished black stone.
 */
const shader = {
  name: 'StudioFloor',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    bg: { value: new THREE.Color() },
    strength: { value: 1 },
    texel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 bg;
    uniform float strength;
    uniform vec2 texel;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      // Sharp at the contact, softer further from the watch.
      float d = length(vWorld.xz - vec2(0.0, -0.55));
      float radius = mix(0.8, 3.2, smoothstep(0.0, 2.2, d));
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996;
        float r = sqrt((float(i) + 0.5) / 24.0);
        acc += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * r * radius * texel).rgb;
      }
      acc /= 24.0;
      vec3 reflection = max(acc - bg, 0.0);
      float fade = 1.0 - smoothstep(0.6, 5.5, d);
      gl_FragColor = vec4(bg + reflection * strength * fade, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function StudioFloor({ background }: { background: string }) {
  const reflector = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(40, 40), {
      textureWidth: 256,
      textureHeight: 256,
      clipBias: 0.002,
      multisample: 2,
      shader,
    });
    r.rotation.x = -Math.PI / 2;
    // Reflector clones the main camera, layers and all: the reflection must
    // only see layer 0 (the large forms), not the parts kept out of it.
    const getCamera = r.getReflectionCamera.bind(r);
    r.getReflectionCamera = (camera: THREE.Camera) => {
      const c = getCamera(camera);
      c.layers.set(0);
      return c;
    };
    (r.material as THREE.ShaderMaterial).uniforms.bg.value.set(background);
    return r;
  }, [background]);

  useFrame(() => {
    (reflector.material as THREE.ShaderMaterial).uniforms.strength.value = 0.5 * look.reflect;
  });

  return <primitive object={reflector} position-y={-0.006} />;
}
