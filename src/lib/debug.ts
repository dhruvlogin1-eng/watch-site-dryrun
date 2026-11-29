/*
 * Screenshot hooks for visual verification. Only active when the URL asks:
 *   ?time=10:08:37  freezes the hands at that time
 *   ?yaw=-0.3       freezes the watch's turn at that angle (radians)
 *   ?movement       TEMPORARY: hides the dial and hands to show the movement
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

const yaw = params.get('yaw');
export const FROZEN_YAW = yaw === null || Number.isNaN(Number(yaw)) ? null : Number(yaw);

/** Temporary: show the movement with the dial and hands hidden. */
export const SHOW_MOVEMENT = params.has('movement');
