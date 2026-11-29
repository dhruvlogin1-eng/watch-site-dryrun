/*
 * Screenshot hooks for visual verification. Only active when the URL asks:
 *   ?time=10:08:37  freezes the hands at that time
 *   ?still          stops the watch's idle sway
 *   ?intro=0.4      freezes the load intro at that point (0..1)
 *   ?hq             keeps full quality (skips PerformanceMonitor, for screenshots)
 *   ?demo           hands-free run for screen recording (?demo&short: 15 s cut)
 * Normal visitors never pass these, so the site behaves as usual.
 */
const params =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();

function parseTime(v: string | null): { h: number; m: number; s: number } | null {
  if (!v) return null;
  const [h, m, s] = v.split(':').map(Number);
  if ([h, m, s].some((n) => Number.isNaN(n))) return null;
  return { h, m, s };
}

export const FROZEN_TIME = parseTime(params.get('time'));

export const STILL = params.has('still');

const intro = params.get('intro');
export const FROZEN_INTRO = intro === null || Number.isNaN(Number(intro)) ? null : Number(intro);

export const FORCE_HQ = params.has('hq');

export const DEMO = params.has('demo');
export const DEMO_SHORT = DEMO && params.has('short');
