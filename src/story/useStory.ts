import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

import { prefersReducedMotion } from '../lib/media';
import { FROZEN_INTRO, STILL } from '../lib/debug';
import { COUNTS, HERO_OUT, introGate, SCROLL_DURATION, story, TEXT_CUES, toScroll } from './config';
import { addChapterTweens } from './chapters';

gsap.registerPlugin(ScrollTrigger, SplitText);

const FADE = 20; // scroll units for each text fade

/**
 * Builds the two timelines once:
 * - the intro (section 1) plays on load: darkness, a light sweep, ORVANE;
 * - the story is one scrubbed timeline that tweens story.p from 0 to 1
 *   across every chapter, with the text cues placed on the same timeline.
 * The 3D scene only ever reads story.intro and story.p.
 */
export function useStory(storyRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = storyRef.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    const q = gsap.utils.selector(el);

    const cleanups: (() => void)[] = [];
    const ctx = gsap.context(() => {
      // Intro.
      if (FROZEN_INTRO !== null) {
        story.intro = FROZEN_INTRO;
        gsap.set(q('[data-intro]'), { opacity: FROZEN_INTRO > 0.85 ? 1 : 0 });
      } else if (reduced) {
        story.intro = 1;
        gsap.set(q('[data-intro]'), { opacity: 1, y: 0 });
      } else {
        // Plays as the loading screen fades, so the reveal is seen.
        const intro = gsap.timeline({ paused: true });
        introGate.then(() => intro.play());
        intro.to(story, { intro: 1, duration: 3.4, ease: 'none' }, 0.4);
        intro.fromTo(
          q('[data-intro="label"]'),
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' },
          2.7,
        );
        intro.fromTo(
          q('[data-intro="brand"]'),
          { opacity: 0, y: 28 },
          { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' },
          2.9,
        );
        intro.fromTo(q('[data-intro="cue"]'), { opacity: 0 }, { opacity: 1, duration: 1, ease: 'power3.out' }, 3.8);
      }

      // The scroll hint leaves as soon as scrolling starts, and stays gone.
      const cue = q('[data-intro="cue"]');
      const hideCue = () => {
        if (window.scrollY < 2) return;
        window.removeEventListener('scroll', hideCue);
        gsap.killTweensOf(cue);
        gsap.to(cue, { opacity: 0, duration: 0.6, ease: 'power3.out', overwrite: true });
      };
      window.addEventListener('scroll', hideCue, { passive: true });
      cleanups.push(() => window.removeEventListener('scroll', hideCue));

      // Test hook: map story units to scroll (only with ?still).
      if (STILL) (window as unknown as { __toScroll: typeof toScroll }).__toScroll = toScroll;
    }, el);

    // The scroll timeline depends on line breaks, so it is built once the
    // fonts are ready and rebuilt when the width changes.
    let scroll: gsap.Context | null = null;
    let disposed = false;
    const build = () => {
      scroll?.revert();
      scroll = gsap.context(() => buildScrollTimeline(el, reduced), el);
      ScrollTrigger.refresh();
    };
    document.fonts.ready.then(() => {
      if (!disposed) build();
    });
    let width = window.innerWidth;
    let timer = 0;
    const onResize = () => {
      if (window.innerWidth === width) return; // phone toolbars change height only
      width = window.innerWidth;
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 250);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      window.clearTimeout(timer);
      scroll?.revert();
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, [storyRef]);
}

/**
 * One scrubbed timeline for the whole story: story.p for the 3D scene, and
 * every DOM moment placed at its story unit (mapped to real scroll, shorter
 * on phones). Headlines rise line by line from behind a mask; numbers count.
 */
function buildScrollTimeline(el: HTMLElement, reduced: boolean) {
  const q = gsap.utils.selector(el);
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : 0.8,
    },
  });
  const at = (s: number) => toScroll(s);
  const span = (s: number, length: number) => toScroll(s + length) - toScroll(s);
  tl.fromTo(story, { p: 0 }, { p: 1, duration: SCROLL_DURATION }, 0);
  tl.to(q('[data-hero]'), { opacity: 0, y: -24, duration: span(HERO_OUT.start, HERO_OUT.length), ease: 'power3.out' }, at(HERO_OUT.start));

  for (const [selector, inAt, outAt] of TEXT_CUES) {
    const container = q(selector)[0] as HTMLElement | undefined;
    if (!container) continue;
    const heads = container.querySelectorAll<HTMLElement>(':scope > .headline');
    const label = container.querySelector(':scope > .label');
    const rest = container.querySelectorAll(':scope > :not(.headline):not(.label)');
    tl.fromTo(container, { opacity: 0 }, { opacity: 1, duration: span(inAt, 4) }, at(inAt));
    if (label) tl.fromTo(label, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: span(inAt, FADE), ease: 'power3.out' }, at(inAt));
    if (heads.length) {
      const split = SplitText.create(heads, { type: 'lines', mask: 'lines', linesClass: 'line' });
      tl.fromTo(
        split.lines,
        { yPercent: 110 },
        { yPercent: 0, duration: span(inAt, FADE), stagger: span(inAt, 5), ease: 'power3.out' },
        at(inAt + 3),
      );
    }
    if (rest.length) tl.fromTo(rest, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: span(inAt, FADE), ease: 'power3.out' }, at(inAt + 10));
    if (outAt !== null) tl.to(container, { opacity: 0, y: -20, duration: span(outAt, FADE), ease: 'power3.out' }, at(outAt));
  }

  for (const [selector, start] of COUNTS) {
    const num = q(`${selector} [data-count]`)[0] as HTMLElement | undefined;
    if (!num) continue;
    const target = Number(num.dataset.count);
    const counter = { v: 0 };
    tl.fromTo(
      counter,
      { v: 0 },
      {
        v: target,
        duration: span(start, 45),
        ease: 'power3.out',
        onUpdate: () => {
          num.textContent = Math.round(counter.v).toLocaleString('en-GB');
        },
      },
      at(start),
    );
  }

  addChapterTweens(tl, q, at, span);
}
