import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { useEnvironment } from '@react-three/drei';
import * as THREE from 'three';

import { Crystal } from './Crystal';
import { Hands } from './Hands';
import {
  CASE_MID_Z,
  DIAL_R,
  DIAL_Z,
  bezelGeometry,
  buckleGeometries,
  caseBackGeometry,
  caseMiddleGeometry,
  crownGeometry,
  crownTubeGeometry,
  dialGeometry,
  flangeGeometry,
  keeperGeometryAndMatrix,
  lugsGeometry,
  markerGeometry,
  markerMatrices,
  plateGeometry,
  stitchGeometry,
  stitchMatrices,
  strapGeometry,
} from './geometry';
import { HDRI_STUDIO } from '../../lib/assets';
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

  // Reflector card: hands and markers see the studio turned so a softbox sits
  // behind the camera, so their facets always catch light.
  const env = useEnvironment({ files: HDRI_STUDIO });
  useLayoutEffect(() => {
    for (const m of [materials.handSteel, materials.handShade, materials.goldAccent]) {
      m.envMap = env;
      m.envMapRotation.set(0, Math.PI * 0.75, 0);
      m.needsUpdate = true;
    }
    // The dial sees the studio turned so the sunburst fan sweeps across it as
    // the watch turns, while the direct softbox reflection (which would turn
    // the black dial silver) stays just outside the hero's turning range.
    // The polished bezel sees the studio turned so a strip light runs across
    // its curved top: it reads as bright polished steel, not a dark ring.
    materials.bezelSteel.envMap = env;
    materials.bezelSteel.envMapRotation.set(0, Math.PI * 0.75, 0);
    materials.bezelSteel.envMapIntensity = 0.9;
    materials.bezelSteel.needsUpdate = true;
    materials.dial.envMap = env;
    materials.dial.envMapRotation.set(0, Math.PI * 2.05, 0);
    materials.dial.envMapIntensity = 0.7;
    materials.dial.needsUpdate = true;
  }, [env, materials]);

  const geo = useMemo(
    () => ({
      caseMiddle: caseMiddleGeometry(),
      flange: flangeGeometry(),
      lugs: lugsGeometry(),
      crown: crownGeometry(),
      crownTube: crownTubeGeometry(),
      bezel: bezelGeometry(),
      dial: dialGeometry(),
      print: new THREE.PlaneGeometry(DIAL_R * 2, DIAL_R * 2).translate(0, 0, DIAL_Z + 0.02),
      marker: markerGeometry(1.0, 2.9),
      caseBack: caseBackGeometry(),
      plate: plateGeometry(15.6, 2.2),
      bridge: plateGeometry(7.2, 0.8),
      balance: new THREE.TorusGeometry(3.1, 0.22, 12, 64),
      strap: strapGeometry(),
      stitch: stitchGeometry(),
      keeper: keeperGeometryAndMatrix(),
      buckle: buckleGeometries(),
    }),
    [],
  );

  const printTexture = useMemo(() => dialPrintTexture(DIAL_R), []);

  const markers = useRef<THREE.InstancedMesh>(null);
  const stitches = useRef<THREE.InstancedMesh>(null);
  const markerMats = useMemo(() => markerMatrices(), []);
  const stitchMats = useMemo(() => stitchMatrices(), []);

  useLayoutEffect(() => {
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
          <mesh
            name="lugs"
            geometry={geo.lugs}
            material={[materials.polishedSteel, materials.brushedSteel]}
          />
          <group name="crown" position={[0, 0, CASE_MID_Z]}>
            <mesh geometry={geo.crownTube} material={materials.polishedSteel} position-x={20.4} />
            <mesh geometry={geo.crown} material={materials.polishedSteel} position-x={21.35} />
          </group>
        </group>

        <group name="bezel">
          <mesh geometry={geo.bezel} material={materials.bezelSteel} />
        </group>

        <Crystal mobile={mobile} />

        <group name="dial">
          <mesh name="dialPlate" geometry={geo.dial} material={materials.dial} />
          <mesh name="dialPrint" geometry={geo.print} renderOrder={1}>
            {/* Opaque cut-out (alpha to coverage) rather than transparent, so
                it is included in the crystal's refraction buffer. */}
            <meshStandardMaterial
              map={printTexture}
              color="#ebe5d8"
              roughness={0.7}
              metalness={0}
              alphaTest={0.02}
              alphaToCoverage
              polygonOffset
              polygonOffsetFactor={-2}
            />
          </mesh>
          <instancedMesh
            name="markers"
            ref={markers}
            args={[geo.marker, [materials.handSteel, materials.handShade], markerMats.length]}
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
          <mesh
            name="leather"
            geometry={geo.strap}
            material={[materials.leather, materials.edgePaint]}
          />
          <mesh
            name="keeper"
            geometry={geo.keeper.geometry}
            material={materials.leather}
            matrix={geo.keeper.matrix}
            matrixAutoUpdate={false}
          />
          <group name="buckle">
            <mesh
              geometry={geo.buckle.frame}
              material={materials.polishedSteel}
              matrix={geo.buckle.frameMatrix}
              matrixAutoUpdate={false}
            />
            <mesh
              geometry={geo.buckle.tongue}
              material={materials.polishedSteel}
              matrix={geo.buckle.tongueMatrix}
              matrixAutoUpdate={false}
            />
          </group>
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
