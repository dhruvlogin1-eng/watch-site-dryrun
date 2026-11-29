import type Lenis from 'lenis';

/*
 * Smooth in-page navigation. Lenis registers itself here; with reduced motion
 * (no Lenis) the page jumps. Either way, keyboard focus moves to the target
 * so the next Tab continues from there.
 */

let lenis: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  lenis = l;
};

const expoOut = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * Scroll to an element. `offsetVh` lands that far into the section, for the
 * story sections whose content appears once the camera has settled.
 */
export function scrollToSection(id: string, offsetVh = 0) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY + (offsetVh * window.innerHeight) / 100;
  const focusTarget = (el.querySelector('[data-focus-target]') as HTMLElement | null) ?? el;
  const done = () => focusTarget.focus({ preventScroll: true });
  if (lenis) {
    lenis.scrollTo(top, { duration: 2.4, easing: expoOut, onComplete: done });
  } else {
    window.scrollTo(0, top);
    done();
  }
}
