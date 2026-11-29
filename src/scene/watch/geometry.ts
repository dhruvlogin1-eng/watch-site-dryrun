import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { mergeByGroup, mirrorX, sweep, type Strip } from './sweep';

/*
 * Every watch part is built here from code. Units are millimetres.
 * Axes: X to 3 o'clock, Y to 12 o'clock, Z out of the dial toward the viewer.
 */

const LATHE_SEGMENTS = 160;

/** A profile point: radius, height (z), and the corner rounding radius. */
type ProfilePoint = [r: number, z: number, round?: number];

/**
 * Turns a polyline profile into a smooth one where every corner with a
 * rounding radius is replaced by a short quadratic arc. This is how every
 * turned edge gets its bevel.
 */
function roundedProfile(points: ProfilePoint[], arcSteps = 5): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  points.forEach(([r, z, round = 0], i) => {
    const p = new THREE.Vector2(r, z);
    const prev = points[i - 1];
    const next = points[i + 1];
    if (!prev || !next || round <= 0) {
      out.push(p);
      return;
    }
    const a = new THREE.Vector2(prev[0], prev[1]).sub(p);
    const b = new THREE.Vector2(next[0], next[1]).sub(p);
    const ra = Math.min(round, a.length() * 0.45);
    const rb = Math.min(round, b.length() * 0.45);
    const p1 = p.clone().add(a.normalize().multiplyScalar(ra));
    const p2 = p.clone().add(b.normalize().multiplyScalar(rb));
    const curve = new THREE.QuadraticBezierCurve(p1, p, p2);
    out.push(...curve.getPoints(arcSteps));
  });
  return out;
}

/** Lathe around the dial axis (Z). */
function lathe(points: THREE.Vector2[], segments = LATHE_SEGMENTS) {
  const g = new THREE.LatheGeometry(points, segments);
  g.rotateX(Math.PI / 2);
  return g;
}

/* ---------------------------------------------------------------- case -- */

/** Mid-case: brushed flanks, rounded top and bottom edges. 40 mm across. */
export function caseMiddleGeometry() {
  return lathe(
    roundedProfile([
      [17.4, -3.9],
      [19.0, -3.9, 0.35],
      [19.9, -3.0, 0.7],
      [20.0, 1.4, 0.8],
      [19.55, 2.6, 0.35],
      [17.4, 2.6, 0.2],
      [17.4, -3.9],
    ]),
  );
}

/** Rehaut: the sloped inner ring between dial and crystal. */
export function flangeGeometry() {
  return lathe(roundedProfile([[16.95, 3.0], [16.3, 0.5]]), 128);
}

/** Polished bezel sitting on the mid-case. */
export function bezelGeometry() {
  return lathe(
    roundedProfile([
      [17.0, 2.6],
      [19.55, 2.6, 0.2],
      [19.68, 3.1, 0.45],
      [19.2, 3.85, 0.55],
      [18.3, 4.05, 0.45],
      [17.3, 4.0, 0.3],
      [16.95, 3.5, 0.2],
      [17.0, 2.6],
    ]),
  );
}

/**
 * Domed sapphire crystal with a real thickness for refraction and a narrow
 * chamfer around the top rim that catches a thin line of light.
 */
export function crystalGeometry() {
  const R = 16.95;
  const chamferIn = 16.35;
  const domeTop = 4.95;
  const rimTop = 4.12;
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  // Underside, from the centre outward.
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * (R - 0.1);
    pts.push(new THREE.Vector2(r, 3.55 + 0.55 * (1 - (r / R) ** 2)));
  }
  // Vertical edge, then the polished chamfer.
  pts.push(new THREE.Vector2(R, 3.6), new THREE.Vector2(R, 3.92));
  pts.push(new THREE.Vector2(chamferIn, rimTop));
  // Dome, from the chamfer back to the centre.
  for (let i = 1; i <= steps; i++) {
    const r = chamferIn * (1 - i / steps);
    pts.push(new THREE.Vector2(r, rimTop + (domeTop - rimTop) * (1 - (r / chamferIn) ** 2)));
  }
  return lathe(pts, 160);
}

/** Just the crystal's rim chamfer, lifted a hair, for its own edge highlight. */
export function crystalRimGeometry() {
  const n = new THREE.Vector2(0.2, 0.6).normalize().multiplyScalar(0.01);
  return lathe([new THREE.Vector2(16.95 + n.x, 3.92 + n.y), new THREE.Vector2(16.35 + n.x, 4.12 + n.y)], 160);
}

/** Case back shell: the stepped steel ring around the window. */
export function caseBackGeometry() {
  return lathe(
    roundedProfile([
      [11.6, -3.98],
      [11.6, -5.62, 0.08],
      [12.0, -5.45, 0.15],
      [15.4, -5.45, 0.3],
      [16.7, -5.15, 0.5],
      [18.3, -4.55, 0.5],
      [18.9, -3.9, 0.2],
      [17.6, -3.9, 0.1],
      [17.45, -4.2, 0.08],
      [16.3, -4.2, 0.08],
      [16.15, -3.98, 0.08],
      [11.6, -3.98],
    ]),
  );
}

/** The centre of the case back: a steel cover, or the sapphire window. */
export function caseBackDiscGeometry(outerZ: number) {
  return lathe(
    roundedProfile([
      [0, outerZ],
      [11.45, outerZ, 0.15],
      [11.62, outerZ + 0.2, 0.1],
      [11.62, -4.05],
      [0, -4.05],
    ]),
    96,
  );
}

/** Material groups used by swept parts. */
export const POLISHED = 0;
export const BRUSHED = 1;

/**
 * One lug (12 o'clock, right side), swept along its length so it can curve:
 * it flares out of the case, tapers toward a rounded tip and bends down
 * toward the strap. Brushed top, polished chamfers and flanks.
 */
function lugRight() {
  const y0 = 13.5; // root, hidden inside the case
  const y1 = 23.1; // where the rounded tip begins
  const tipR = 1.15;
  const xIn = 10.05; // touches the strap edge: no gap
  const rings = 72;
  const split = 0.88; // share of rings before the tip rounding

  const params = (u: number) => {
    // v runs 0..1 along the straight part; the tip is a quarter circle in plan.
    const v = Math.min(u / split, 1);
    const k = u > split ? (u - split) / (1 - split) : 0;
    const a = (k * Math.PI) / 2;
    const y = y0 + v * (y1 - y0) + tipR * Math.sin(a);
    const t = (y - y0) / (y1 + tipR - y0);
    const xOut = 12.35 + 1.75 * (1 - Math.min(v, 1)) ** 2.4;
    const zTop = 1.9 - 1.35 * t * t;
    const zBot = -3.1 + 0.95 * t * t;
    return { y, xOut, zTop, zBot, shrink: Math.cos(a) };
  };

  return sweep({
    rings,
    frame: (u) => ({ p: new THREE.Vector3(0, params(u).y, 0), n: new THREE.Vector3(0, 0, 1) }),
    section: (u) => {
      const { xOut, zTop, zBot, shrink } = params(u);
      const xm = (xIn + xOut) / 2;
      const sx = (x: number) => xm + (x - xm) * Math.max(shrink, 0.02);
      const c = 0.5 * Math.max(shrink, 0.02); // polished top chamfer
      const ci = 0.22 * Math.max(shrink, 0.02);
      const a = sx(xIn);
      const b = sx(xOut);
      // Outer flank bulges slightly so it reads as a curved surface.
      const flank: [number, number][] = [];
      for (let i = 0; i <= 6; i++) {
        const f = i / 6;
        const z = zBot + 0.25 + f * (zTop - c - zBot - 0.25);
        flank.push([b + 0.22 * Math.sin(f * Math.PI) * Math.max(shrink, 0.02), z]);
      }
      return [
        { group: POLISHED, points: [[b - 0.25 * Math.max(shrink, 0.02), zBot], [b, zBot + 0.25]] },
        { group: POLISHED, points: flank },
        { group: POLISHED, points: [[b, zTop - c], [b - c, zTop]] },
        { group: BRUSHED, points: [[b - c, zTop], [a + ci, zTop]] },
        { group: POLISHED, points: [[a + ci, zTop], [a, zTop - ci]] },
        { group: POLISHED, points: [[a, zTop - ci], [a, zBot]] },
        { group: POLISHED, points: [[a, zBot], [b - 0.25 * Math.max(shrink, 0.02), zBot]] },
      ];
    },
    capGroup: POLISHED,
  });
}

/** All four lugs as one geometry with two material groups (two draw calls). */
export function lugsGeometry() {
  const right = lugRight();
  // Brushing runs along the lug: swap UVs so U follows its length.
  const uv = right.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  const left = mirrorX(right);
  const turn = new THREE.Matrix4().makeRotationZ(Math.PI);
  return mergeByGroup([
    right,
    left,
    right.clone().applyMatrix4(turn),
    left.clone().applyMatrix4(turn),
  ]);
}

/** Crown with 24 rounded flutes, extruded along X and bevelled. */
export function crownGeometry() {
  const flutes = 24;
  const R = 3.15;
  const depthOfFlute = 0.17;
  const steps = flutes * 10;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = R - depthOfFlute * (0.5 + 0.5 * Math.cos(a * flutes));
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: 2.5,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.4,
    bevelSegments: 4,
  });
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function crownTubeGeometry() {
  const g = new THREE.CylinderGeometry(1.45, 1.45, 2.2, 32);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** Height of the case's middle line, where the crown and strap bars sit. */
export const CASE_MID_Z = -0.75;

/* ---------------------------------------------------------------- dial -- */

export const DIAL_R = 16.3;
export const DIAL_Z = 0.5;

export function dialGeometry() {
  const g = new THREE.CircleGeometry(DIAL_R, 128);
  g.translate(0, 0, DIAL_Z);
  return g;
}

/** Material groups for faceted parts: the lit side and the shaded side. */
export const LIT = 0;
export const SHADED = 1;

/**
 * Applied hour marker: a faceted baton with a raised centre ridge and hipped
 * ends, so the two long facets catch light differently. Base at z = 0.
 */
export function markerGeometry(width: number, length: number) {
  const w = width / 2;
  const l = length / 2;
  const e = 0.2; // wall height
  const h = 0.3; // ridge height above the walls
  const A = [-w, -l, e];
  const B = [w, -l, e];
  const C = [w, l, e];
  const D = [-w, l, e];
  const R1 = [0, -l + w, e + h];
  const R2 = [0, l - w, e + h];
  const lit: number[][] = [A, R1, R2, A, R2, D, A, B, R1, C, D, R2];
  const shaded: number[][] = [B, C, R2, B, R2, R1];
  const base = (p: number[]) => [p[0], p[1], 0];
  const outline = [A, B, C, D, A];
  for (let i = 0; i < 4; i++) {
    const P = outline[i];
    const Q = outline[i + 1];
    lit.push(base(P), base(Q), Q, base(P), Q, P);
  }
  return facetedGeometry(lit, shaded);
}

function facetedGeometry(lit: number[][], shaded: number[][]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...lit, ...shaded].flat(), 3));
  g.addGroup(0, lit.length, LIT);
  g.addGroup(lit.length, shaded.length, SHADED);
  g.computeVertexNormals();
  return g;
}

/** Matrices for 12 applied markers; 12 o'clock is a doubled marker. */
export function markerMatrices(): THREE.Matrix4[] {
  const inner = 12.2;
  const outer = 15.0;
  const mid = (inner + outer) / 2;
  const out: THREE.Matrix4[] = [];
  const q = new THREE.Quaternion();
  const z = new THREE.Vector3(0, 0, 1);
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    q.setFromAxisAngle(z, -a);
    const offsets = h === 0 ? [-0.62, 0.62] : [0];
    for (const off of offsets) {
      const local = new THREE.Vector3(off, mid, DIAL_Z).applyQuaternion(q);
      local.z = DIAL_Z;
      out.push(new THREE.Matrix4().compose(local, q, new THREE.Vector3(1, 1, 1)));
    }
  }
  return out;
}

/* --------------------------------------------------------------- hands -- */

/**
 * Dauphine hand: a lance with a raised centre ridge. The left facets are the
 * lit group, the right facets the shaded group, so the hand always reads as
 * one bright side and one darker side. Base at z = 0.
 */
export function dauphineGeometry(length: number, halfWidth: number, tail: number, ridge = 0.32) {
  const e = 0.0; // facets run down to the edge
  const a = length * 0.13; // widest point
  const T = [0, length, e];
  const WL = [-halfWidth, a, e];
  const WR = [halfWidth, a, e];
  const B = [0, -tail, e];
  const R = [0, a, e + ridge];
  const bottom = (p: number[]) => [p[0], p[1], 0];
  // No side walls: at 0.1 mm they are only ever seen edge-on, where they
  // rasterise as a broken dashed line. The facets meet the flat underside.
  const lit: number[][] = [T, WL, R, B, R, WL, bottom(T), bottom(WR), bottom(B), bottom(T), bottom(B), bottom(WL)];
  const shaded: number[][] = [T, R, WR, B, WR, R];
  return facetedGeometry(lit, shaded);
}

/**
 * Seconds hand: one flat, solid needle that tapers to a fine tip, with its
 * tail running into a round counterweight and a hub. Flat polished top so it
 * reads as a continuous line of gold. Base at z = 0.
 */
export function secondsHandGeometry() {
  const tipY = 15.8;
  const tailY = -3.3;
  const s = new THREE.Shape();
  s.moveTo(0, tipY);
  s.lineTo(0.13, tipY - 0.6);
  s.lineTo(0.2, 0);
  s.lineTo(0.26, tailY);
  s.lineTo(-0.26, tailY);
  s.lineTo(-0.2, 0);
  s.lineTo(-0.13, tipY - 0.6);
  s.lineTo(0, tipY);
  const disc = (y: number, r: number) => {
    const c = new THREE.Shape();
    c.absarc(0, y, r, 0, Math.PI * 2, false);
    return c;
  };
  const opts = { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 40 };
  const parts = [
    new THREE.ExtrudeGeometry(s, opts),
    new THREE.ExtrudeGeometry(disc(tailY, 0.82), opts),
    new THREE.ExtrudeGeometry(disc(0, 0.55), { ...opts, depth: 0.2 }),
  ].map((g) => {
    g.translate(0, 0, 0.03);
    const n = g.toNonIndexed();
    n.deleteAttribute('uv');
    n.clearGroups();
    return n;
  });
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  return merged;
}

export function hubGeometry(radius: number, height: number) {
  const g = new THREE.CylinderGeometry(radius, radius, height, 40);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, height / 2);
  return g;
}

/* --------------------------------------------------------------- strap -- */

/*
 * The strap is one closed loop around an implied wrist. The 12 o'clock side
 * curves gently away from the case, bends tightly round, and ends at the pin
 * buckle on the back. The 6 o'clock side bends round slightly wider, so it
 * lies outside the first, runs through the buckle and keeper, and finishes in
 * a rounded tip. Each side is a swept solid: domed top, painted edges.
 */

export const LEATHER = 0;
export const EDGE_PAINT = 1;

const STRAP = {
  startY: 17.6,
  z: CASE_MID_Z,
  halfThickness: 1.5,
  halfWidthStart: 10.0, // 20 mm at the lugs
  halfWidthEnd: 8.0, // 16 mm at the buckle
  taperLength: 52,
  gentleR: 40,
  gentleLength: 9,
  bendR: 16,
  /** The 6 o'clock side bends wider so its back run sits outside the 12 o'clock side. */
  outerBendR: 16 + 1.7,
  bucklePinY: 3.2, // world Y of the buckle's near bar, on the back of the wrist
  tailTipY: 17, // world Y of the tail's tip
  tipLength: 9,
};

type StrapPath = {
  length: number;
  at: (s: number) => { p: THREE.Vector3; t: THREE.Vector3; n: THREE.Vector3 };
};

/**
 * Integrates a path from curvature. Heading 0 is +Y; positive turns toward -Z.
 * The path starts at the lug bar and is built for the 12 o'clock side.
 */
function strapPath(bendR: number, endLocalY: number): StrapPath {
  const ds = 0.05;
  const turn1 = STRAP.gentleLength / STRAP.gentleR;
  const bendLength = bendR * (Math.PI - turn1);
  const pts: { p: THREE.Vector3; theta: number }[] = [];
  let p = new THREE.Vector3(0, STRAP.startY, STRAP.z);
  let theta = 0;
  let s = 0;
  const curvature = (s: number) => {
    if (s < 2) return 0;
    if (s < 2 + STRAP.gentleLength) return 1 / STRAP.gentleR;
    if (s < 2 + STRAP.gentleLength + bendLength) return 1 / bendR;
    return 0;
  };
  pts.push({ p: p.clone(), theta });
  // Run until the back stretch reaches endLocalY (heading -Y there).
  while (s < 2 + STRAP.gentleLength + bendLength || p.y > endLocalY) {
    const k = curvature(s + ds / 2);
    const mid = theta + (k * ds) / 2;
    p = p.clone().add(new THREE.Vector3(0, Math.cos(mid), -Math.sin(mid)).multiplyScalar(ds));
    theta += k * ds;
    s += ds;
    pts.push({ p: p.clone(), theta });
    if (s > 400) break;
  }
  const length = s;
  return {
    length,
    at: (q: number) => {
      const f = THREE.MathUtils.clamp(q / ds, 0, pts.length - 1);
      const i = Math.min(Math.floor(f), pts.length - 2);
      const w = f - i;
      const a = pts[i];
      const b = pts[i + 1];
      const th = a.theta + (b.theta - a.theta) * w;
      return {
        p: a.p.clone().lerp(b.p, w),
        t: new THREE.Vector3(0, Math.cos(th), -Math.sin(th)),
        n: new THREE.Vector3(0, Math.sin(th), Math.cos(th)),
      };
    },
  };
}

const bucklePath = strapPath(STRAP.bendR, STRAP.bucklePinY + 1.3);
// The tail is built in the 12 o'clock orientation, then turned 180 degrees,
// so its world tip at +tailTipY is local -tailTipY.
const tailPath = strapPath(STRAP.outerBendR, -STRAP.tailTipY);

function strapHalfWidth(s: number, path: StrapPath, roundedTip: boolean) {
  const k = THREE.MathUtils.smoothstep(s, 0, STRAP.taperLength);
  let hw = THREE.MathUtils.lerp(STRAP.halfWidthStart, STRAP.halfWidthEnd, k);
  if (roundedTip) {
    const fromEnd = path.length - s;
    if (fromEnd < STRAP.tipLength) {
      const u = 1 - fromEnd / STRAP.tipLength;
      hw *= Math.sqrt(Math.max(1 - u * u, 0.0004));
    }
  }
  return hw;
}

/** Cross-section strips: domed leather top and bottom, rounded painted edges. */
function strapSection(hw: number): Strip[] {
  const ht = STRAP.halfThickness;
  const re = Math.min(ht * 0.92, hw); // edge radius
  const flat = Math.max(hw - re, 0.0001);
  const dome = (x: number) => 0.22 * (1 - (x / hw) ** 2);
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const x = flat - (2 * flat * i) / n;
    top.push([x, ht + dome(x)]);
    bottom.push([-x, -ht]);
  }
  const arc = (cx: number, from: number, to: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      out.push([cx + re * Math.cos(a), ht * Math.sin(a)]);
    }
    return out;
  };
  // Right edge: from the bottom (-90 deg) up to the top (+90 deg).
  const right = arc(flat, -Math.PI / 2, Math.PI / 2);
  const left = arc(-flat, Math.PI / 2, (3 * Math.PI) / 2);
  // Stitch the edge arcs exactly onto the top and bottom faces.
  right[0] = [flat, -ht];
  right[right.length - 1] = [flat, ht + dome(flat)];
  left[0] = [-flat, ht + dome(-flat)];
  left[left.length - 1] = [-flat, -ht];
  return [
    { group: EDGE_PAINT, points: right },
    { group: LEATHER, points: top },
    { group: EDGE_PAINT, points: left },
    { group: LEATHER, points: bottom },
  ];
}

function strapSide(path: StrapPath, roundedTip: boolean) {
  return sweep({
    rings: Math.ceil(path.length / 0.7),
    frame: (u) => path.at(u * path.length),
    section: (u) => strapSection(strapHalfWidth(u * path.length, path, roundedTip)),
    capGroup: EDGE_PAINT,
    uvScale: 10,
  });
}

const HALF_TURN = new THREE.Matrix4().makeRotationZ(Math.PI);

/**
 * Both strap sides as one geometry (leather and edge paint groups), with the
 * keeper loop folded into the leather group: one mesh, two draw calls.
 */
export function strapGeometry(keeper?: { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }) {
  const buckleSide = strapSide(bucklePath, false);
  const tailSide = strapSide(tailPath, true).applyMatrix4(HALF_TURN);
  const sides = [buckleSide, tailSide];
  if (keeper) {
    const k = keeper.geometry.clone().applyMatrix4(keeper.matrix).toNonIndexed();
    k.clearGroups();
    const n = k.attributes.position.count;
    k.setIndex(Array.from({ length: n }, (_, i) => i));
    k.addGroup(0, n, LEATHER);
    k.computeVertexNormals();
    sides.push(k);
  }
  return mergeByGroup(sides);
}

/** A single stitch: a small flattened capsule along Y. */
export function stitchGeometry() {
  const g = new THREE.CapsuleGeometry(0.15, 0.72, 2, 6);
  g.scale(1, 1, 0.55);
  return g;
}

/** Two rows of stitching on the outer face of both strap sides. */
export function stitchMatrices(): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const X = new THREE.Vector3(1, 0, 0);
  const spacing = 1.45;
  const inset = 1.2;
  const rows = (path: StrapPath, roundedTip: boolean, turn: boolean) => {
    const end = path.length - (roundedTip ? STRAP.tipLength + 1 : 1.5);
    for (let s = 2.4; s < end; s += spacing) {
      const { p, t, n } = path.at(s);
      const hw = strapHalfWidth(s, path, roundedTip);
      for (const side of [-1, 1]) {
        const x = side * (hw - inset);
        const lift = STRAP.halfThickness + 0.22 * (1 - (x / hw) ** 2) - 0.03;
        const m = new THREE.Matrix4()
          .makeBasis(X, t, n)
          .setPosition(p.clone().addScaledVector(X, x).addScaledVector(n, lift));
        out.push(turn ? m.premultiply(HALF_TURN) : m);
      }
    }
  };
  rows(bucklePath, false, false);
  rows(tailPath, true, true);
  return out;
}

/** Position, along-strap direction and outward normal on the back stretch. */
function backFrame(worldY: number) {
  const s = bucklePath.length - (bucklePath.at(bucklePath.length).p.y - worldY);
  const f = bucklePath.at(Math.min(s, bucklePath.length));
  // Extend straight past the end of the 12 o'clock side if needed.
  const p = f.p.clone();
  p.y = worldY;
  return { p, t: f.t, n: f.n };
}

/** Distance between the two strap sides' centre lines on the back stretch. */
const TAIL_OFFSET = (STRAP.outerBendR - STRAP.bendR) * (1 + Math.cos(STRAP.gentleLength / STRAP.gentleR));

/** Keeper loop around both strap sides, behind the buckle. */
export function keeperGeometryAndMatrix() {
  const ht = STRAP.halfThickness;
  const hw = STRAP.halfWidthEnd;
  const innerW = hw + 0.3;
  const innerH = (2 * ht + TAIL_OFFSET + 0.4) / 2;
  const wall = 0.9;
  const rr = (w: number, h: number, r: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w + r, -h);
    sh.lineTo(w - r, -h);
    sh.quadraticCurveTo(w, -h, w, -h + r);
    sh.lineTo(w, h - r);
    sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(-w + r, h);
    sh.quadraticCurveTo(-w, h, -w, h - r);
    sh.lineTo(-w, -h + r);
    sh.quadraticCurveTo(-w, -h, -w + r, -h);
    return sh;
  };
  const shape = rr(innerW + wall, innerH + wall, 1.6);
  const hole = rr(innerW, innerH, 1.0);
  shape.holes.push(hole as unknown as THREE.Path);
  const depth = 5;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.25,
    bevelSegments: 2,
  });
  g.translate(0, 0, -depth / 2);
  const { p, n } = backFrame(STRAP.bucklePinY + 7.5);
  const X = new THREE.Vector3(1, 0, 0);
  const centre = p.clone().addScaledVector(n, TAIL_OFFSET / 2);
  const m = new THREE.Matrix4().makeBasis(X, n, X.clone().cross(n)).setPosition(centre);
  return { geometry: g, matrix: m };
}

/** Pin buckle: a rounded frame the tail passes through, and its tongue. */
export function buckleGeometries() {
  const hw = STRAP.halfWidthEnd;
  const rr = (w: number, h: number, r: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w + r, -h);
    sh.lineTo(w - r, -h);
    sh.quadraticCurveTo(w, -h, w, -h + r);
    sh.lineTo(w, h - r);
    sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(-w + r, h);
    sh.quadraticCurveTo(-w, h, -w, h - r);
    sh.lineTo(-w, -h + r);
    sh.quadraticCurveTo(-w, -h, -w + r, -h);
    return sh;
  };
  const frameLen = 6.6;
  const outer = rr(hw + 1.7, frameLen, 2.6);
  outer.holes.push(rr(hw + 0.4, frameLen - 1.3, 1.4) as unknown as THREE.Path);
  const thick = 1.0;
  const frame = new THREE.ExtrudeGeometry(outer, {
    depth: thick,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.45,
    bevelSegments: 4,
  });
  frame.translate(0, 0, -thick / 2);

  const tongue = new THREE.CylinderGeometry(0.42, 0.55, frameLen * 2 - 0.4, 16);
  tongue.scale(1, 1, 0.75);

  const { p, t, n } = backFrame(STRAP.bucklePinY - frameLen + 0.7);
  const X = new THREE.Vector3(1, 0, 0);
  const tailMid = p.clone().addScaledVector(n, TAIL_OFFSET);
  const frameMatrix = new THREE.Matrix4()
    .makeBasis(X, t, X.clone().cross(t))
    .setPosition(tailMid);
  const tongueMatrix = new THREE.Matrix4()
    .makeBasis(X, t, X.clone().cross(t))
    .setPosition(tailMid.clone().addScaledVector(n, STRAP.halfThickness + 0.45));
  return { frame, frameMatrix, tongue, tongueMatrix };
}

/* ------------------------------------------------------------ bracelet -- */

/*
 * Steel bracelet: three-piece rows of real links. Brushed outer links and
 * polished centre links (staggered by half a link, like a real bracelet),
 * laid along the same wrist loop as the strap, tapering 20 to 16 mm, closed
 * by a folding clasp at the back. Two InstancedMeshes.
 */


const LINK = { pitch: 4.0, length: 3.95, outerW: 6.0, centreW: 7.4, sideGap: 0.12 };

/**
 * Outer link: a side profile with a gently domed top and rounded ends,
 * extruded across the link's width with a soft bevel. Long axis along Y,
 * thickness along Z, centred on the origin.
 */
function outerLinkGeometry() {
  const l = LINK.length / 2;
  const h = 1.05; // half thickness at the ends
  const dome = 0.35;
  const r = 0.55;
  const s = new THREE.Shape();
  s.moveTo(-l + r, -h);
  s.lineTo(l - r, -h);
  s.quadraticCurveTo(l, -h, l, -h + r);
  s.lineTo(l, h - r);
  s.quadraticCurveTo(l, h, l - r, h);
  s.quadraticCurveTo(0, h + dome * 2, -l + r, h); // domed top
  s.quadraticCurveTo(-l, h, -l, h - r);
  s.lineTo(-l, -h + r);
  s.quadraticCurveTo(-l, -h, -l + r, -h);
  const width = LINK.outerW;
  const bevel = 0.28;
  const g = new THREE.ExtrudeGeometry(s, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -width / 2 + bevel);
  // shape x -> Y (length), shape y -> Z (thickness), depth -> X (width)
  g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  g.computeVertexNormals();
  return g;
}

/**
 * Centre link: a flat top with broad 45-degree polished chamfers along both
 * long sides, extruded along the link's length with a small bevel.
 */
function centreLinkGeometry() {
  const w = LINK.centreW / 2;
  const t = 2.5;
  const c = 0.75; // chamfer
  const s = new THREE.Shape();
  s.moveTo(-w, -t / 2);
  s.lineTo(w, -t / 2);
  s.lineTo(w, t / 2 - c);
  s.lineTo(w - c, t / 2);
  s.lineTo(-w + c, t / 2);
  s.lineTo(-w, t / 2 - c);
  s.lineTo(-w, -t / 2);
  const bevel = 0.14;
  const g = new THREE.ExtrudeGeometry(s, {
    depth: LINK.length - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  g.translate(0, 0, -LINK.length / 2 + bevel);
  // shape x -> X (width), shape y -> Z (thickness), depth -> -Y (length)
  g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  g.computeVertexNormals();
  return g;
}

export function braceletGeometries() {
  return { outer: outerLinkGeometry(), centre: centreLinkGeometry() };
}

/** Instance matrices for both bracelet halves and the clasp. */
export function braceletMatrices() {
  const path = strapPath(STRAP.bendR, 0); // each half ends at the back centre
  const X = new THREE.Vector3(1, 0, 0);
  const outer: THREE.Matrix4[] = [];
  const centre: THREE.Matrix4[] = [];
  const claspHalf = 9;
  const end = path.length - claspHalf - LINK.pitch / 2;
  const place = (s: number, x: number, scaleX: number, lift = 0) => {
    const { p, t, n } = path.at(s);
    return new THREE.Matrix4()
      .makeBasis(X, t, n)
      .multiply(new THREE.Matrix4().makeScale(scaleX, 1, 1))
      .setPosition(p.clone().addScaledVector(X, x).addScaledVector(n, lift));
  };
  for (const half of [0, 1]) {
    const add = (list: THREE.Matrix4[], m: THREE.Matrix4) => list.push(half ? m.premultiply(HALF_TURN) : m);
    for (let s = 1.4; s < end; s += LINK.pitch) {
      const hw = strapHalfWidth(s, path, false);
      const wo = 0.3 * 2 * hw;
      for (const side of [-1, 1]) add(outer, place(s, side * (hw - wo / 2), wo / LINK.outerW));
    }
    for (let s = 1.4 + LINK.pitch / 2; s < end; s += LINK.pitch) {
      const hw = strapHalfWidth(s, path, false);
      const wc = 2 * hw - 2 * 0.3 * 2 * hw - 2 * LINK.sideGap;
      add(centre, place(s, 0, wc / LINK.centreW, 0.1));
    }
  }
  // Folding clasp: one long polished plate across the full width at the back.
  const hwEnd = strapHalfWidth(path.length, path, false);
  const clasp = place(path.length, 0, (2 * hwEnd) / LINK.centreW, 0.45);
  clasp.multiply(new THREE.Matrix4().makeScale(1, (claspHalf * 2) / LINK.length, 1));
  centre.push(clasp);
  return { outer, centre };
}

/** Furthest extent of the strap from the dial centre along Y, in mm. */
export const WATCH_HALF_HEIGHT_MM = (() => {
  let max = 0;
  for (const path of [bucklePath, tailPath]) {
    for (let s = 0; s < path.length; s += 0.5) max = Math.max(max, Math.abs(path.at(s).p.y));
  }
  return max + STRAP.halfThickness;
})();
