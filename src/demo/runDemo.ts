import gsap from 'gsap';

import { configStore, type Config } from '../config/configurator';
import { DEMO_SHORT } from '../lib/debug';
import { getLenis } from '../scroll/scrollTo';
import { introGate, toScroll } from '../story/config';

/*
 * Hands-free run for screen recording (?demo, or ?demo&short).
 * The page scrolls itself with lenis.scrollTo from one section anchor to the
 * next, pausing where the camera settles and the copy has come in, then the
 * configurator cycles through three combinations.
 */

type Stop = {
  /** Section anchor to scroll to. */
  anchor: string;
  /** Where in the story to land (story units, see story/config.ts). */
  at: number;
  /** Seconds for the move and for the pause after it. */
  move: number;
  hold: number;
};

// Full run: ~40 s from the first frame to the configurator.
const FULL: Stop[] = [
  { anchor: 's2-case', at: 262, move: 3.4, hold: 2.4 },
  { anchor: 's3-construction', at: 655, move: 4.4, hold: 2.6 },
  { anchor: 's4-movement', at: 925, move: 3.8, hold: 2.8 },
  { anchor: 's5-materials', at: 1190, move: 3.4, hold: 1.8 },
  { anchor: 's5-materials', at: 1335, move: 2.8, hold: 1.8 },
  { anchor: 's6-configurator', at: 1585, move: 3.4, hold: 1.8 },
];

// Short run: ~15 s, hero, the turn to profile, the exploded view.
const SHORT: Stop[] = [
  { anchor: 's2-case', at: 262, move: 3.2, hold: 2.0 },
  { anchor: 's3-construction', at: 655, move: 3.6, hold: 2.2 },
];

const COMBOS: Config[] = [
  { dial: 'black', case: 'steel', strap: 'brown' },
  { dial: 'ivory', case: 'gold', strap: 'brown' },
  { dial: 'blue', case: 'steel', strap: 'bracelet' },
];

/** A dolly on a track: eases in and out so the camera never jolts. */
const track = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

function glide(stop: Stop) {
  return new Promise<void>((resolve) => {
    const el = document.getElementById(stop.anchor)!;
    const elTop = el.getBoundingClientRect().top + window.scrollY;
    const target = (toScroll(stop.at) * window.innerHeight) / 100;
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(el, {
        offset: target - elTop,
        duration: stop.move,
        easing: track,
        force: true,
        onComplete: () => resolve(),
      });
    } else {
      // Reduced motion (no Lenis): tween the window scroll instead.
      const from = { y: window.scrollY };
      gsap.to(from, {
        y: target,
        duration: stop.move,
        ease: 'power3.inOut',
        onUpdate: () => window.scrollTo(0, from.y),
        onComplete: () => resolve(),
      });
    }
  });
}

async function setCombo(c: Config) {
  // Dial, then case, then strap: one deliberate change at a time.
  configStore.set('dial', c.dial);
  await wait(0.35);
  configStore.set('case', c.case);
  await wait(0.35);
  configStore.set('strap', c.strap);
}

/** Swallow every user input so nothing interrupts the recording. */
function blockInput() {
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const types = ['wheel', 'touchstart', 'touchmove', 'keydown', 'mousedown', 'pointerdown', 'click', 'contextmenu'];
  for (const t of types) window.addEventListener(t, stop, { capture: true, passive: false });
}

export async function runDemo() {
  document.documentElement.classList.add('is-demo');
  blockInput();
  window.scrollTo(0, 0);

  await introGate;
  // The intro: darkness, the light sweep, the wordmark.
  await wait(DEMO_SHORT ? 4.2 : 4.6);

  for (const stop of DEMO_SHORT ? SHORT : FULL) {
    await glide(stop);
    await wait(stop.hold);
  }
  if (DEMO_SHORT) return;

  // Configurator: three combinations, a pause on each.
  for (const combo of COMBOS) {
    await setCombo(combo);
    await wait(3.2);
  }
}
