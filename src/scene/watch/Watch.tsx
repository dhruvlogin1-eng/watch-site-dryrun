import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';

import { Crystal } from './Crystal';
import { Hands } from './Hands';
import {
  CASE_MID_Z,
  DIAL_R,
  DIAL_Z,
  LUG_X,
  bezelGeometry,
  caseBackGeometry,
  caseMiddleGeometry,
  crownGeometry,
  crownTubeGeometry,
  dialGeometry,
  flangeGeometry,
  lugGeometry,
  markerGeometry,
  markerMatrices,
  plateGeometry,
  stitchGeometry,
  stitchMatrices,
  strapGeometry,
} from './geometry';
import { createWatchMaterials } from './materials';
import { dialPrintTexture } from './textures';

/** World units per millimetre: the 40 mm case is 1.6 units across. */
export const WATCH_SCALE = 0.04;

type WatchProps = ThreeElements['group'] & { mobile: boolean };

/**
 * The ORVANE Meridian, built entirely from code.
 * Named groups (crystal, bezel, hands, dial, movement, caseBack, case, strap)
 * can be animated apart for the exploded view.
 */
export function Watch({ mobile, ...props }: WatchProps) {
  const materials = useMemo(() => createWatchMaterials(), []);

  const geo = useMemo(
    () => ({
      caseMiddle: caseMiddleGeometry(),
      flange: flangeGeometry(),
      lug: lugGeometry(),
      crown: crownGeometry(),
      crownTube: crownTubeGeometry(),
      bezel: bezelGeometry(),
      dial: dialGeometry(),
      print: new THREE.PlaneGeometry(DIAL_R * 2, DIAL_R * 2).translate(0, 0, DIAL_Z + 0.02),
      marker: markerGeometry(0.95, 2.8),
      caseBack: caseBackGeometry(),
      plate: plateGeometry(15.6, 2.2),
      bridge: plateGeometry(7.2, 0.8),
      balance: new THREE.TorusGeometry(3.1, 0.22, 12, 64),
      strap: strapGeometry(),
      stitch: stitchGeometry(),
    }),
    [],
  );

  const printTexture = useMemo(() => dialPrintTexture(DIAL_R), []);

  const lugs = useRef<THREE.InstancedMesh>(null);
  const markers = useRef<THREE.InstancedMesh>(null);
  const stitches = useRef<THREE.InstancedMesh>(null);
  const markerMats = useMemo(() => markerMatrices(), []);
  const stitchMats = useMemo(() => stitchMatrices(), []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const turn = new THREE.Matrix4().makeRotationZ(Math.PI);
    if (lugs.current) {
      [-LUG_X, LUG_X].forEach((x, i) => {
        lugs.current!.setMatrixAt(i, m.makeTranslation(x, 0, 0));
        lugs.current!.setMatrixAt(i + 2, m.makeTranslation(x, 0, 0).premultiply(turn));
      });
      lugs.current.instanceMatrix.needsUpdate = true;
      lugs.current.computeBoundingSphere();
    }
    if (markers.current) {
      markerMats.forEach((mat, i) => markers.current!.setMatrixAt(i, mat));
      markers.current.instanceMatrix.needsUpdate = true;
      markers.current.computeBoundingSphere();
    }
    if (stitches.current) {
      stitchMats.forEach((mat, i) => stitches.current!.setMatrixAt(i, mat));
      stitches.current.instanceMatrix.needsUpdate = true;
      stitches.current.computeBoundingSphere();
    }
  }, [markerMats, stitchMats]);

  return (
    <group {...props}>
      <group scale={WATCH_SCALE}>
        <group name="case">
          <mesh name="caseMiddle" geometry={geo.caseMiddle} material={materials.brushedSteel} />
          <mesh name="flange" geometry={geo.flange} material={materials.flange} />
          <instancedMesh
            name="lugs"
            ref={lugs}
            args={[geo.lug, materials.brushedSteel, 4]}
          />
          <group name="crown" position={[0, 0, CASE_MID_Z]}>
            <mesh geometry={geo.crownTube} material={materials.polishedSteel} position-x={20.4} />
            <mesh geometry={geo.crown} material={materials.polishedSteel} position-x={21.35} />
          </group>
        </group>

        <group name="bezel">
          <mesh geometry={geo.bezel} material={materials.polishedSteel} />
        </group>

        <Crystal mobile={mobile} />

        <group name="dial">
          <mesh name="dialPlate" geometry={geo.dial} material={materials.dial} />
          <mesh name="dialPrint" geometry={geo.print} renderOrder={1}>
            <meshStandardMaterial
              map={printTexture}
              color="#ebe5d8"
              roughness={0.7}
              metalness={0}
              transparent
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-2}
            />
          </mesh>
          <instancedMesh
            name="markers"
            ref={markers}
            args={[geo.marker, materials.handSteel, markerMats.length]}
          />
        </group>

        <Hands materials={materials} />

        <group name="movement">
          <mesh name="mainPlate" geometry={geo.plate} material={materials.movementPlate} position-z={-2.3} />
          <mesh name="bridge" geometry={geo.bridge} material={materials.movementPlate} position={[-5, -4, -0.9]} />
          <mesh name="balanceWheel" geometry={geo.balance} material={materials.goldAccent} position={[6, -5, -1.0]} />
        </group>

        <group name="caseBack">
          <mesh geometry={geo.caseBack} material={materials.brushedSteel} />
        </group>

        <group name="strap">
          <mesh name="leather" geometry={geo.strap} material={materials.leather} />
          <instancedMesh
            name="stitching"
            ref={stitches}
            args={[geo.stitch, materials.stitch, stitchMats.length]}
          />
        </group>
      </group>
    </group>
  );
}
