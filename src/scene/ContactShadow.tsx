import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYER_FLOOR_CONTACT, LAYER_NO_REFLECT } from './look';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';

type Props = {
  /** Footprint of the shadow on the floor, in world units. */
  width: number;
  depth: number;
  /** Only geometry within this distance above the floor casts a shadow. */
  far: number;
  /** Blur radius in texels. */
  blur: number;
  opacity: number;
  resolution: number;
};

/**
 * A tight contact shadow. The scene is rendered from below into a small
 * texture as darkness that fades with height, blurred in its own screen-space
 * pass, and laid on the floor.
 */
export function ContactShadow({ width, depth, far, blur, opacity, resolution }: Props) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const plane = useRef<THREE.Mesh>(null);

  const parts = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(resolution, resolution);
    const targetBlur = new THREE.WebGLRenderTarget(resolution, resolution);
    target.texture.generateMipmaps = targetBlur.texture.generateMipmaps = false;

    // Looks straight up from the floor.
    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, depth / 2, -depth / 2, 0, far);
    camera.rotation.x = Math.PI / 2;
    // Only the parts that can touch the floor (the strap or bracelet) cast it.
    camera.layers.set(LAYER_FLOOR_CONTACT);

    // Darkness = closeness to the floor, falling off steeply with height.
    const depthMaterial = new THREE.MeshDepthMaterial();
    depthMaterial.depthTest = depthMaterial.depthWrite = false;
    depthMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        'vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 2.5 ) );',
      );
    };

    // Separable blur, done on a full-screen quad with its own camera.
    const blurCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    const h = new THREE.ShaderMaterial(HorizontalBlurShader);
    const v = new THREE.ShaderMaterial(VerticalBlurShader);
    h.depthTest = v.depthTest = false;
    return { target, targetBlur, camera, depthMaterial, blurCamera, quad, h, v };
  }, [width, depth, far, resolution]);

  useEffect(
    () => () => {
      parts.target.dispose();
      parts.targetBlur.dispose();
      parts.depthMaterial.dispose();
      parts.h.dispose();
      parts.v.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const { target, targetBlur, camera, depthMaterial, blurCamera, quad, h, v } = parts;
    if (!plane.current) return;
    const background = scene.background;
    const override = scene.overrideMaterial;
    plane.current.visible = false;
    scene.background = null;
    scene.overrideMaterial = depthMaterial;
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);
    scene.overrideMaterial = override;
    scene.background = background;

    for (const pass of [1, 0.5]) {
      quad.material = h;
      h.uniforms.tDiffuse.value = target.texture;
      h.uniforms.h.value = (blur * pass) / resolution;
      gl.setRenderTarget(targetBlur);
      gl.render(quad, blurCamera);
      quad.material = v;
      v.uniforms.tDiffuse.value = targetBlur.texture;
      v.uniforms.v.value = (blur * pass) / resolution;
      gl.setRenderTarget(target);
      gl.render(quad, blurCamera);
    }
    gl.setRenderTarget(null);
    plane.current.visible = true;
  });

  return (
    <group>
      <primitive object={parts.camera} />
      <mesh
        ref={plane}
        rotation-x={-Math.PI / 2}
        scale={[1, -1, 1]}
        renderOrder={0}
        onUpdate={(m) => m.layers.set(LAYER_NO_REFLECT)}
      >
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial
          map={parts.target.texture}
          color="#000000"
          transparent
          opacity={opacity}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
