import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { FROZEN_INTRO } from '../lib/debug';
import { prefersReducedMotion } from '../lib/media';
import { DURATION, HERO_OUT, sceneReady, story, TEXT_CUES } from './config';

gsap.registerPlugin(ScrollTrigger);

const FADE = 20; // scroll units for each text fade

/**
 * Builds the two timelines once:
 * - the intro (section 1) plays on load: darkness, a light sweep, ORVANE;
 * - the story is one scrubbed timeline that tweens story.p from 0 to 1
 *   across sections 1-5, with the text cues placed on the same timeline.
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
        // Plays once the scene has actually rendered, so the reveal is seen.
        const intro = gsap.timeline({ paused: true });
        sceneReady.then(() => intro.play());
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

      // Scroll story.
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          scrub: reduced ? true : 0.8,
        },
      });
      tl.fromTo(story, { p: 0 }, { p: 1, duration: DURATION }, 0);
      tl.to(q('[data-hero]'), { opacity: 0, y: -24, duration: HERO_OUT.length, ease: 'power3.out' }, HERO_OUT.start);
      for (const [selector, inAt, outAt] of TEXT_CUES) {
        const target = q(selector);
        tl.fromTo(target, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: FADE, ease: 'power3.out' }, inAt);
        if (outAt !== null) tl.to(target, { opacity: 0, y: -20, duration: FADE, ease: 'power3.out' }, outAt);
      }
    }, el);

    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, [storyRef]);
}
