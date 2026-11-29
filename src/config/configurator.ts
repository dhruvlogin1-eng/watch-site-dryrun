import gsap from 'gsap';

/*
 * The watch configuration: options, price, URL persistence, and the numbers
 * the 3D scene blends toward. Each change starts one 0.6 s tween on plain
 * numbers; the scene reads them every frame.
 */

export const OPTIONS = {
  dial: [
    { id: 'black', label: 'Black', short: 'Black' },
    { id: 'ivory', label: 'Ivory', short: 'Ivory' },
    { id: 'blue', label: 'Deep blue', short: 'Blue' },
    { id: 'green', label: 'Forest green', short: 'Green' },
  ],
  strap: [
    { id: 'brown', label: 'Brown leather', short: 'Brown' },
    { id: 'black', label: 'Black leather', short: 'Black' },
    { id: 'bracelet', label: 'Steel bracelet', short: 'Bracelet' },
  ],
  case: [
    { id: 'steel', label: 'Steel', short: 'Steel' },
    { id: 'gold', label: 'Yellow gold', short: 'Gold' },
  ],
} as const;

export type Group = keyof typeof OPTIONS;
export type Config = { [G in Group]: (typeof OPTIONS)[G][number]['id'] };

const DEFAULT: Config = { dial: 'black', strap: 'brown', case: 'steel' };

export const PRICE = { base: 4800, gold: 3200, bracelet: 650 };
export const priceOf = (c: Config) =>
  PRICE.base + (c.case === 'gold' ? PRICE.gold : 0) + (c.strap === 'bracelet' ? PRICE.bracelet : 0);

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const formatPrice = (n: number) => euro.format(n);

/** Dial looks: reflectance colour, metalness, roughness, reflection strength, print colour. */
export const DIALS = {
  black: { color: [0.137, 0.137, 0.153], metal: 1, rough: 0.3, env: 0.7, print: [0.92, 0.9, 0.85] },
  ivory: { color: [0.91, 0.88, 0.81], metal: 0.15, rough: 0.42, env: 0.45, print: [0.16, 0.15, 0.14] },
  blue: { color: [0.11, 0.17, 0.32], metal: 1, rough: 0.3, env: 0.8, print: [0.92, 0.9, 0.85] },
  green: { color: [0.11, 0.22, 0.15], metal: 1, rough: 0.3, env: 0.8, print: [0.92, 0.9, 0.85] },
} as const;

/** Numbers the scene reads. Colours are sRGB triples (converted in the scene). */
export const blend = {
  dial: [...DIALS.black.color] as number[],
  dialMetal: 1 as number,
  dialRough: 0.3 as number,
  dialEnv: 0.7 as number,
  print: [...DIALS.black.print] as number[],
  /** 0 brown leather, 1 black leather. */
  blackLeather: 0,
  /** 0 leather strap, 1 steel bracelet. */
  bracelet: 0,
  /** 0 steel, 1 yellow gold (used from section 6 on). */
  gold: 0,
};

function targetsFor(c: Config) {
  const d = DIALS[c.dial];
  return {
    dial: [...d.color],
    dialMetal: d.metal,
    dialRough: d.rough,
    dialEnv: d.env,
    print: [...d.print],
    blackLeather: c.strap === 'black' ? 1 : c.strap === 'bracelet' ? blend.blackLeather : 0,
    bracelet: c.strap === 'bracelet' ? 1 : 0,
    gold: c.case === 'gold' ? 1 : 0,
  };
}

function readUrl(): Config {
  const params = new URLSearchParams(window.location.search);
  const pick = <G extends Group>(g: G): Config[G] => {
    const v = params.get(g);
    return (OPTIONS[g].some((o) => o.id === v) ? v : DEFAULT[g]) as Config[G];
  };
  return { dial: pick('dial'), strap: pick('strap'), case: pick('case') };
}

function writeUrl(c: Config) {
  const url = new URL(window.location.href);
  (Object.keys(c) as Group[]).forEach((g) => {
    if (c[g] === DEFAULT[g]) url.searchParams.delete(g);
    else url.searchParams.set(g, c[g]);
  });
  window.history.replaceState(window.history.state, '', url);
}

let current: Config = readUrl();
Object.assign(blend, targetsFor(current));
const listeners = new Set<() => void>();

export const configStore = {
  get: () => current,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  set<G extends Group>(group: G, value: Config[G]) {
    if (current[group] === value) return;
    current = { ...current, [group]: value };
    writeUrl(current);
    const t = targetsFor(current);
    // One tween per change, on plain numbers. 0.6 s, the house ease.
    gsap.to(blend.dial, { 0: t.dial[0], 1: t.dial[1], 2: t.dial[2], duration: 0.6, ease: 'power3.out', overwrite: true });
    gsap.to(blend.print, { 0: t.print[0], 1: t.print[1], 2: t.print[2], duration: 0.6, ease: 'power3.out', overwrite: true });
    gsap.to(blend, {
      dialMetal: t.dialMetal,
      dialRough: t.dialRough,
      dialEnv: t.dialEnv,
      blackLeather: t.blackLeather,
      bracelet: t.bracelet,
      gold: t.gold,
      duration: 0.6,
      ease: 'power3.out',
      overwrite: true,
    });
    listeners.forEach((fn) => fn());
  },
};
