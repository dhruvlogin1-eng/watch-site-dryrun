import * as THREE from 'three';

/*
 * Sweeps a cross-section along a path to build a solid. The section is a set
 * of strips: each strip is smooth inside, and strips meet at hard creases, so
 * chamfers stay crisp. Each strip carries its own material group.
 *
 * Paths lie in the YZ plane; the section's x axis is world X and its y axis
 * is the path normal n. Sections are counter-clockwise in (x, n).
 */

export type PathFrame = { p: THREE.Vector3; n: THREE.Vector3 };
export type Strip = { points: [number, number][]; group: number };

type SweepOptions = {
  rings: number;
  frame: (u: number) => PathFrame;
  section: (u: number) => Strip[];
  /** Material group for end caps; omit for no caps. */
  capGroup?: number;
  /** UV scale: millimetres per texture repeat. */
  uvScale?: number;
};

const X = new THREE.Vector3(1, 0, 0);

export function sweep({ rings, frame, section, capGroup, uvScale = 10 }: SweepOptions) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const byGroup = new Map<number, number[]>();
  const push = (group: number, ...idx: number[]) => {
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group)!.push(...idx);
  };

  // Arc length along the path for V coordinates.
  const along: number[] = [0];
  let prev = frame(0).p;
  for (let i = 1; i <= rings; i++) {
    const p = frame(i / rings).p;
    along.push(along[i - 1] + p.distanceTo(prev));
    prev = p;
  }

  const sections = Array.from({ length: rings + 1 }, (_, i) => section(i / rings));
  const frames = Array.from({ length: rings + 1 }, (_, i) => frame(i / rings));
  const world = (i: number, [x, y]: [number, number]) =>
    frames[i].p.clone().addScaledVector(X, x).addScaledVector(frames[i].n, y);

  sections[0].forEach((strip, k) => {
    const count = strip.points.length;
    const base = positions.length / 3;
    for (let i = 0; i <= rings; i++) {
      let acc = 0;
      sections[i][k].points.forEach((pt, j, arr) => {
        if (j > 0) acc += Math.hypot(pt[0] - arr[j - 1][0], pt[1] - arr[j - 1][1]);
        const v = world(i, pt);
        positions.push(v.x, v.y, v.z);
        uvs.push(acc / uvScale, along[i] / uvScale);
      });
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < count - 1; j++) {
        const a = base + i * count + j;
        const b = base + (i + 1) * count + j;
        push(strip.group, a, b, b + 1, a, b + 1, a + 1);
      }
    }
  });

  if (capGroup !== undefined) {
    const cap = (i: number, forward: boolean) => {
      const ring: [number, number][] = [];
      sections[i].forEach((s) => ring.push(...s.points.slice(0, -1)));
      const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
      const cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
      const centre = positions.length / 3;
      const c = world(i, [cx, cy]);
      positions.push(c.x, c.y, c.z);
      uvs.push(0, 0);
      ring.forEach((pt) => {
        const v = world(i, pt);
        positions.push(v.x, v.y, v.z);
        uvs.push((pt[0] - cx) / uvScale, (pt[1] - cy) / uvScale);
      });
      for (let j = 0; j < ring.length; j++) {
        const a = centre + 1 + j;
        const b = centre + 1 + ((j + 1) % ring.length);
        if (forward) push(capGroup, centre, b, a);
        else push(capGroup, centre, a, b);
      }
    };
    cap(0, false);
    cap(rings, true);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const index: number[] = [];
  [...byGroup.keys()]
    .sort((a, b) => a - b)
    .forEach((group) => {
      const list = byGroup.get(group)!;
      g.addGroup(index.length, list.length, group);
      index.push(...list);
    });
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Mirror a geometry across the YZ plane, keeping faces outward. */
export function mirrorX(source: THREE.BufferGeometry) {
  const g = source.clone();
  g.scale(-1, 1, 1);
  const index = g.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const b = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, b);
  }
  index.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Merge geometries that share the same material groups into one geometry
 * with one group per material: one draw call per material.
 */
export function mergeByGroup(geoms: THREE.BufferGeometry[]) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const byGroup = new Map<number, number[]>();
  for (const g of geoms) {
    const offset = positions.length / 3;
    positions.push(...(g.attributes.position.array as Float32Array));
    normals.push(...(g.attributes.normal.array as Float32Array));
    uvs.push(...(g.attributes.uv.array as Float32Array));
    const index = g.getIndex()!;
    for (const grp of g.groups) {
      const mi = grp.materialIndex ?? 0;
      if (!byGroup.has(mi)) byGroup.set(mi, []);
      const list = byGroup.get(mi)!;
      for (let i = grp.start; i < grp.start + grp.count; i++) list.push(index.getX(i) + offset);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const index: number[] = [];
  [...byGroup.keys()]
    .sort((a, b) => a - b)
    .forEach((mi) => {
      const list = byGroup.get(mi)!;
      out.addGroup(index.length, list.length, mi);
      index.push(...list);
    });
  out.setIndex(index);
  return out;
}
