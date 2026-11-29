import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export type Framing = {
  /** Object size in world units. */
  width: number;
  height: number;
  /** Fraction of the viewport kept clear at the top and bottom. */
  marginTop: number;
  marginBottom: number;
  /** Fraction of the viewport width the object may use. */
  maxWidth: number;
  /** Camera elevation in degrees (looking slightly down). */
  elevation: number;
};

/**
 * Places the camera so the watch fills a safe area of the viewport, at any
 * aspect ratio, and never sits under the hero text.
 */
export function CameraRig({ framing }: { framing: Framing }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  useLayoutEffect(() => {
    const { width, height, marginTop, marginBottom, maxWidth, elevation } = framing;
    const aspect = size.width / size.height;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const usableH = 1 - marginTop - marginBottom;
    const dist = Math.max(height / (2 * t * usableH), width / (2 * t * aspect * maxWidth));

    // Shift the view so the watch is centred in the safe area.
    const visibleH = 2 * dist * t;
    const safeCentreFromTop = marginTop + usableH / 2;
    const targetY = -(0.5 - safeCentreFromTop) * visibleH;

    const el = THREE.MathUtils.degToRad(elevation);
    camera.position.set(0, targetY + Math.sin(el) * dist, Math.cos(el) * dist);
    camera.near = 0.1;
    camera.far = dist + 20;
    camera.lookAt(0, targetY, 0);
    camera.updateProjectionMatrix();
  }, [camera, size, framing]);

  return null;
}
