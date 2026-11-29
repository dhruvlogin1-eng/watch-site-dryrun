import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

/** Slightly domed sapphire crystal with a real thickness for refraction. */
export function crystalGeometry() {
  const R = 16.95;
  const pts: THREE.Vector2[] = [];
  const steps = 24;
  // Underside, from the centre outward.
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * (R - 0.1);
    pts.push(new THREE.Vector2(r, 3.55 + 0.4 * (1 - (r / R) ** 2)));
  }
  // Edge.
  pts.push(new THREE.Vector2(R, 3.6), new THREE.Vector2(R, 4.05));
  // Dome, from the edge back to the centre.
  for (let i = 1; i <= steps; i++) {
    const r = R * (1 - i / steps);
    pts.push(new THREE.Vector2(r, 4.05 + 0.55 * (1 - (r / R) ** 2)));
  }
  return lathe(pts, 128);
}

/** Stepped, brushed case back. */
export function caseBackGeometry() {
  return lathe(
    roundedProfile([
      [0, -5.7],
      [11.5, -5.7, 0.2],
      [12.0, -5.45, 0.15],
      [15.4, -5.45, 0.3],
      [16.7, -5.15, 0.5],
      [18.3, -4.55, 0.5],
      [18.9, -3.9, 0.2],
      [0, -3.9],
    ]),
  );
}

/**
 * One lug. Drawn in plan view so it tapers toward a rounded tip, extruded
 * through its thickness with a bevel on every edge, then bent so the tip
 * drops toward the strap.
 */
export function lugGeometry() {
  const rootY = 14.5;
  const shoulderY = 18.0;
  const tipCentreY = 23.6;
  const rootHalfW = 1.5;
  const tipHalfW = 1.12;
  const step = 0.25;

  const halfWidthAt = (y: number) =>
    y <= shoulderY
      ? rootHalfW
      : THREE.MathUtils.lerp(rootHalfW, tipHalfW, (y - shoulderY) / (tipCentreY - shoulderY));

  // Outline, counter-clockwise: right side up, rounded tip, left side down.
  const pts: THREE.Vector2[] = [];
  for (let y = rootY; y < tipCentreY; y += step) pts.push(new THREE.Vector2(halfWidthAt(y), y));
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    pts.push(new THREE.Vector2(Math.cos(a) * tipHalfW, tipCentreY + Math.sin(a) * tipHalfW));
  }
  for (let y = tipCentreY - step; y >= rootY; y -= step) pts.push(new THREE.Vector2(-halfWidthAt(y), y));

  const bevel = 0.4;
  const thickness = 5.0 - bevel * 2;
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: 0.32,
    bevelSegments: 4,
  });
  // Bottom of the lug at z = -3.15, top at z = 1.85.
  g.translate(0, 0, -3.15 + bevel);

  // Bend: past the shoulder the lug thins and its tip drops toward the strap.
  const tipY = tipCentreY + tipHalfW;
  const zc = -0.65;
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const u = THREE.MathUtils.clamp((y - shoulderY) / (tipY - shoulderY), 0, 1);
    const z = pos.getZ(i);
    const thin = 1 - 0.32 * u ** 1.5;
    pos.setZ(i, zc + (z - zc) * thin - 0.9 * u * u);
  }
  g.computeVertexNormals();
  return g;
}

/** Centre x of each lug: strap is 20 mm between the lugs. */
export const LUG_X = 11.55;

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

/** Applied hour marker: a bevelled bar, base at z = 0, long axis along Y. */
export function markerGeometry(width: number, length: number) {
  const w = width / 2 - 0.1;
  const l = length / 2 - 0.1;
  const r = Math.min(0.12, w * 0.5);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -l);
  s.lineTo(w - r, -l);
  s.quadraticCurveTo(w, -l, w, -l + r);
  s.lineTo(w, l - r);
  s.quadraticCurveTo(w, l, w - r, l);
  s.lineTo(-w + r, l);
  s.quadraticCurveTo(-w, l, -w, l - r);
  s.lineTo(-w, -l + r);
  s.quadraticCurveTo(-w, -l, -w + r, -l);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    curveSegments: 3,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  g.translate(0, 0, 0.12);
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
 * Dauphine hand: a lance with a raised centre ridge, so each half has two
 * facets that catch the light differently. Base at z = 0.
 */
export function dauphineGeometry(length: number, halfWidth: number, tail: number) {
  const e = 0.1; // edge thickness
  const h = 0.22; // ridge height above the edge
  const a = length * 0.14; // widest point
  const T = [0, length, e];
  const WL = [-halfWidth, a, e];
  const WR = [halfWidth, a, e];
  const B = [0, -tail, e];
  const R = [0, a, e + h];
  const bottom = (p: number[]) => [p[0], p[1], 0];
  const tris: number[][] = [
    // Top facets.
    T, WL, R,
    T, R, WR,
    B, R, WL,
    B, WR, R,
    // Underside.
    T, WR, B,
    T, B, WL,
  ];
  // Side walls along the outline T -> WL -> B -> WR -> T (counter-clockwise).
  const outline = [T, WL, B, WR, T];
  for (let i = 0; i < 4; i++) {
    const P = outline[i];
    const Q = outline[i + 1];
    tris.push(bottom(P), bottom(Q), Q, bottom(P), Q, P);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** Thin sweeping seconds hand with a round counterweight. Base at z = 0. */
export function secondsHandGeometry() {
  const needle = new THREE.BoxGeometry(0.16, 19.6, 0.12);
  needle.translate(0, 15.6 - 9.8, 0.06);
  const weight = new THREE.CylinderGeometry(0.75, 0.75, 0.12, 40);
  weight.rotateX(Math.PI / 2);
  weight.translate(0, -3.1, 0.06);
  const hub = new THREE.CylinderGeometry(0.55, 0.55, 0.3, 32);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, 0.15);
  const merged = mergeGeometries([
    needle.toNonIndexed(),
    weight.toNonIndexed(),
    hub.toNonIndexed(),
  ]);
  merged.computeVertexNormals();
  return merged;
}

export function hubGeometry(radius: number, height: number) {
  const g = new THREE.CylinderGeometry(radius, radius, height, 40);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, height / 2);
  return g;
}

/* ------------------------------------------------------------ movement -- */

export function plateGeometry(radius: number, height: number) {
  const g = new THREE.CylinderGeometry(radius, radius, height, 96);
  g.rotateX(Math.PI / 2);
  return g;
}

/* --------------------------------------------------------------- strap -- */

/*
 * The strap leaves the lugs and wraps back around an implied wrist. One strap
 * is swept along that path with a rounded-rectangle cross-section; the other
 * is the same strap turned 180 degrees about the dial axis.
 */
const STRAP = {
  startY: 17.6,
  straight: 6.4,
  bendR: 17,
  bendAngle: THREE.MathUtils.degToRad(195),
  halfThickness: 1.6,
  corner: 0.9,
  halfWidthStart: 9.8,
  halfWidthEnd: 8.4,
  z: CASE_MID_Z,
};

const strapLength = STRAP.straight + STRAP.bendR * STRAP.bendAngle;

/** Point, tangent and outward normal on the strap path at arc length s. */
function strapFrame(s: number) {
  const { startY, straight, bendR, z } = STRAP;
  if (s <= straight) {
    return {
      p: new THREE.Vector3(0, startY + s, z),
      t: new THREE.Vector3(0, 1, 0),
      n: new THREE.Vector3(0, 0, 1),
    };
  }
  const phi = (s - straight) / bendR;
  return {
    p: new THREE.Vector3(
      0,
      startY + straight + bendR * Math.sin(phi),
      z - bendR + bendR * Math.cos(phi),
    ),
    t: new THREE.Vector3(0, Math.cos(phi), -Math.sin(phi)),
    n: new THREE.Vector3(0, Math.sin(phi), Math.cos(phi)),
  };
}

function strapHalfWidth(s: number) {
  const k = THREE.MathUtils.smoothstep(s / strapLength, 0, 1);
  return THREE.MathUtils.lerp(STRAP.halfWidthStart, STRAP.halfWidthEnd, k);
}

/** Rounded-rectangle cross-section, counter-clockwise in (x, normal). */
function strapSection(hw: number): [number, number][] {
  const { halfThickness: ht, corner: cr } = STRAP;
  const steps = 5;
  const centres: [number, number, number][] = [
    [hw - cr, ht - cr, 0],
    [-(hw - cr), ht - cr, 90],
    [-(hw - cr), -(ht - cr), 180],
    [hw - cr, -(ht - cr), 270],
  ];
  const pts: [number, number][] = [];
  for (const [cx, cy, a0] of centres) {
    for (let k = 0; k <= steps; k++) {
      const a = THREE.MathUtils.degToRad(a0 + (90 * k) / steps);
      pts.push([cx + cr * Math.cos(a), cy + cr * Math.sin(a)]);
    }
  }
  return pts;
}

function singleStrapGeometry() {
  const rings = 110;
  const X = new THREE.Vector3(1, 0, 0);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let ringSize = 0;

  for (let i = 0; i <= rings; i++) {
    const s = (i / rings) * strapLength;
    const { p, n } = strapFrame(s);
    const section = strapSection(strapHalfWidth(s));
    section.push(section[0]); // seam
    ringSize = section.length;
    section.forEach(([x, y], j) => {
      const v = p.clone().addScaledVector(X, x).addScaledVector(n, y);
      positions.push(v.x, v.y, v.z);
      uvs.push((j / (ringSize - 1)) * 4.5, s / 10);
    });
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < ringSize - 1; j++) {
      const a = i * ringSize + j;
      const b = (i + 1) * ringSize + j;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }

  // End caps (flat, fan-triangulated).
  const cap = (s: number, facingForward: boolean) => {
    const { p, n } = strapFrame(s);
    const section = strapSection(strapHalfWidth(s));
    const centre = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    uvs.push(0.5, 0.5);
    section.forEach(([x, y]) => {
      const v = p.clone().addScaledVector(X, x).addScaledVector(n, y);
      positions.push(v.x, v.y, v.z);
      uvs.push(0.5 + x / 20, 0.5 + y / 20);
    });
    for (let j = 0; j < section.length; j++) {
      const a = centre + 1 + j;
      const b = centre + 1 + ((j + 1) % section.length);
      if (facingForward) indices.push(centre, b, a);
      else indices.push(centre, a, b);
    }
  };
  cap(0, false);
  cap(strapLength, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const HALF_TURN = new THREE.Matrix4().makeRotationZ(Math.PI);

/** Both straps (12 o'clock and 6 o'clock) as one geometry: one draw call. */
export function strapGeometry() {
  const top = singleStrapGeometry();
  const bottom = top.clone().applyMatrix4(HALF_TURN);
  return mergeGeometries([top, bottom])!;
}

/** A single stitch: a small flattened capsule along Y. */
export function stitchGeometry() {
  const g = new THREE.CapsuleGeometry(0.16, 0.75, 2, 6);
  g.scale(1, 1, 0.55);
  return g;
}

/** Matrices for two rows of stitching on the top face of both straps. */
export function stitchMatrices(): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const X = new THREE.Vector3(1, 0, 0);
  const spacing = 1.45;
  const inset = 1.25;
  const m = new THREE.Matrix4();
  for (let s = 2.4; s < strapLength - 1.2; s += spacing) {
    const { p, t, n } = strapFrame(s);
    const hw = strapHalfWidth(s);
    for (const side of [-1, 1]) {
      const pos = p
        .clone()
        .addScaledVector(X, side * (hw - inset))
        .addScaledVector(n, STRAP.halfThickness - 0.03);
      m.makeBasis(X, t, n).setPosition(pos);
      out.push(m.clone());
      out.push(m.clone().premultiply(HALF_TURN));
    }
  }
  return out;
}

/** Lowest point of the watch (the outer curve of the 6 o'clock strap), in mm. */
export const WATCH_HALF_HEIGHT_MM =
  STRAP.startY + STRAP.straight + STRAP.bendR + STRAP.halfThickness;
