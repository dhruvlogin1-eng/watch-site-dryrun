import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { LAYER_NO_REFLECT, look } from '../look';
import { BEAMS } from './beams';

const WHITE = new THREE.Color(1, 1, 1);

const vertex = /* glsl */ `
  varying float vAlong;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vAlong = 1.0 - uv.y; // 0 at the apex, 1 at the far end
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Light falloff only: soft at the edges, fading along its length, with slow
// drifting density so it reads as air rather than a solid cone.
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSeed;
  varying float vAlong;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  varying vec2 vUv;
  void main() {
    float facing = abs(dot(normalize(vNormalW), normalize(vViewW)));
    float edge = pow(facing, 2.2);
    float length = smoothstep(0.0, 0.18, vAlong) * pow(1.0 - vAlong, 1.35);
    float a = vUv.x * 6.2831853;
    float drift = 0.78 + 0.22 * sin(a * 3.0 + uTime * 0.11 + uSeed) * sin(vAlong * 7.0 - uTime * 0.07 + uSeed * 2.0);
    float alpha = edge * length * drift * uOpacity;
    gl_FragColor = vec4(uColor * alpha, 1.0);
  }
`;

/** Slow volumetric light beams (additive cones). */
export function Beams() {
  const meshes = useMemo(
    () =>
      BEAMS.map((b, i) => {
        const g = new THREE.ConeGeometry(b.rBottom, b.length, 48, 1, true);
        // Apex at the origin, opening along -Y, then aimed along the beam.
        // ConeGeometry's tip is at +Y: shift it so the tip sits at the origin.
        g.translate(0, -b.length / 2, 0);
        const material = new THREE.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: fragment,
          uniforms: {
            uColor: { value: new THREE.Color() },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uSeed: { value: i * 1.7 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.FrontSide,
        });
        const mesh = new THREE.Mesh(g, material);
        mesh.position.copy(b.apex);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.dir);
        mesh.layers.set(LAYER_NO_REFLECT);
        mesh.renderOrder = 5;
        mesh.frustumCulled = false;
        return mesh;
      }),
    [],
  );

  useFrame(({ clock }) => {
    for (const m of meshes) {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      // A little paler than the key light: haze, not a coloured gel.
      u.uColor.value.copy(look.beamColor).lerp(WHITE, 0.45);
      u.uOpacity.value = look.beams * 0.06;
      u.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <group name="beams">
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}
