import * as THREE from 'three';

/*
 * Bridge outlines as smooth unions of tapered arms and round bosses.
 * A signed distance field is sampled on a fine grid and traced with marching
 * squares, so every bridge is one clean, flowing outline with filleted joints.
 */

type V2 = THREE.Vector2;
export type Primitive =
  | { kind: 'arm'; a: V2; b: V2; ra: number; rb: number }
  | { kind: 'boss'; c: V2; r: number };

export const arm = (a: V2, b: V2, ra: number, rb: number): Primitive => ({ kind: 'arm', a, b, ra, rb });
export const boss = (c: V2, r: number): Primitive => ({ kind: 'boss', c, r });

function distance(p: Primitive, x: number, y: number) {
  if (p.kind === 'boss') return Math.hypot(x - p.c.x, y - p.c.y) - p.r;
  const abx = p.b.x - p.a.x;
  const aby = p.b.y - p.a.y;
  const t = Math.min(Math.max(((x - p.a.x) * abx + (y - p.a.y) * aby) / (abx * abx + aby * aby), 0), 1);
  const dx = x - (p.a.x + abx * t);
  const dy = y - (p.a.y + aby * t);
  return Math.hypot(dx, dy) - (p.ra + (p.rb - p.ra) * t);
}

/** Polynomial smooth minimum: k is the fillet size in millimetres. */
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

export function outlineShape(prims: Primitive[], fillet = 1.2, res = 0.07): THREE.Shape {
  // Bounds.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of prims) {
    const pts = p.kind === 'boss' ? [[p.c, p.r]] : [[p.a, p.ra], [p.b, p.rb]];
    for (const [c, r] of pts as [V2, number][]) {
      minX = Math.min(minX, c.x - r);
      minY = Math.min(minY, c.y - r);
      maxX = Math.max(maxX, c.x + r);
      maxY = Math.max(maxY, c.y + r);
    }
  }
  minX -= 1;
  minY -= 1;
  maxX += 1;
  maxY += 1;
  const nx = Math.ceil((maxX - minX) / res) + 1;
  const ny = Math.ceil((maxY - minY) / res) + 1;
  const field = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = minX + i * res;
      const y = minY + j * res;
      let d = Infinity;
      for (const p of prims) d = d === Infinity ? distance(p, x, y) : smin(d, distance(p, x, y), fillet);
      field[j * nx + i] = d;
    }
  }
  const f = (i: number, j: number) => field[j * nx + i];

  // Marching squares. Crossing points are keyed by the grid edge they lie on,
  // so segments join exactly.
  const point = new Map<string, V2>();
  const links = new Map<string, string[]>();
  const edgePoint = (key: string, x0: number, y0: number, v0: number, x1: number, y1: number, v1: number) => {
    if (!point.has(key)) {
      const t = v0 / (v0 - v1);
      point.set(key, new THREE.Vector2(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t));
    }
    return key;
  };
  const link = (a: string, b: string) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a)!.push(b);
    links.get(b)!.push(a);
  };
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const v = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)];
      const inside = v.map((d) => d < 0);
      const x0 = minX + i * res;
      const y0 = minY + j * res;
      const x1 = x0 + res;
      const y1 = y0 + res;
      const e: (string | null)[] = [
        inside[0] !== inside[1] ? edgePoint(`h${i},${j}`, x0, y0, v[0], x1, y0, v[1]) : null,
        inside[1] !== inside[2] ? edgePoint(`v${i + 1},${j}`, x1, y0, v[1], x1, y1, v[2]) : null,
        inside[2] !== inside[3] ? edgePoint(`h${i},${j + 1}`, x1, y1, v[2], x0, y1, v[3]) : null,
        inside[3] !== inside[0] ? edgePoint(`v${i},${j}`, x0, y1, v[3], x0, y0, v[0]) : null,
      ];
      const crossings = e.filter((k): k is string => k !== null);
      if (crossings.length === 2) link(crossings[0], crossings[1]);
      else if (crossings.length === 4) {
        // Saddle: decide by the centre value.
        const centre = (v[0] + v[1] + v[2] + v[3]) / 4 < 0;
        if (centre === inside[0]) {
          link(e[0]!, e[1]!);
          link(e[2]!, e[3]!);
        } else {
          link(e[0]!, e[3]!);
          link(e[1]!, e[2]!);
        }
      }
    }
  }

  // Walk the longest closed loop (the outer outline).
  const used = new Set<string>();
  let best: V2[] = [];
  for (const start of links.keys()) {
    if (used.has(start)) continue;
    const loop: V2[] = [];
    let prev = '';
    let cur = start;
    while (cur && !used.has(cur)) {
      used.add(cur);
      loop.push(point.get(cur)!);
      const next = links.get(cur)!.find((n) => n !== prev && !used.has(n));
      prev = cur;
      cur = next ?? '';
    }
    if (loop.length > best.length) best = loop;
  }
  // Light smoothing to remove grid stair-steps.
  const smooth = best.map((p, i) => {
    const a = best[(i - 1 + best.length) % best.length];
    const b = best[(i + 1) % best.length];
    return new THREE.Vector2((a.x + 2 * p.x + b.x) / 4, (a.y + 2 * p.y + b.y) / 4);
  });
  return new THREE.Shape(smooth);
}
