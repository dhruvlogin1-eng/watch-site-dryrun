import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

import { FROZEN_TIME } from '../../lib/debug';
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
      hour: dauphineGeometry(11.3, 1.18, 2.3, 0.36),
      minute: dauphineGeometry(15.7, 0.98, 2.6, 0.32),
      seconds: secondsHandGeometry(),
      pinion: hubGeometry(1.05, 0.65),
      cap: hubGeometry(0.4, 0.2),
    }),
    [],
  );

  const faceted = useMemo(() => [materials.handSteel, materials.handShade], [materials]);

  useFrame(() => {
    const now = new Date();
    const s = FROZEN_TIME ? FROZEN_TIME.s : now.getSeconds() + now.getMilliseconds() / 1000;
    const m = (FROZEN_TIME ? FROZEN_TIME.m : now.getMinutes()) + s / 60;
    const h = ((FROZEN_TIME ? FROZEN_TIME.h : now.getHours()) % 12) + m / 60;
    // Clockwise when viewed from the front (+Z).
    if (hour.current) hour.current.rotation.z = -(h / 12) * TAU;
    if (minute.current) minute.current.rotation.z = -(m / 60) * TAU;
    if (second.current) second.current.rotation.z = -(s / 60) * TAU;
  });

  return (
    <group name="hands">
      <mesh name="pinion" geometry={geo.pinion} material={materials.handSteel} position-z={0.5} />
      <mesh name="hourHand" ref={hour} geometry={geo.hour} material={faceted} position-z={1.15} />
      <mesh name="minuteHand" ref={minute} geometry={geo.minute} material={faceted} position-z={1.7} />
      <mesh name="secondsHand" ref={second} geometry={geo.seconds} material={materials.goldAccent} position-z={2.2} />
      <mesh name="secondsCap" geometry={geo.cap} material={materials.goldAccent} position-z={2.52} />
    </group>
  );
}
