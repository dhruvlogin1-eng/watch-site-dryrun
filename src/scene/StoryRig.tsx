import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { blend } from '../config/configurator';
import { STILL } from '../lib/debug';
import { prefersReducedMotion } from '../lib/media';
import {
  CLOSEUP_EXTRA_MM,
  CLOSEUP_LIFT,
  CONFIGURE,
  CROWN,
  DIAL_SWEEP,
  EXPLODE,
  EXPLODE_MM,
  EXPLODE_PARTS,
  FLIP,
  fromScroll,
  METAL,
  MOODS,
  MOVES,
  POSES,
  REASSEMBLE,
  SAPPHIRE,
  SCROLL_DURATION,
  signalSceneReady,
  story,
  type Mood,
  type Pose,
} from '../story/config';
import { kelvin } from './atmosphere/kelvin';
import { applyEnvSweep } from './envRegistry';
import { look } from './look';
import { parts } from './parts';
import { WATCH_SCALE } from './watch/Watch';

/** Size of the whole watch (with strap) in world units, for framing. */
export const WATCH_FRAME = { width: 2.0, height: 3.42 };

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const power3Out = (x: number) => 1 - (1 - x) ** 3;

const POSE_KEYS = Object.keys(POSES.hero) as (keyof Pose)[];
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const MOOD_KEYS = Object.keys(MOODS.hero) as (keyof Mood)[];
const DIAL_REST_Y = Math.PI * 2.05;

/** Steel and yellow gold, as metal reflectance colours. */
const METALS = {
  brushedSteel: ['#c3c4c8', '#e2c58c'],
  polishedSteel: ['#cfd0d4', '#efd39b'],
  coverSteel: ['#cfd0d4', '#efd39b'],
  buckleSteel: ['#cfd0d4', '#efd39b'],
  bezelSteel: ['#cfd0d4', '#efd39b'],
  handSteel: ['#eceef1', '#f6e2b4'],
  handShade: ['#55575c', '#86704a'],
} as const;

const SCENE_ENV_Y = Math.PI * 0.15;

/**
 * Drives the camera, the watch and its parts from the story's progress
 * value. Nothing here creates tweens: it only reads numbers.
 */
export function StoryRig({ mobile, children }: { mobile: boolean; children: React.ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  const tmp = useMemo(
    () => ({
      pose: { ...POSES.hero } as Pose,
      mood: { ...MOODS.hero } as Mood,
      subject: new THREE.Vector3(),
      white: new THREE.Color(1, 1, 1),
      pivot: new THREE.Vector3(),
      mv: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      worldUp: new THREE.Vector3(0, 1, 0),
      colA: new THREE.Color(),
      colB: new THREE.Color(),
      leatherBrown: new THREE.Color('#3f2617'),
      leatherBlack: new THREE.Color('#151313'),
      edgeBrown: new THREE.Color('#1d110a'),
      edgeBlack: new THREE.Color('#0a0909'),
      stitchBrown: new THREE.Color('#8f7759'),
      stitchBlack: new THREE.Color('#6b6661'),
      groups: null as Record<string, THREE.Object3D | undefined> | null,
      straps: null as { leather?: THREE.Object3D; bracelet?: THREE.Object3D } | null,
      crown: null as THREE.Object3D | null,
      back: null as { cover?: THREE.Object3D; glass?: THREE.Object3D; rotor?: THREE.Object3D } | null,
    }),
    [],
  );

  /** Transition progress with the house ease; a hard cut with reduced motion. */
  const ease = (x: number) => (reduced ? (x >= 0.5 ? 1 : 0) : power3Out(clamp01(x)));

  const frames = useRef(0);

  useFrame(({ clock }) => {
    const watch = root.current;
    if (!watch) return;
    // A couple of frames after mount everything has compiled and drawn once.
    if (++frames.current === 3) signalSceneReady();
    const s = fromScroll(story.p * SCROLL_DURATION);

    // --- Pose: the last camera move that has started, eased.
    const pose = tmp.pose;
    const mood = tmp.mood;
    Object.assign(pose, POSES.hero);
    Object.assign(mood, MOODS.hero);
    for (const [from, to, start, end] of MOVES) {
      if (s < start) break;
      const k = ease((s - start) / (end - start));
      for (const key of POSE_KEYS) pose[key] = POSES[from][key] + (POSES[to][key] - POSES[from][key]) * k;
      // The light changes with a slower ease than the camera: a room change.
      const km = THREE.MathUtils.smootherstep(clamp01((s - start) / (end - start)), 0, 1);
      for (const key of MOOD_KEYS) mood[key] = MOODS[from][key] + (MOODS[to][key] - MOODS[from][key]) * (reduced ? k : km);
    }

    // --- Watch orientation, with a slow idle sway when allowed.
    const sway = STILL || reduced ? 0 : Math.sin((clock.getElapsedTime() / 28) * Math.PI * 2) * 0.06;
    watch.rotation.set(pose.pitch, pose.yaw + sway, 0, 'YXZ');

    // --- Exploded view and close-up lift.
    if (!tmp.groups && parts.watch) {
      tmp.groups = Object.fromEntries(EXPLODE_PARTS.map((n) => [n, parts.watch!.getObjectByName(n)]));
    }
    let anyExplode = 0;
    const lift = ease((s - CLOSEUP_LIFT.start) / CLOSEUP_LIFT.length) * (1 - ease((s - REASSEMBLE.start) / 70));
    EXPLODE_PARTS.forEach((name, i) => {
      const out = ease((s - (EXPLODE.start + i * EXPLODE.stagger)) / EXPLODE.length);
      const back = ease((s - (REASSEMBLE.start + (EXPLODE_PARTS.length - 1 - i) * REASSEMBLE.stagger)) / REASSEMBLE.length);
      const k = out * (1 - back);
      anyExplode = Math.max(anyExplode, k);
      const g = tmp.groups?.[name];
      // Phones frame the close-up from further back, so the parts lifted out
      // of the way must travel further to clear the frame.
      if (g) g.position.z = k * EXPLODE_MM[i] + lift * CLOSEUP_EXTRA_MM[i] * (mobile ? 2.4 : 1);
    });
    if (mobile) {
      // Narrow screens: centred subject above a text band at the bottom. The
      // exploded stack needs more room, and the close-up stays above the text.
      // A pose that sends the watch off screen (the drawing room) still does.
      const conf = ease((s - CONFIGURE.start) / CONFIGURE.length);
      pose.sx = 0.5 + 1.0 * clamp01((pose.sx - 1) / 0.45);
      // The options need a taller band at the bottom; the configured watch
      // is framed tighter above it (the strap may run off the top edge).
      pose.sy = 0.36 - 0.07 * conf;
      // Near profile the strap loop is far wider than the watch's face.
      const profile = THREE.MathUtils.smoothstep(Math.abs(pose.yaw), 1.0, 1.3);
      pose.dist *= (1.08 + 0.58 * anyExplode * (1 - pose.focus)) * (1 + 0.38 * profile);
      pose.dist = THREE.MathUtils.lerp(pose.dist, Math.max(pose.dist, 0.82), pose.focus);
      pose.dist *= 1 - 0.2 * conf;
      // Close (not macro) shots, like the crown, pull back so the watch
      // stays above the text band; true macros (dist < 0.25) stay close.
      pose.dist = Math.max(pose.dist, 0.78 * THREE.MathUtils.smoothstep(pose.dist, 0.25, 0.45));
    }
    const movement = tmp.groups?.movement;
    // Turned over, the movement is mounted the other way up, so its finished
    // side and the rotor face the sapphire case back (switched while hidden).
    const flipped = s >= FLIP.start && s < FLIP.end;
    const backFacing = Math.cos(pose.yaw) < 0.45;
    if (movement) {
      movement.visible = anyExplode > 0.001 || pose.focus > 0.001 || (flipped && backFacing);
      movement.rotation.y = flipped ? Math.PI : 0;
      // Mirrored about z = -1.9 mm: plate under the dial, rotor at the back.
      if (flipped) movement.position.z -= 3.8;
    }
    if (!tmp.back && parts.watch) {
      tmp.back = {
        cover: parts.watch.getObjectByName('caseBackCover'),
        glass: parts.watch.getObjectByName('caseBackGlass'),
        rotor: parts.watch.getObjectByName('rotor'),
      };
    }
    if (tmp.back?.rotor) tmp.back.rotor.visible = flipped;
    // The steel cover dissolves into sapphire.
    const sapphire = ease((s - SAPPHIRE.start) / SAPPHIRE.length);
    if (parts.materials && tmp.back?.cover) {
      const cover = parts.materials.coverSteel;
      const fading = sapphire > 0.001;
      if (cover.transparent !== fading) {
        cover.transparent = fading;
        cover.needsUpdate = true;
      }
      cover.opacity = 1 - sapphire;
      tmp.back.cover.visible = sapphire < 0.999;
      if (tmp.back.glass) tmp.back.glass.visible = sapphire > 0.001;
    }

    // Setting the time: the crown pulls out, the hands spin through twelve
    // hours and land back on the time, then the crown clicks home.
    if (!tmp.crown && parts.watch) tmp.crown = parts.watch.getObjectByName('crown') ?? null;
    const pull = ease((s - CROWN.out) / CROWN.outLength) * (1 - power3Out(clamp01((s - CROWN.in) / CROWN.inLength)));
    const spin = reduced ? 0 : easeInOut(clamp01((s - CROWN.spin) / CROWN.spinLength));
    parts.handOffsetMinutes = spin * 720;
    if (tmp.crown) {
      tmp.crown.position.x = CROWN.travel * pull;
      tmp.crown.rotation.x = -spin * Math.PI * 2 * 6;
    }
    // Desktop: refraction only while the crystal sits on the watch.
    if (parts.crystalFull && parts.crystalCheap) {
      const apart = anyExplode > 0.001 || pose.focus > 0.001;
      parts.crystalFull.visible = !apart;
      parts.crystalCheap.visible = apart;
    }

    // --- Case metal: the story's steel-to-gold in section 5, then the
    // configurator's choice from section 6 on.
    const configured = ease((s - CONFIGURE.start) / CONFIGURE.length);
    const metal = THREE.MathUtils.lerp(ease((s - METAL.start) / METAL.length), blend.gold, configured);
    if (parts.materials) {
      for (const [name, [steel, gold]] of Object.entries(METALS)) {
        const m = parts.materials[name as keyof typeof METALS];
        m.color.copy(tmp.colA.set(steel)).lerp(tmp.colB.set(gold), metal);
      }
    }

    // --- Configuration: dial, strap, bracelet (blended by 0.6 s tweens).
    if (parts.materials) {
      const m = parts.materials;
      m.dial.color.setRGB(blend.dial[0], blend.dial[1], blend.dial[2], THREE.SRGBColorSpace);
      m.dial.metalness = blend.dialMetal;
      m.dial.roughness = blend.dialRough;
      m.dial.envMapRotation.set(0, DIAL_REST_Y, 0);
      m.dial.envMapIntensity = blend.dialEnv;
      parts.print?.color.setRGB(blend.print[0], blend.print[1], blend.print[2], THREE.SRGBColorSpace);
      m.leather.color.copy(tmp.leatherBrown).lerp(tmp.leatherBlack, blend.blackLeather);
      m.edgePaint.color.copy(tmp.edgeBrown).lerp(tmp.edgeBlack, blend.blackLeather);
      m.stitch.color.copy(tmp.stitchBrown).lerp(tmp.stitchBlack, blend.blackLeather);
      const leatherK = 1 - blend.bracelet;
      for (const [mat, k] of [
        [m.leather, leatherK],
        [m.edgePaint, leatherK],
        [m.stitch, leatherK],
        [m.buckleSteel, leatherK],
        [m.braceletBrushed, blend.bracelet],
        [m.braceletPolished, blend.bracelet],
      ] as const) {
        const fading = k < 0.999;
        if (mat.transparent !== fading) {
          mat.transparent = fading;
          mat.needsUpdate = true;
        }
        mat.opacity = k;
      }
      if (!tmp.straps && parts.watch) {
        tmp.straps = {
          leather: parts.watch.getObjectByName('leatherStrap'),
          bracelet: parts.watch.getObjectByName('bracelet'),
        };
      }
      if (tmp.straps?.leather) tmp.straps.leather.visible = leatherK > 0.001;
      if (tmp.straps?.bracelet) tmp.straps.bracelet.visible = blend.bracelet > 0.001;
    }

    // --- Intro: darkness, then a soft light sweeps across.
    const intro = story.intro;
    // Hold the dark a beat, then light rises while it travels across.
    const exposure = reduced ? 1 : THREE.MathUtils.smootherstep(intro, 0.12, 0.7);
    const sweep = reduced ? 1 : power3Out(clamp01((intro - 0.12) / 0.85));
    // Phones: a touch more light while configuring, so the watch reads
    // bright above the options.
    const configExposure = mobile ? 1 + 0.22 * ease((s - CONFIGURE.start) / CONFIGURE.length) : 1;
    const finalExposure = exposure * configExposure * mood.exposure;
    gl.toneMappingExposure = finalExposure;
    look.exposure = finalExposure;
    kelvin(mood.kelvin, look.beamColor);
    look.beams = mood.beams * exposure;
    look.dust = mood.dust * exposure;
    look.reflect = mood.reflect;
    const sweepOffset = (1 - sweep) * -Math.PI * 0.7;
    applyEnvSweep(sweepOffset);
    // Entering the configurator the studio turns with the camera, early in
    // the move, so the case flank stays lit instead of falling into shadow.
    const configLight = 0.2 * Math.PI * ease((s - CONFIGURE.start) / 60);
    scene.environmentRotation.set(0, SCENE_ENV_Y + sweepOffset + configLight, 0);
    // Hero: as you scroll, a small light travels across the front of the
    // dial; on the sunburst it draws a radial streak that moves with it.
    if (parts.sweepLight) {
      const k = clamp01((s - DIAL_SWEEP.start) / (DIAL_SWEEP.end - DIAL_SWEEP.start));
      const e = THREE.MathUtils.smootherstep(k, 0, 1);
      parts.sweepLight.position.set(-1.6 + 3.2 * e, 0.7 - 0.45 * e, 0.9);
      parts.sweepLight.intensity = 20 * Math.sin(Math.PI * k) * exposure;
      kelvin(4200, parts.sweepLight.color);
    }
    if (parts.keyLight) {
      parts.keyLight.position.set(-3.5 - (1 - sweep) * 9, 4, 5);
      parts.keyLight.intensity = mood.key * exposure;
      // Half way to white: the mood shifts warm or cool without tinting metal.
      kelvin(mood.kelvin + 900, parts.keyLight.color).lerp(tmp.white, 0.5);
    }
    parts.floor?.setOpacity(exposure * (1 - Math.max(anyExplode, pose.focus)));

    // --- Camera.
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / size.height;
    // Phones: pulled back so the whole watch fits in portrait, with room for
    // the browser's toolbars.
    const fitH = WATCH_FRAME.height / (2 * t * (mobile ? 0.58 : 0.78));
    const fitW = WATCH_FRAME.width / (2 * t * aspect * (mobile ? 0.72 : 0.5));
    const dist = Math.max(fitH, fitW) * pose.dist;

    watch.updateMatrixWorld(true);
    // The subject: a point on the watch (macro shots), or the movement.
    watch.localToWorld(tmp.pivot.set(pose.px, pose.py, pose.pz).multiplyScalar(WATCH_SCALE));
    if (movement && pose.focus > 0) {
      movement.localToWorld(tmp.mv.set(0, 0, -1.8));
      tmp.pivot.lerp(tmp.mv, pose.focus);
    }
    // Depth of field: the subject stays sharp; the further the camera, the
    // deeper the sharp zone, so wide shots stay crisp and macros fall off.
    tmp.subject.copy(tmp.pivot);
    look.dofTarget.copy(tmp.subject);
    // Macros (close camera) get a shallow focus that falls off quickly.
    look.focusRange = Math.max(dist * 0.5, 0.18);

    const az = THREE.MathUtils.degToRad(pose.az);
    const el = THREE.MathUtils.degToRad(pose.el);
    tmp.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    tmp.fwd.copy(tmp.dir).negate();
    tmp.right.crossVectors(tmp.fwd, tmp.worldUp).normalize();
    tmp.up.crossVectors(tmp.right, tmp.fwd).normalize();
    const visH = 2 * dist * t;
    const visW = visH * aspect;
    // Pan so the subject sits at (sx, sy) on screen.
    tmp.pivot
      .addScaledVector(tmp.right, -(pose.sx - 0.5) * visW)
      .addScaledVector(tmp.up, (pose.sy - 0.5) * visH);
    camera.position.copy(tmp.pivot).addScaledVector(tmp.dir, dist);
    camera.near = Math.max(dist * 0.02, 0.02);
    camera.far = dist + 30;
    // The floor fades into the dark beyond the watch.
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = dist + 1.2;
      scene.fog.far = dist + 9;
    }
    camera.lookAt(tmp.pivot);
    camera.updateProjectionMatrix();
  });

  return <group ref={root}>{children}</group>;
}
