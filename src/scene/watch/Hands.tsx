import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { FROZEN_TIME } from '../../lib/debug';
import { parts } from '../parts';
import { dauphineGeometry, hubGeometry, secondsHandGeometry } from './geometry';
import type { WatchMaterials } from './materials';

const TAU = Math.PI * 2;

function plainNonIndexed(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  n.clearGroups();
  return n;
}

/** Hour hand plus the pinion beneath it (pinion sits 0.65 mm lower). */
function withPinion(hand: THREE.BufferGeometry) {
  const litCount = hand.groups[0].count;
  const pinion = plainNonIndexed(hubGeometry(1.05, 0.65).translate(0, 0, -0.65));
  const lit = plainNonIndexed(hand.clone());
  const all = mergeGeometries([lit, pinion])!;
  // Keep the facet groups: pinion joins the lit group at the end.
  all.clearGroups();
  const shadedStart = hand.groups[1].start;
  const shadedCount = hand.groups[1].count;
  // Reorder: [lit facets][pinion] stay contiguous by building a new order.
  const pos = all.attributes.position.array as Float32Array;
  const nrm = all.attributes.normal.array as Float32Array;
  const pinCount = pinion.attributes.position.count;
  const total = all.attributes.position.count;
  const order = [
    ...Array.from({ length: litCount }, (_, i) => i),
    ...Array.from({ length: pinCount }, (_, i) => total - pinCount + i),
    ...Array.from({ length: shadedCount }, (_, i) => shadedStart + i),
  ];
  const p2 = new Float32Array(order.length * 3);
  const n2 = new Float32Array(order.length * 3);
  order.forEach((src, dst) => {
    p2.set(pos.subarray(src * 3, src * 3 + 3), dst * 3);
    n2.set(nrm.subarray(src * 3, src * 3 + 3), dst * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n2, 3));
  g.addGroup(0, litCount + pinCount, 0);
  g.addGroup(litCount + pinCount, shadedCount, 1);
  return g;
}

/** Seconds hand plus its round cap. */
function withCap(hand: THREE.BufferGeometry) {
  const cap = plainNonIndexed(hubGeometry(0.4, 0.2).translate(0, 0, 0.32));
  return mergeGeometries([plainNonIndexed(hand), cap])!;
}

/** Hour, minute and sweeping seconds hand, showing the visitor's local time. */
export function Hands({ materials }: { materials: WatchMaterials }) {
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  const second = useRef<THREE.Mesh>(null);

  const geo = useMemo(
    () => ({
      // The round pinion sits under the hour hand and turns with it unseen:
      // merged into the hand's lit group to save a draw call.
      hour: withPinion(dauphineGeometry(11.3, 1.18, 2.3, 0.36)),
      minute: dauphineGeometry(15.7, 0.98, 2.6, 0.32),
      seconds: withCap(secondsHandGeometry()),
    }),
    [],
  );

  const faceted = useMemo(() => [materials.handSteel, materials.handShade], [materials]);

  useFrame(() => {
    const now = new Date();
    const s = FROZEN_TIME ? FROZEN_TIME.s : now.getSeconds() + now.getMilliseconds() / 1000;
    const m = (FROZEN_TIME ? FROZEN_TIME.m : now.getMinutes()) + s / 60 + (parts.handOffsetMinutes ?? 0);
    const h = ((FROZEN_TIME ? FROZEN_TIME.h : now.getHours()) % 12) + m / 60;
    // Clockwise when viewed from the front (+Z).
    if (hour.current) hour.current.rotation.z = -(h / 12) * TAU;
    if (minute.current) minute.current.rotation.z = -(m / 60) * TAU;
    if (second.current) second.current.rotation.z = -(s / 60) * TAU;
  });

  return (
    <group name="hands">
      <mesh name="hourHand" ref={hour} geometry={geo.hour} material={faceted} position-z={1.15} />
      <mesh name="minuteHand" ref={minute} geometry={geo.minute} material={faceted} position-z={1.7} />
      <mesh name="secondsHand" ref={second} geometry={geo.seconds} material={materials.goldAccent} position-z={2.2} />
    </group>
  );
}
