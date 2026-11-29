import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { LAYER_NO_REFLECT, look } from '../look';
import { BEAMS } from './beams';

const BOX_MIN = new THREE.Vector3(-3.4, -1.9, -3.6);
const BOX_SIZE = new THREE.Vector3(6.8, 6.0, 6.0);

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uBoxMin;
  uniform vec3 uBoxSize;
  uniform vec3 uApex[3];
  uniform vec3 uDir[3];
  uniform vec3 uShape[3]; // length, rTop, rBottom
  attribute vec4 seed;
  varying float vLight;
  void main() {
    // Slow drift: a gentle fall plus a lazy swirl, wrapped inside the box.
    vec3 p = position;
    float t = uTime * (0.6 + 0.4 * seed.w);
    p += vec3(sin(t * 0.07 + seed.x * 6.28) * 0.35, -t * 0.012, cos(t * 0.05 + seed.y * 6.28) * 0.35);
    p = uBoxMin + mod(p - uBoxMin, uBoxSize);
    // Visible only inside a beam, brighter near its core.
    float light = 0.0;
    for (int i = 0; i < 3; i++) {
      vec3 d = p - uApex[i];
      float along = dot(d, uDir[i]);
      float f = clamp(along / uShape[i].x, 0.0, 1.0);
      float radius = mix(uShape[i].y, uShape[i].z, f);
      float r = length(d - uDir[i] * along);
      float inside = (1.0 - smoothstep(radius * 0.45, radius, r)) * step(0.0, along) * step(along, uShape[i].x);
      light = max(light, inside * (1.0 - f * 0.6));
    }
    vLight = light;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.9 + seed.z * 1.6) * uPixelRatio * (6.0 / -mv.z);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float soft = smoothstep(0.5, 0.0, d);
    float a = soft * vLight * uOpacity;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;

/** Fine dust drifting through the beams (one draw call). */
export function Dust({ count }: { count: number }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const points = useMemo(() => {
    let seedN = 5;
    const rand = () => {
      seedN = (seedN * 16807) % 2147483647;
      return (seedN - 1) / 2147483646;
    };
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = BOX_MIN.x + rand() * BOX_SIZE.x;
      pos[i * 3 + 1] = BOX_MIN.y + rand() * BOX_SIZE.y;
      pos[i * 3 + 2] = BOX_MIN.z + rand() * BOX_SIZE.z;
      seeds.set([rand(), rand(), rand(), rand()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uBoxMin: { value: BOX_MIN },
        uBoxSize: { value: BOX_SIZE },
        uApex: { value: BEAMS.map((b) => b.apex) },
        uDir: { value: BEAMS.map((b) => b.dir) },
        uShape: { value: BEAMS.map((b) => new THREE.Vector3(b.length, b.rTop, b.rBottom)) },
        uColor: { value: new THREE.Color() },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Points(g, material);
    p.layers.set(LAYER_NO_REFLECT);
    p.frustumCulled = false;
    p.renderOrder = 6;
    return p;
  }, [count]);

  useFrame(({ clock }) => {
    const u = (points.material as THREE.ShaderMaterial).uniforms;
    u.uTime.value = clock.getElapsedTime();
    u.uPixelRatio.value = dpr;
    u.uColor.value.copy(look.beamColor);
    u.uOpacity.value = look.dust * 0.75;
  });

  return <primitive object={points} />;
}
