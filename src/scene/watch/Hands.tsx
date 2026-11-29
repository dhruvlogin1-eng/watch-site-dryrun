import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

import { dauphineGeometry, hubGeometry, secondsHandGeometry } from './geometry';
import type { WatchMaterials } from './materials';

const TAU = Math.PI * 2;

/** Hour, minute and sweeping seconds hand, showing the visitor's local time. */
export function Hands({ materials }: { materials: WatchMaterials }) {
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  const second = useRef<THREE.Mesh>(null);

  const geo = useMemo(
    () => ({
      hour: dauphineGeometry(10.4, 0.82, 1.9),
      minute: dauphineGeometry(14.8, 0.66, 2.2),
      seconds: secondsHandGeometry(),
      pinion: hubGeometry(1.05, 0.65),
      cap: hubGeometry(0.42, 0.25),
    }),
    [],
  );

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    // Clockwise when viewed from the front (+Z).
    if (hour.current) hour.current.rotation.z = -(h / 12) * TAU;
    if (minute.current) minute.current.rotation.z = -(m / 60) * TAU;
    if (second.current) second.current.rotation.z = -(s / 60) * TAU;
  });

  return (
    <group name="hands">
      <mesh name="pinion" geometry={geo.pinion} material={materials.handSteel} position-z={0.5} />
      <mesh name="hourHand" ref={hour} geometry={geo.hour} material={materials.handSteel} position-z={1.15} />
      <mesh name="minuteHand" ref={minute} geometry={geo.minute} material={materials.handSteel} position-z={1.55} />
      <mesh name="secondsHand" ref={second} geometry={geo.seconds} material={materials.goldAccent} position-z={1.95} />
      <mesh name="secondsCap" geometry={geo.cap} material={materials.goldAccent} position-z={2.25} />
    </group>
  );
}
