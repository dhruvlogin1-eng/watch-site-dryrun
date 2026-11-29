import { isMobile } from '../lib/media';

/*
 * The scroll story, in one place. Every position is in "scroll units":
 * 1 unit = 1vh of scroll. The scrubbed timeline runs from 0 to DURATION and
 * the 3D rig derives everything from that single value.
 */

/** Section heights in vh. The text in each sits in a sticky 100vh frame. */
export const SECTION_VH = [160, 260, 400, 340, 320, 260] as const;
export const DURATION = SECTION_VH.reduce((a, b) => a + b, 0) - 100;

/*
 * Phones get shorter sections: the held part of each section (everything but
 * the final 100vh where it scrolls away) is compressed by SECTION_K. Story
 * units stay the same everywhere; these two functions map between story units
 * and real scroll (in vh), section by section, so every move and text cue
 * still lands inside its section.
 */
export const SECTION_K = isMobile() ? 0.62 : 1;
const held = SECTION_VH.map((h) => h - 100);
const storyTops = SECTION_VH.map((_, i) => SECTION_VH.slice(0, i).reduce((a, b) => a + b, 0));
export const sectionHeightVh = (i: number) => 100 + SECTION_K * held[i];
const scrollTops = SECTION_VH.map((_, i) => Array.from({ length: i }, (_, j) => sectionHeightVh(j)).reduce((a, b) => a + b, 0));

export function toScroll(s: number) {
  let i = SECTION_VH.length - 1;
  while (i > 0 && s < storyTops[i]) i--;
  const local = s - storyTops[i];
  return local <= held[i]
    ? scrollTops[i] + SECTION_K * local
    : scrollTops[i] + SECTION_K * held[i] + (local - held[i]);
}

export function fromScroll(y: number) {
  let i = SECTION_VH.length - 1;
  while (i > 0 && y < scrollTops[i]) i--;
  const local = y - scrollTops[i];
  const heldScroll = SECTION_K * held[i];
  return local <= heldScroll
    ? storyTops[i] + local / SECTION_K
    : storyTops[i] + held[i] + (local - heldScroll);
}

/** Length of the scrubbed timeline, in vh of real scroll. */
export const SCROLL_DURATION = toScroll(DURATION);

/** Resolves once the 3D scene has rendered its first frame with all assets. */
let markReady: () => void = () => undefined;
export const sceneReady = new Promise<void>((resolve) => {
  markReady = resolve;
});
export const signalSceneReady = () => markReady();

/** Opens when the loading screen starts to fade: the intro plays then. */
let openGate: () => void = () => undefined;
export const introGate = new Promise<void>((resolve) => {
  openGate = resolve;
});
export const openIntroGate = () => openGate();

/** Mutable story state, written by GSAP, read in useFrame. */
export const story = {
  /** Intro (section 1) on load: 0 dark, 1 fully revealed. */
  intro: 0,
  /** Scroll story progress, 0..1 across sections 1-6. */
  p: 0,
};

export type Pose = {
  /** Camera orbit around the subject, degrees. */
  az: number;
  el: number;
  /** Distance as a multiple of the fitted hero distance. */
  dist: number;
  /** Where the subject sits on screen (0..1 from left / top). */
  sx: number;
  sy: number;
  /** Watch orientation, radians. */
  yaw: number;
  pitch: number;
  /** 0 = frame the whole watch, 1 = frame the movement. */
  focus: number;
};

export const POSES: Record<'hero' | 'profile' | 'exploded' | 'movement' | 'materials' | 'configure', Pose> = {
  hero: { az: 0, el: 4, dist: 1, sx: 0.5, sy: 0.5, yaw: -0.22, pitch: 0, focus: 0 },
  profile: { az: 18, el: 9, dist: 1.02, sx: 0.6, sy: 0.5, yaw: -1.32, pitch: 0.03, focus: 0 },
  exploded: { az: 12, el: 20, dist: 1.4, sx: 0.62, sy: 0.47, yaw: -0.85, pitch: -0.18, focus: 0 },
  movement: { az: -6, el: 30, dist: 0.36, sx: 0.63, sy: 0.5, yaw: -0.5, pitch: -0.55, focus: 1 },
  // Turned toward the text, but within the range where the dial stays black.
  materials: { az: 0, el: 6, dist: 0.94, sx: 0.38, sy: 0.5, yaw: -0.4, pitch: 0, focus: 0 },
  // Three-quarter, to the right of the options.
  configure: { az: 14, el: 12, dist: 0.95, sx: 0.66, sy: 0.5, yaw: -0.5, pitch: -0.05, focus: 0 },
};

/*
 * Each pose has a lighting mood, blended along the same camera moves, so each
 * chapter feels like its own room and nothing ever cuts.
 * kelvin: key light and beam colour temperature (warm 2700 to neutral 5600).
 */
export type Mood = { kelvin: number; key: number; beams: number; reflect: number; exposure: number; dust: number };

export const MOODS: Record<keyof typeof POSES, Mood> = {
  hero: { kelvin: 3900, key: 1.6, beams: 0.9, reflect: 1, exposure: 1, dust: 1 },
  profile: { kelvin: 4700, key: 1.35, beams: 0.65, reflect: 1.1, exposure: 0.95, dust: 0.8 },
  exploded: { kelvin: 5200, key: 1.5, beams: 1.0, reflect: 0.45, exposure: 1, dust: 1 },
  movement: { kelvin: 4100, key: 1.25, beams: 0.35, reflect: 0.6, exposure: 0.96, dust: 0.5 },
  materials: { kelvin: 4300, key: 1.6, beams: 0.75, reflect: 1.15, exposure: 1, dust: 0.8 },
  configure: { kelvin: 5000, key: 1.6, beams: 0.45, reflect: 0.9, exposure: 1.04, dust: 0.5 },
};

/** Hero: a slow light sweep across the dial as you scroll (story units). */
export const DIAL_SWEEP = { start: 2, end: 68 };

/** Camera moves: [from, to, start, end] in scroll units. */
export const MOVES: [keyof typeof POSES, keyof typeof POSES, number, number][] = [
  ['hero', 'profile', 72, 215],
  ['profile', 'exploded', 320, 470],
  ['exploded', 'movement', 720, 880],
  ['movement', 'materials', 985, 1150],
  ['materials', 'configure', 1380, 1530],
];

/** From here on the case follows the configurator rather than the story. */
export const CONFIGURE = { start: 1380, length: 150 };

/** Part order for the exploded view, and how far each lifts (mm, along the axis). */
export const EXPLODE_PARTS = ['crystal', 'bezel', 'hands', 'dial', 'movement', 'caseBack'] as const;
export const EXPLODE_MM = [58, 46, 36, 27, 15, -16];
/** In the movement close-up the upper parts lift further, out of the camera's way. */
export const CLOSEUP_EXTRA_MM = [80, 80, 80, 80, 0, 0];

export const EXPLODE = { start: 450, stagger: 18, length: 70 };
export const CLOSEUP_LIFT = { start: 720, length: 150 };
export const REASSEMBLE = { start: 985, stagger: 14, length: 80 };
export const METAL = { start: 1235, length: 55 };

/** Text cues: [selector, inStart, outStart] in scroll units. Each fade is 20 units. */
export const TEXT_CUES: [string, number, number | null][] = [
  ['[data-cue="s2"]', 218, 295],
  ['[data-cue="s3"]', 612, 692],
  ['[data-cue="s4"]', 885, 958],
  ['[data-cue="s5a"]', 1155, 1212],
  ['[data-cue="s5b"]', 1295, 1360],
  ['[data-cue="s6"]', 1490, null],
];
/** Hero wordmark scrolls away first. */
export const HERO_OUT = { start: 20, length: 45 };
