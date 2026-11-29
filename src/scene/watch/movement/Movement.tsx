import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useEnvironment } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { HDRI_STUDIO } from '../../../lib/assets';
import {
  balanceShape,
  discShape,
  escapeWheelShape,
  gearShape,
  palletForkShapes,
  screwHalves,
} from './shapes';
import { arm, boss, outlineShape } from './outline';
import { cotesRoughnessMap, perlageAnisotropyMap } from './textures';
import { registerEnv } from '../../envRegistry';

/*
 * A hand-wound movement, 30.4 mm across, built from code. Millimetres, with
 * the decorated side facing the dial (+Z) so the close-up can look straight
 * at it.
 *
 * Gear train (wheel teeth / next pinion leaves):
 *   barrel 72 -> centre pinion 9      barrel turns once in 8 h
 *   centre 48 -> third pinion 8       centre wheel: 1 turn per hour
 *   third 60  -> fourth pinion 6      third wheel: 6 turns per hour
 *   fourth 60 -> escape pinion 6      fourth wheel: 1 turn per minute
 *   escape wheel, 15 teeth            10 turns per minute
 * Balance: 2.5 Hz (18,000 beats per hour); one escape tooth per oscillation.
 */

const BALANCE_HZ = 2.5;
const BALANCE_AMPLITUDE = THREE.MathUtils.degToRad(218);

// Layers (bottom z, mm). Wheels that overlap in plan sit on different layers.
const PLATE_TOP = -2.4;
const L1 = -2.3;
const L2 = -1.95;
const L3 = -1.6;
const L4 = -1.25;
const WHEEL_T = 0.25;
const BRIDGE_BOTTOM = -0.85;
const BRIDGE_T = 0.45; // thin bridges, as in fine finishing
const BRIDGE_TOP = BRIDGE_BOTTOM + BRIDGE_T;

const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
const fromAngle = (p: THREE.Vector2, dist: number, deg: number) =>
  p.clone().add(v2(Math.cos(THREE.MathUtils.degToRad(deg)) * dist, Math.sin(THREE.MathUtils.degToRad(deg)) * dist));
const centreDistance = (m: number, z1: number, z2: number) => (m * (z1 + z2)) / 2;

// Pivot positions, solved from the meshing centre distances.
const CENTRE = v2(0, 0);
const BARREL = fromAngle(CENTRE, centreDistance(0.18, 72, 9), 135);
const THIRD = fromAngle(CENTRE, centreDistance(0.2, 48, 8), -30);
const FOURTH = fromAngle(THIRD, centreDistance(0.15, 60, 6), -100);
const ESCAPE = fromAngle(FOURTH, centreDistance(0.15, 60, 6), 190);
const BALANCE = v2(-9, -5);
const towardBalance = BALANCE.clone().sub(ESCAPE).normalize();
const FORK = ESCAPE.clone().addScaledVector(towardBalance, 2.9);
const FORK_ANGLE = Math.atan2(BALANCE.y - FORK.y, BALANCE.x - FORK.x);

const angleTo = (from: THREE.Vector2, to: THREE.Vector2) => Math.atan2(to.y - from.y, to.x - from.x);

function extrude(shape: THREE.Shape | THREE.Shape[], depth: number, bevel = 0.03, curveSegments = 6) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments,
  });
  g.translate(0, 0, bevel);
  return g;
}

function plain(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  n.clearGroups();
  if (!n.getAttribute('uv')) {
    n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
  }
  return n;
}

function axle(z0: number, z1: number, r = 0.28) {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 16);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

type ArborSpec = {
  wheel: THREE.Shape;
  wheelZ: number;
  /** Rotation baked into the wheel so a tooth faces the next pinion at rest. */
  wheelPhase: number;
  pinion?: { teeth: number; module: number; z0: number; z1: number; phase: number };
};

const GILT = new THREE.Color('#c8a96a');
const STEEL = new THREE.Color('#d0d1d5');

function tint(g: THREE.BufferGeometry, color: THREE.Color) {
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/**
 * One arbor: gilt wheel plus steel pinion and axle, told apart by vertex
 * colour so the whole arbor is a single draw call.
 */
function arborGeometry({ wheel, wheelZ, wheelPhase, pinion }: ArborSpec) {
  const w = extrude(wheel, WHEEL_T, 0.03, 4);
  w.rotateZ(wheelPhase);
  w.translate(0, 0, wheelZ);
  const steel: THREE.BufferGeometry[] = [axle(PLATE_TOP, BRIDGE_BOTTOM)];
  if (pinion) {
    const p = extrude(gearShape({ teeth: pinion.teeth, module: pinion.module, pinion: true }), pinion.z1 - pinion.z0, 0.02, 3);
    p.rotateZ(pinion.phase);
    p.translate(0, 0, pinion.z0);
    steel.push(p);
  }
  return mergeGeometries([tint(plain(w), GILT), ...steel.map((g) => tint(plain(g), STEEL))])!;
}

/** Bake phases so each wheel tooth sits in the next pinion's gap at rest. */
function toothToward(from: THREE.Vector2, to: THREE.Vector2) {
  return angleTo(from, to);
}
function gapToward(from: THREE.Vector2, to: THREE.Vector2, teeth: number) {
  return angleTo(from, to) - Math.PI / teeth;
}

function buildGeometry() {
  // Arbors.
  const barrel = arborGeometry({
    wheel: gearShape({ teeth: 72, module: 0.18, spokes: 0 }),
    wheelZ: L1,
    wheelPhase: toothToward(BARREL, CENTRE),
  });
  const centre = arborGeometry({
    wheel: gearShape({ teeth: 48, module: 0.2, spokes: 4, hubRadius: 0.7 }),
    wheelZ: L2,
    wheelPhase: toothToward(CENTRE, THIRD),
    pinion: { teeth: 9, module: 0.18, z0: L1 - 0.05, z1: L1 + WHEEL_T + 0.05, phase: gapToward(CENTRE, BARREL, 9) },
  });
  const third = arborGeometry({
    wheel: gearShape({ teeth: 60, module: 0.15, spokes: 5, hubRadius: 0.6 }),
    wheelZ: L3,
    wheelPhase: toothToward(THIRD, FOURTH),
    pinion: { teeth: 8, module: 0.2, z0: L2 - 0.05, z1: L2 + WHEEL_T + 0.05, phase: gapToward(THIRD, CENTRE, 8) },
  });
  const fourth = arborGeometry({
    wheel: gearShape({ teeth: 60, module: 0.15, spokes: 5, hubRadius: 0.6 }),
    wheelZ: L4,
    wheelPhase: toothToward(FOURTH, ESCAPE),
    pinion: { teeth: 6, module: 0.15, z0: L3 - 0.05, z1: L3 + WHEEL_T + 0.05, phase: gapToward(FOURTH, THIRD, 6) },
  });
  const escape = arborGeometry({
    wheel: escapeWheelShape(),
    wheelZ: L3,
    wheelPhase: 0,
    pinion: { teeth: 6, module: 0.15, z0: L4 - 0.05, z1: L4 + WHEEL_T + 0.05, phase: gapToward(ESCAPE, FOURTH, 6) },
  });

  // Main plate: a disc with a bevelled edge. Perlage on top.
  const plate = extrude(discShape(0, 0, 15.2), 1.2, 0.15, 96);
  plate.translate(0, 0, PLATE_TOP - 1.2);

  // Bridges: flowing outlines traced from smooth unions of tapered arms and
  // round bosses. Train bridge over the going train and pallets, barrel
  // bridge, balance cock. One geometry; group 0 = tops (Cotes de Geneve),
  // group 1 = polished bevels (anglage) and flanks.
  const bridgeShapes = [
    outlineShape([
      arm(v2(12.4, -5.6), THIRD, 1.65, 1.05),
      arm(THIRD, CENTRE, 1.05, 0.9),
      arm(THIRD, FOURTH, 1.05, 0.95),
      arm(FOURTH, ESCAPE, 0.95, 0.82),
      arm(ESCAPE, FORK, 0.82, 0.7),
      arm(FOURTH, v2(8.0, -12.2), 0.95, 1.4),
      boss(CENTRE, 1.1),
      boss(THIRD, 1.3),
      boss(FOURTH, 1.2),
      boss(ESCAPE, 1.05),
      boss(FORK, 0.95),
    ], 0.55),
    outlineShape([
      boss(BARREL, 3.7),
      arm(BARREL, v2(-12.2, 8.4), 2.0, 1.6),
      arm(BARREL, v2(-1.6, 12.8), 1.6, 1.2),
    ], 0.7),
    outlineShape([arm(v2(-14.2, -8.9), BALANCE, 1.8, 0.7), boss(BALANCE, 1.05)], 0.6),
  ];
  // A single flat 45-degree chamfer (anglage) all round: one crisp polished line.
  const chamfer = 0.12;
  const bridges = new THREE.ExtrudeGeometry(bridgeShapes, {
    depth: BRIDGE_T - chamfer * 2,
    bevelEnabled: true,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelSegments: 1,
    curveSegments: 24,
  });
  bridges.translate(0, 0, BRIDGE_BOTTOM + chamfer);

  // Balance wheel and roller.
  const balance = mergeGeometries([
    plain(extrude(balanceShape(), 0.3, 0.05, 64)),
    plain(axle(-0.25, 0.65, 0.22)),
    plain((() => {
      const roller = extrude(discShape(0, 0, 0.85), 0.2, 0.03, 24);
      roller.translate(0, 0, -0.3);
      return roller;
    })()),
  ])!;

  // Pallet fork, in its own frame (lever along +X toward the balance).
  const forkLength = BALANCE.distanceTo(FORK) - 0.75;
  const fork = extrude(palletForkShapes(forkLength), 0.2, 0.03, 6);

  // Jewels and screws (instanced).
  // Jewel setting: a polished countersink (a small cone) that catches a ring of
  // light, a glassy ruby dome sunk into it, and a dark pivot hole at its heart.
  const sink = new THREE.LatheGeometry(
    [new THREE.Vector2(0.36, -0.07), new THREE.Vector2(0.42, 0.0), new THREE.Vector2(0.66, 0.025)],
    40,
  );
  sink.rotateX(Math.PI / 2);
  const jewel = new THREE.SphereGeometry(0.38, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  jewel.rotateX(Math.PI / 2);
  jewel.scale(1, 1, 0.42);
  jewel.translate(0, 0, -0.06);
  const jewelCore = new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16);
  jewelCore.rotateX(Math.PI / 2);
  jewelCore.translate(0, 0, -0.02);
  const sinkAndCore = mergeGeometries([tint(plain(sink), STEEL), tint(plain(jewelCore), new THREE.Color('#0b0708'))])!;
  sinkAndCore.computeVertexNormals();

  const screw = mergeGeometries(screwHalves().map((h) => plain(extrude(h, 0.3, 0.07, 16))))!;
  screw.computeVertexNormals();

  // Rotor (self-winding weight): a skeletonised half disc with Geneva
  // stripes, a heavy gilt rim and a hub. Mass towards local +Y.
  const plateShape = new THREE.Shape();
  plateShape.absarc(0, 0, 12.7, 0, Math.PI, false);
  plateShape.absarc(0, 0, 3.0, Math.PI, 0, true);
  for (const [a0, a1] of [
    [0.32, 1.38],
    [1.76, 2.82],
  ]) {
    const w = new THREE.Path();
    w.absarc(0, 0, 11.2, a0, a1, false);
    w.absarc(0, 0, 5.2, a1, a0, true);
    w.closePath();
    plateShape.holes.push(w);
  }
  const rotorPlate = extrude(plateShape, 0.2, 0.04, 48);
  const rimShape = new THREE.Shape();
  rimShape.absarc(0, 0, 14.5, 0, Math.PI, false);
  rimShape.absarc(0, 0, 12.6, Math.PI, 0, true);
  const rotorRim = mergeGeometries([
    plain(extrude(rimShape, 0.3, 0.06, 64)),
    plain(extrude(discShape(0, 0, 2.7), 0.28, 0.05, 32)),
  ])!;
  rotorRim.computeVertexNormals();

  return { barrel, centre, third, fourth, escape, plate, bridges, balance, fork, forkLength, jewel, sinkAndCore, screw, rotorPlate, rotorRim };
}

const JEWELS: [number, number][] = [
  [CENTRE.x, CENTRE.y],
  [THIRD.x, THIRD.y],
  [FOURTH.x, FOURTH.y],
  [ESCAPE.x, ESCAPE.y],
  [FORK.x, FORK.y],
  [BALANCE.x, BALANCE.y],
];

const SCREWS: [number, number, number][] = [
  [11.3, -5.7, 0.4],
  [8.1, -11.4, 2.0],
  [-11.4, 8.1, 1.3],
  [-1.9, 12.0, 2.6],
  [BARREL.x + 2.3, BARREL.y - 1.9, 0.9],
  [-13.3, -8.6, 2.7],
  [(CENTRE.x + THIRD.x) / 2, (CENTRE.y + THIRD.y) / 2, 1.8],
];

/** Hairspring: a flat Archimedean spiral, rebuilt each frame as it breathes. */
const SPRING = { r0: 0.75, r1: 2.9, turns: 9, points: 520, width: 0.09 };

function createMaterials() {
  const anisotropyMap = perlageAnisotropyMap();
  anisotropyMap.repeat.set(1 / 7.2, 1 / 7.2); // 0.9 mm spots
  const cotes = cotesRoughnessMap();
  cotes.repeat.set(1 / 1.1, 1); // fine 1.1 mm stripes
  cotes.rotation = Math.PI / 5;

  return {
    // Darker rhodium grey with soft perlage, so the bridges and gilt train
    // read on top of it.
    plate: new THREE.MeshPhysicalMaterial({
      name: 'platePerlage',
      color: '#74767b',
      metalness: 1,
      roughness: 0.46,
      anisotropy: 0.28,
      anisotropyMap,
      envMapIntensity: 0.6,
    }),
    // Bridge tops: subtle Geneva stripes. A little rougher and dimmer than
    // mirror polish so they never wash out to white as the watch turns.
    bridgeTop: new THREE.MeshPhysicalMaterial({
      name: 'bridgeCotes',
      color: '#aeafb3',
      metalness: 1,
      roughness: 1,
      roughnessMap: cotes,
      anisotropy: 0.35,
      anisotropyRotation: Math.PI / 5,
      envMapIntensity: 0.55,
    }),
    polished: new THREE.MeshPhysicalMaterial({
      name: 'movementPolished',
      color: '#dcdde1',
      metalness: 1,
      roughness: 0.12,
      clearcoat: 0.6,
      clearcoatRoughness: 0.04,
    }),
    gilt: new THREE.MeshPhysicalMaterial({
      name: 'giltWheel',
      color: '#c8a96a',
      metalness: 1,
      roughness: 0.24,
      clearcoat: 0.4,
    }),
    // Wheels and pinions: colour comes from the vertices (gilt or steel).
    arbor: new THREE.MeshPhysicalMaterial({
      name: 'arbor',
      color: '#ffffff',
      vertexColors: true,
      metalness: 1,
      roughness: 0.22,
      clearcoat: 0.4,
    }),
    // Ruby without a refraction pass (that would re-render the whole scene):
    // a deep crimson stone under a clear, glossy coat. With the dark pivot
    // hole and the polished countersink around it, it still reads as depth.
    ruby: new THREE.MeshPhysicalMaterial({
      name: 'ruby',
      color: '#8a0a1c',
      metalness: 0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0,
      ior: 1.77,
      specularIntensity: 1,
      sheen: 0.6,
      sheenColor: new THREE.Color('#ff4a5c'),
      sheenRoughness: 0.35,
      envMapIntensity: 2,
    }),
    // Polished countersink, with the dark pivot hole (vertex colours).
    setting: new THREE.MeshPhysicalMaterial({
      name: 'jewelSetting',
      color: '#ffffff',
      vertexColors: true,
      metalness: 1,
      roughness: 0.1,
      clearcoat: 0.5,
    }),
    hairspring: new THREE.MeshPhysicalMaterial({
      name: 'hairspring',
      color: '#cfd0d4',
      metalness: 1,
      roughness: 0.25,
      side: THREE.DoubleSide,
    }),
  };
}

/**
 * Starts hidden; the story rig shows it for the exploded view and close-up.
 * lite (phones): fewer wheels, no pallet fork, a lighter hairspring, and
 * glossy rubies without transmission.
 */
export function Movement({ lite = false }: { lite?: boolean }) {
  const geo = useMemo(() => buildGeometry(), []);
  const materials = useMemo(() => createMaterials(), []);

  const env = useEnvironment({ files: HDRI_STUDIO });
  useLayoutEffect(() => {
    for (const m of Object.values(materials)) {
      m.envMap = env;
      // Studio turned so the plate and bridge tops never mirror the softbox
      // head-on in the close-up: grey rhodium, not white.
      registerEnv(m, 0, Math.PI * 0.25);
      m.needsUpdate = true;
    }
  }, [env, materials]);

  const jewels = useRef<THREE.InstancedMesh>(null);
  const cores = useRef<THREE.InstancedMesh>(null);
  const screws = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    JEWELS.forEach(([x, y], i) => {
      jewels.current!.setMatrixAt(i, m.makeTranslation(x, y, BRIDGE_TOP));
      cores.current!.setMatrixAt(i, m.makeTranslation(x, y, BRIDGE_TOP));
    });
    for (const mesh of [jewels.current!, cores.current!]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    SCREWS.forEach(([x, y, rot], i) => {
      m.makeRotationZ(rot).setPosition(x, y, BRIDGE_TOP - 0.06);
      screws.current!.setMatrixAt(i, m);
    });
    screws.current!.instanceMatrix.needsUpdate = true;
    screws.current!.computeBoundingSphere();
  }, []);

  // Hairspring ribbon.
  const springPoints = lite ? 260 : SPRING.points;
  const spring = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = springPoints;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const normals = new Float32Array(n * 2 * 3);
    for (let i = 0; i < n * 2; i++) normals[i * 3 + 2] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    g.setIndex(index);
    return g;
  }, [springPoints]);

  const refs = {
    barrel: useRef<THREE.Mesh>(null),
    centre: useRef<THREE.Mesh>(null),
    third: useRef<THREE.Mesh>(null),
    fourth: useRef<THREE.Mesh>(null),
    escape: useRef<THREE.Mesh>(null),
    balance: useRef<THREE.Mesh>(null),
    fork: useRef<THREE.Mesh>(null),
  };
  const group = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  const rotorState = useMemo(
    () => ({ angle: 0, velocity: 0, q: new THREE.Quaternion(), g: new THREE.Vector3() }),
    [],
  );

  const updateSpring = (theta: number) => {
    const pos = spring.attributes.position as THREE.BufferAttribute;
    const { r0, r1, turns, width } = SPRING;
    const points = springPoints;
    for (let i = 0; i < points; i++) {
      const s = i / (points - 1);
      const r = r0 + (r1 - r0) * s;
      // The inner end turns with the balance, the outer end is pinned.
      const a = s * turns * Math.PI * 2 + theta * (1 - s);
      const c = Math.cos(a);
      const sn = Math.sin(a);
      pos.setXYZ(i * 2, c * (r - width / 2), sn * (r - width / 2), 0);
      pos.setXYZ(i * 2 + 1, c * (r + width / 2), sn * (r + width / 2), 0);
    }
    pos.needsUpdate = true;
    spring.computeBoundingSphere();
  };

  useFrame(({ clock }, delta) => {
    if (!group.current?.visible) return;

    // Rotor: a pendulum under real gravity. Gravity is taken in the rotor's
    // own frame, so turning the watch over sets it swinging, and it settles.
    const r = rotor.current;
    if (r?.visible && r.parent) {
      const st = rotorState;
      r.parent.getWorldQuaternion(st.q).invert();
      st.g.set(0, -1, 0).applyQuaternion(st.q);
      const inPlane = Math.hypot(st.g.x, st.g.y);
      const down = Math.atan2(st.g.y, st.g.x);
      const steps = Math.min(12, Math.ceil(Math.min(delta, 0.2) / 0.016));
      const dt = Math.min(delta, 0.2) / Math.max(steps, 1);
      for (let i = 0; i < steps; i++) {
        const torque = 30 * inPlane * Math.sin(down - (st.angle + Math.PI / 2));
        st.velocity += (torque - 1.4 * st.velocity) * dt;
        st.angle += st.velocity * dt;
      }
      r.rotation.z = st.angle;
    }
    const t = clock.getElapsedTime();
    const beatsF = t * BALANCE_HZ * 2;
    const beats = Math.floor(beatsF);
    const frac = beatsF - beats;
    // Each beat releases the escape wheel by half a tooth, quickly, then it locks.
    const step = 1 - (1 - Math.min(frac / 0.14, 1)) ** 3;
    const escape = -((beats + step) * Math.PI * 2) / 15 / 2;
    // Up the train: each arbor turns the opposite way at the gear ratio.
    const fourth = -escape * (6 / 60);
    const third = -fourth * (6 / 60);
    const centre = -third * (8 / 48);
    const barrel = -centre * (9 / 72);
    if (refs.escape.current) refs.escape.current.rotation.z = escape;
    if (refs.fourth.current) refs.fourth.current.rotation.z = fourth;
    if (refs.third.current) refs.third.current.rotation.z = third;
    if (refs.centre.current) refs.centre.current.rotation.z = centre;
    if (refs.barrel.current) refs.barrel.current.rotation.z = barrel;

    const theta = BALANCE_AMPLITUDE * Math.sin(Math.PI * 2 * BALANCE_HZ * t);
    refs.balance.current!.rotation.z = theta;
    updateSpring(theta);

    // The fork flicks from one banking pin to the other at each beat.
    const from = beats % 2 === 0 ? -1 : 1;
    const side = from + (-from - from) * step;
    if (refs.fork.current) refs.fork.current.rotation.z = FORK_ANGLE + side * 0.14;
  });

  useLayoutEffect(() => updateSpring(0), []); // eslint-disable-line react-hooks/exhaustive-deps


  return (
    <group name="movement" ref={group} visible={false}>
      <mesh name="mainPlate" geometry={geo.plate} material={[materials.plate, materials.polished]} />
      <mesh name="bridges" geometry={geo.bridges} material={[materials.bridgeTop, materials.polished]} />

      {!lite && (
        <group position={[BARREL.x, BARREL.y, 0]}>
          <mesh name="barrel" ref={refs.barrel} geometry={geo.barrel} material={materials.arbor} />
        </group>
      )}
      <mesh name="centreWheel" ref={refs.centre} geometry={geo.centre} material={materials.arbor} position={[CENTRE.x, CENTRE.y, 0]} />
      {!lite && (
        <mesh name="thirdWheel" ref={refs.third} geometry={geo.third} material={materials.arbor} position={[THIRD.x, THIRD.y, 0]} />
      )}
      <mesh name="fourthWheel" ref={refs.fourth} geometry={geo.fourth} material={materials.arbor} position={[FOURTH.x, FOURTH.y, 0]} />
      <mesh name="escapeWheel" ref={refs.escape} geometry={geo.escape} material={materials.arbor} position={[ESCAPE.x, ESCAPE.y, 0]} />
      {!lite && (
        <mesh
          name="palletFork"
          ref={refs.fork}
          geometry={geo.fork}
          material={materials.polished}
          position={[FORK.x, FORK.y, L3]}
          rotation-z={FORK_ANGLE}
        />
      )}

      <group position={[BALANCE.x, BALANCE.y, L4 + 0.05]}>
        <mesh name="balanceWheel" ref={refs.balance} geometry={geo.balance} material={materials.gilt} />
        <mesh
          name="hairspring"
          geometry={spring}
          material={materials.hairspring}
          position-z={0.31}
          frustumCulled={false}
        />
      </group>

      <instancedMesh name="jewelSettings" ref={cores} args={[geo.sinkAndCore, materials.setting, JEWELS.length]} />
      <instancedMesh name="jewels" ref={jewels} args={[geo.jewel, materials.ruby, JEWELS.length]} />
      <instancedMesh name="screws" ref={screws} args={[geo.screw, materials.polished, SCREWS.length]} />

      {/* Shown only when the watch is turned over (the story rig toggles it). */}
      <group name="rotor" ref={rotor} position-z={BRIDGE_TOP + 0.28} visible={false}>
        <mesh name="rotorPlate" geometry={geo.rotorPlate} material={materials.bridgeTop} />
        <mesh name="rotorRim" geometry={geo.rotorRim} material={materials.gilt} />
      </group>
    </group>
  );
}
