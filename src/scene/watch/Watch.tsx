import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { useEnvironment } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { Crystal } from './Crystal';
import { Hands } from './Hands';
import {
  CASE_MID_Z,
  DIAL_R,
  DIAL_Z,
  bezelGeometry,
  braceletGeometries,
  braceletMatrices,
  buckleGeometries,
  caseBackDiscGeometry,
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
  stitchGeometry,
  stitchMatrices,
  strapGeometry,
} from './geometry';
import { HDRI_STUDIO } from '../../lib/assets';
import { Movement } from './movement/Movement';
import { registerEnv } from '../envRegistry';
import { LAYER_FLOOR_CONTACT, LAYER_NO_REFLECT } from '../look';
import { parts } from '../parts';
import { createWatchMaterials } from './materials';
import { dialPrintTexture } from './textures';

/** World units per millimetre: the 40 mm case is 1.6 units across. */
export const WATCH_SCALE = 0.04;

/** lite: phones or a struggling device. Cheap crystal, reduced movement. */
type WatchProps = ThreeElements['group'] & { lite: boolean };

/**
 * The ORVANE Meridian, built entirely from code.
 * Named groups (crystal, bezel, hands, dial, movement, caseBack, case, strap)
 * can be animated apart for the exploded view.
 */
export function Watch({ lite, ...props }: WatchProps) {
  const materials = useMemo(() => createWatchMaterials(), []);

  // Reflector card: hands and markers see the studio turned so a softbox sits
  // behind the camera, so their facets always catch light.
  const env = useEnvironment({ files: HDRI_STUDIO });
  useLayoutEffect(() => {
    for (const m of [materials.handSteel, materials.handShade, materials.goldAccent]) {
      m.envMap = env;
      registerEnv(m, 0, Math.PI * 0.75);
      m.needsUpdate = true;
    }
    // The dial sees the studio turned so the sunburst fan sweeps across it as
    // the watch turns, while the direct softbox reflection (which would turn
    // the black dial silver) stays just outside the hero's turning range.
    // The bracelet reads as polished and brushed steel the same way.
    // Flat link faces mirror the light far more than the curved bezel, so
    // they see it at reduced strength: grey brushed steel, never white.
    for (const m of [materials.braceletBrushed, materials.braceletPolished]) {
      m.envMap = env;
      registerEnv(m, 0, Math.PI * 0.75);
      // Phones show the bracelet small: lighter steel so it reads as steel.
      m.envMapIntensity = m === materials.braceletBrushed ? (lite ? 0.85 : 0.55) : lite ? 1.0 : 0.75;
      m.needsUpdate = true;
    }
    // The polished bezel sees the studio turned so a strip light runs across
    // its curved top: it reads as bright polished steel, not a dark ring.
    materials.bezelSteel.envMap = env;
    registerEnv(materials.bezelSteel, 0, Math.PI * 0.75);
    materials.bezelSteel.envMapIntensity = 0.9;
    materials.bezelSteel.needsUpdate = true;
    materials.dial.envMap = env;
    // Not part of the intro sweep: a moving softbox would flash it silver.
    materials.dial.envMapRotation.set(0, Math.PI * 2.05, 0);
    materials.dial.envMapIntensity = 0.7;
    materials.dial.needsUpdate = true;
  }, [env, materials, lite]);

  const geo = useMemo(
    () => ({
      caseMiddle: caseMiddleGeometry(),
      flange: flangeGeometry(),
      lugs: lugsGeometry(),
      // Crown and its tube: one draw call.
      crown: mergeGeometries([
        crownTubeGeometry().translate(20.4, 0, 0).toNonIndexed(),
        crownGeometry().translate(21.35, 0, 0).toNonIndexed(),
      ].map((g) => {
        g.clearGroups();
        return g;
      }))!,
      bezel: bezelGeometry(),
      dial: dialGeometry(),
      print: new THREE.PlaneGeometry(DIAL_R * 2, DIAL_R * 2).translate(0, 0, DIAL_Z + 0.02),
      marker: markerGeometry(1.0, 2.9),
      caseBack: caseBackGeometry(),
      caseBackCover: caseBackDiscGeometry(-5.7),
      caseBackGlass: caseBackDiscGeometry(-5.58),
      strap: strapGeometry(keeperGeometryAndMatrix()),
      stitch: stitchGeometry(),
      buckle: (() => {
        const b = buckleGeometries();
        const frame = b.frame.applyMatrix4(b.frameMatrix).toNonIndexed();
        const tongue = b.tongue.applyMatrix4(b.tongueMatrix).toNonIndexed();
        frame.clearGroups();
        return mergeGeometries([frame, tongue])!;
      })(),
    }),
    [],
  );

  const printTexture = useMemo(() => dialPrintTexture(DIAL_R), []);
  // Opaque cut-out (alpha to coverage) rather than transparent, so it is
  // included in the crystal's refraction buffer.
  const printMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        name: 'dialPrint',
        map: printTexture,
        color: '#ebe5d8',
        roughness: 0.7,
        metalness: 0,
        alphaTest: 0.02,
        alphaToCoverage: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [printTexture],
  );
  const bracelet = useMemo(() => ({ geo: braceletGeometries(), mats: braceletMatrices() }), []);
  const outerLinks = useRef<THREE.InstancedMesh>(null);
  const centreLinks = useRef<THREE.InstancedMesh>(null);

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
    for (const [mesh, list] of [
      [outerLinks.current, bracelet.mats.outer],
      [centreLinks.current, bracelet.mats.centre],
    ] as const) {
      if (!mesh) continue;
      list.forEach((mat, i) => mesh.setMatrixAt(i, mat));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    if (stitches.current) {
      stitchMats.forEach((mat, i) => stitches.current!.setMatrixAt(i, mat));
      stitches.current.instanceMatrix.needsUpdate = true;
      stitches.current.computeBoundingSphere();
    }
  }, [markerMats, stitchMats, bracelet]);

  const rootRef = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    // Only the strap and bracelet reach the floor: they alone cast the
    // contact shadow.
    for (const name of ['leather', 'buckle', 'outerLinks', 'centreLinks']) {
      rootRef.current?.getObjectByName(name)?.layers.enable(LAYER_FLOOR_CONTACT);
    }
    // The soft floor reflection only shows the large forms; everything else
    // is left out of it (it would be invisible there, and costs draw calls).
    const REFLECTED = new Set(['caseMiddle', 'lugs', 'crown', 'bezel', 'caseBackShell', 'leather', 'buckle', 'outerLinks', 'centreLinks']);
    rootRef.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !REFLECTED.has(o.name)) o.layers.set(LAYER_NO_REFLECT);
    });
    parts.watch = rootRef.current ?? undefined;
    parts.materials = materials;
    parts.print = printMaterial;
    return () => {
      parts.watch = undefined;
      parts.materials = undefined;
    };
  }, [materials, printMaterial]);

  return (
    <group ref={rootRef} {...props}>
      <group scale={WATCH_SCALE}>
        <group name="case">
          <mesh name="caseMiddle" geometry={geo.caseMiddle} material={materials.brushedSteel} />
          <mesh name="flange" geometry={geo.flange} material={materials.flange} />
          <mesh
            name="lugs"
            geometry={geo.lugs}
            material={[materials.polishedSteel, materials.brushedSteel]}
          />
          <mesh name="crown" geometry={geo.crown} material={materials.polishedSteel} position-z={CASE_MID_Z} />
        </group>

        <group name="bezel">
          <mesh geometry={geo.bezel} material={materials.bezelSteel} />
        </group>

        <Crystal mobile={lite} />

        <group name="dial">
          <mesh name="dialPlate" geometry={geo.dial} material={materials.dial} />
          <mesh name="dialPrint" geometry={geo.print} material={printMaterial} renderOrder={1} />
          <instancedMesh
            name="markers"
            ref={markers}
            args={[geo.marker, [materials.handSteel, materials.handShade], markerMats.length]}
          />
        </group>

        <Hands materials={materials} />

        {/* Hidden behind the dial until the exploded view and close-up. */}
        <Movement lite={lite} />

        <group name="caseBack">
          <mesh name="caseBackShell" geometry={geo.caseBack} material={materials.polishedSteel} />
          <mesh name="caseBackCover" geometry={geo.caseBackCover} material={materials.coverSteel} />
          <mesh name="caseBackGlass" geometry={geo.caseBackGlass} visible={false} renderOrder={2}>
            {/* Sapphire window: reflections only, added over the movement. */}
            <meshPhysicalMaterial
              color="#000000"
              metalness={0}
              roughness={0.04}
              ior={1.77}
              envMapIntensity={0.9}
              transparent
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>

        <group name="strap">
          {/* Leather strap and bracelet crossfade when the strap option changes. */}
          <group name="leatherStrap">
            <mesh
              name="leather"
              geometry={geo.strap}
              material={[materials.leather, materials.edgePaint]}
            />
            <mesh name="buckle" geometry={geo.buckle} material={materials.buckleSteel} />
            <instancedMesh
              name="stitching"
              ref={stitches}
              args={[geo.stitch, materials.stitch, stitchMats.length]}
            />
          </group>
          <group name="bracelet" visible={false}>
            <instancedMesh
              name="outerLinks"
              ref={outerLinks}
              args={[bracelet.geo.outer, materials.braceletBrushed, bracelet.mats.outer.length]}
            />
            <instancedMesh
              name="centreLinks"
              ref={centreLinks}
              args={[bracelet.geo.centre, materials.braceletPolished, bracelet.mats.centre.length]}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
