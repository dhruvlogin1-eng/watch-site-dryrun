import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { prefersReducedMotion } from '../lib/media';
import { setLenis } from './scrollTo';

gsap.registerPlugin(ScrollTrigger);

/**
 * Lenis drives the GSAP ticker, exactly as CLAUDE.md specifies.
 * With prefers-reduced-motion, Lenis is not created and native scroll is used.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    document.fonts.ready.then(refresh);

    if (prefersReducedMotion()) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.075,
      wheelMultiplier: 0.9,
    });

    setLenis(lenis);
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      setLenis(null);
      lenis.destroy();
    };
  }, []);
}
