import gsap from 'gsap';

export type Timeline = ReturnType<typeof gsap.timeline>;
type Q = (selector: string) => Element[];
type At = (s: number) => number;
type Span = (s: number, length: number) => number;

/**
 * Chapter-specific DOM moments (the blueprint drawing, the craft strip) are
 * added to the story timeline here, each in its own chapter commit.
 */
export function addChapterTweens(_tl: Timeline, _q: Q, _at: At, _span: Span) {}
