import { isMobile } from '../lib/media';

/*
 * The scroll story, in one place. Every position is in "scroll units":
 * 1 unit = 1vh of scroll. The scrubbed timeline runs from 0 to DURATION and
 * the 3D rig derives everything from that single value.
 */

/** The story's chapters, in order, with their heights in vh. Each chapter's
 * text sits in a sticky 100vh frame. */
export const CHAPTERS = [
  { id: 's1-darkness', vh: 240 },
  { id: 's2-case', vh: 260 },
  { id: 'ch-time', vh: 360 },
  { id: 'ch-blueprint', vh: 340 },
  { id: 's3-construction', vh: 380 },
  { id: 's4-movement', vh: 340 },
  { id: 'ch-caseback', vh: 380 },
  { id: 'ch-craft', vh: 640 },
  { id: 's5-materials', vh: 320 },
  { id: 's6-configurator', vh: 330 },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]['id'];

export const SECTION_VH = CHAPTERS.map((c) => c.vh);
export const DURATION = SECTION_VH.reduce((a, b) => a + b, 0) - 100;
const chapterIndex = (id: ChapterId) => CHAPTERS.findIndex((c) => c.id === id);
/** Story units at the top of a chapter, plus a local offset. */
export const at = (id: ChapterId, local = 0) =>
  SECTION_VH.slice(0, chapterIndex(id)).reduce((a, b) => a + b, 0) + local;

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
export const chapterHeightVh = (id: ChapterId) => sectionHeightVh(chapterIndex(id));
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
  /** Scroll story progress, 0..1 across all story chapters. */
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
  /** Subject point on the watch, in watch millimetres (macro shots). */
  px: number;
  py: number;
  pz: number;
};

const P = (p: Partial<Pose> & Pick<Pose, 'az' | 'el' | 'dist' | 'sx' | 'sy' | 'yaw' | 'pitch'>): Pose => ({
  focus: 0,
  px: 0,
  py: 0,
  pz: 0,
  ...p,
});

export const POSES = {
  hero: P({ az: 0, el: 4, dist: 1, sx: 0.5, sy: 0.5, yaw: -0.22, pitch: 0 }),
  profile: P({ az: 18, el: 9, dist: 1.02, sx: 0.6, sy: 0.5, yaw: -1.32, pitch: 0.03 }),
  // Close on the crown and the dial, three-quarter.
  time: P({ az: 12, el: 14, dist: 0.5, sx: 0.64, sy: 0.5, yaw: -0.62, pitch: -0.06, px: 7, py: 0, pz: 0 }),
  // The drafting room: the watch slides out to the right as the lights go down.
  drawing: P({ az: 0, el: 6, dist: 1.1, sx: 1.45, sy: 0.5, yaw: -1.1, pitch: 0 }),
  exploded: P({ az: 12, el: 20, dist: 1.4, sx: 0.62, sy: 0.47, yaw: -0.85, pitch: -0.18 }),
  movement: P({ az: -6, el: 30, dist: 0.36, sx: 0.63, sy: 0.5, yaw: -0.5, pitch: -0.55, focus: 1 }),
  // Turned over: the case back towards the camera.
  back: P({ az: -10, el: 14, dist: 0.62, sx: 0.62, sy: 0.5, yaw: Math.PI - 0.3, pitch: 0.08, pz: -4 }),
  // Craft macros (the strip of details runs along the bottom of the screen).
  macroCase: P({ az: 22, el: 26, dist: 0.2, sx: 0.5, sy: 0.36, yaw: -0.55, pitch: -0.2, px: 11.5, py: 19, pz: 0.5 }),
  macroDial: P({ az: 8, el: 34, dist: 0.17, sx: 0.5, sy: 0.36, yaw: -0.3, pitch: -0.12, px: 11, py: -8.5, pz: 1.5 }),
  macroMovement: P({ az: -12, el: 22, dist: 0.2, sx: 0.5, sy: 0.36, yaw: Math.PI - 0.2, pitch: 0.12, px: 8, py: -5, pz: -4.2 }),
  macroStrap: P({ az: -18, el: 24, dist: 0.18, sx: 0.5, sy: 0.36, yaw: -0.35, pitch: -0.22, px: 8.6, py: 23, pz: 0.8 }),
  // Turned toward the text, but within the range where the dial stays black.
  materials: P({ az: 0, el: 6, dist: 0.94, sx: 0.38, sy: 0.5, yaw: -0.4, pitch: 0 }),
  // Three-quarter, to the right of the options.
  configure: P({ az: 14, el: 12, dist: 0.95, sx: 0.66, sy: 0.5, yaw: -0.5, pitch: -0.05 }),
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

/*
 * Each pose has a lighting mood, blended along the same camera moves, so each
 * chapter feels like its own room and nothing ever cuts.
 * kelvin: key light and beam colour temperature (warm 2700 to neutral 5600).
 */
export type Mood = { kelvin: number; key: number; beams: number; reflect: number; exposure: number; dust: number };

const macroMood: Mood = { kelvin: 3800, key: 1.4, beams: 0.25, reflect: 0.3, exposure: 1, dust: 0.9 };

export const MOODS: Record<PoseName, Mood> = {
  hero: { kelvin: 3900, key: 1.6, beams: 0.9, reflect: 1, exposure: 1, dust: 1 },
  profile: { kelvin: 4700, key: 1.35, beams: 0.65, reflect: 1.1, exposure: 0.95, dust: 0.8 },
  time: { kelvin: 3500, key: 1.5, beams: 0.5, reflect: 0.9, exposure: 1, dust: 0.9 },
  drawing: { kelvin: 4600, key: 0.4, beams: 0.15, reflect: 0.3, exposure: 0.35, dust: 0.3 },
  exploded: { kelvin: 5200, key: 1.5, beams: 1.0, reflect: 0.45, exposure: 1, dust: 1 },
  movement: { kelvin: 4100, key: 1.25, beams: 0.35, reflect: 0.6, exposure: 0.96, dust: 0.5 },
  back: { kelvin: 3600, key: 1.45, beams: 0.55, reflect: 0.7, exposure: 1, dust: 0.8 },
  macroCase: macroMood,
  macroDial: { ...macroMood, kelvin: 4400 },
  macroMovement: { ...macroMood, kelvin: 3400 },
  macroStrap: { ...macroMood, kelvin: 3200 },
  materials: { kelvin: 4300, key: 1.6, beams: 0.75, reflect: 1.15, exposure: 1, dust: 0.8 },
  configure: { kelvin: 5000, key: 1.6, beams: 0.45, reflect: 0.9, exposure: 1.04, dust: 0.5 },
};

/* ---- Timeline (story units, relative to each chapter) ------------------ */

/** Hero: a slow light sweep across the dial as you scroll. */
export const DIAL_SWEEP = { start: at('s1-darkness', 2), end: at('s1-darkness', 120) };

/** Setting the time: crown out, the hands spin through twelve hours, crown in. */
export const CROWN = {
  out: at('ch-time', 75),
  outLength: 30,
  spin: at('ch-time', 110),
  spinLength: 120,
  in: at('ch-time', 238),
  inLength: 14,
  /** How far the crown pulls out (mm). */
  travel: 1.7,
};

/** Blueprint: the drawing draws itself, then leaves. */
export const BLUEPRINT = { draw: at('ch-blueprint', 50), drawLength: 170, out: at('ch-blueprint', 265), outLength: 30 };

/** Turned over: the steel cover dissolves into sapphire. */
export const SAPPHIRE = { start: at('ch-caseback', 75), length: 50 };
/** Craft strip: the four details (movement, case, dial, strap), each centred
 * at these story units. Movement first, while the watch is still turned over. */
export const CRAFT = {
  start: at('ch-craft', 40),
  panels: [at('ch-craft', 110), at('ch-craft', 250), at('ch-craft', 390), at('ch-craft', 530)],
  end: at('ch-craft', 560),
};

/** While the watch shows its back, the movement is mounted the other way up
 * (switched while the steel case back still hides it). */
export const FLIP = { start: at('ch-caseback', 30), end: CRAFT.panels[1] };

/** Camera moves: [from, to, start, end]. */
export const MOVES: [PoseName, PoseName, number, number][] = [
  ['hero', 'profile', at('s1-darkness', 150), at('s1-darkness', 280)],
  ['profile', 'time', at('s2-case', 180), at('ch-time', 60)],
  ['time', 'drawing', at('ch-time', 285), at('ch-blueprint', 40)],
  ['drawing', 'exploded', at('ch-blueprint', 290), at('s3-construction', 110)],
  ['exploded', 'movement', at('s3-construction', 320), at('s4-movement', 100)],
  ['movement', 'back', at('s4-movement', 220), at('ch-caseback', 50)],
  ['back', 'macroMovement', at('ch-caseback', 290), CRAFT.panels[0] - 30],
  ['macroMovement', 'macroCase', CRAFT.panels[0] + 45, CRAFT.panels[1] - 30],
  ['macroCase', 'macroDial', CRAFT.panels[1] + 45, CRAFT.panels[2] - 30],
  ['macroDial', 'macroStrap', CRAFT.panels[2] + 45, CRAFT.panels[3] - 30],
  ['macroStrap', 'materials', at('ch-craft', 570), at('s5-materials', 100)],
  ['materials', 'configure', at('s6-configurator', 10), at('s6-configurator', 160)],
];

/** From here on the case follows the configurator rather than the story. */
export const CONFIGURE = { start: at('s6-configurator', 10), length: 150 };

/** Part order for the exploded view, and how far each lifts (mm, along the axis). */
export const EXPLODE_PARTS = ['crystal', 'bezel', 'hands', 'dial', 'movement', 'caseBack'] as const;
export const EXPLODE_MM = [58, 46, 36, 27, 15, -16];
/** In the movement close-up the upper parts lift further, out of the camera's way. */
export const CLOSEUP_EXTRA_MM = [80, 80, 80, 80, 0, 0];

export const EXPLODE = { start: at('s3-construction', 90), stagger: 18, length: 70 };
export const CLOSEUP_LIFT = { start: at('s3-construction', 320), length: 150 };
export const REASSEMBLE = { start: at('s4-movement', 220), stagger: 14, length: 80 };
export const METAL = { start: at('s5-materials', 185), length: 55 };

/** Text cues: [selector, inStart, outStart]. Each fade is 20 units. */
export const TEXT_CUES: [string, number, number | null][] = [
  ['[data-cue="s2"]', at('s2-case', 45), at('s2-case', 160)],
  ['[data-cue="time"]', at('ch-time', 62), at('ch-time', 262)],
  ['[data-cue="blueprint"]', at('ch-blueprint', 45), at('ch-blueprint', 265)],
  ['[data-cue="s3"]', at('s3-construction', 255), at('s3-construction', 330)],
  ['[data-cue="s4"]', at('s4-movement', 105), at('s4-movement', 200)],
  ['[data-cue="caseback"]', at('ch-caseback', 130), at('ch-caseback', 280)],
  ['[data-cue="s5a"]', at('s5-materials', 105), at('s5-materials', 162)],
  ['[data-cue="s5b"]', at('s5-materials', 245), at('s5-materials', 310)],
  ['[data-cue="s6"]', at('s6-configurator', 120), null],
];

/** Count-ups: [selector, start]. They run with their text's entrance. */
export const COUNTS: [string, number][] = [
  ['[data-count-cue="s3"]', at('s3-construction', 258)],
  ['[data-count-cue="s4"]', at('s4-movement', 108)],
  ['[data-count-cue="caseback"]', at('ch-caseback', 133)],
];

/** Hero wordmark scrolls away first. */
export const HERO_OUT = { start: 20, length: 45 };
