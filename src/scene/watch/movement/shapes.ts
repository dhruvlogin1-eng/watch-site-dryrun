import * as THREE from 'three';

/*
 * 2D outlines for the movement, in millimetres. Everything is a THREE.Shape
 * that gets extruded thin.
 */

const polar = (r: number, a: number) => new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);

type GearOptions = {
  teeth: number;
  module: number;
  /** Number of spokes; 0 for a solid disc (pinions). */
  spokes?: number;
  hubRadius?: number;
  rimWidth?: number;
  /** Pinion leaves are rounder and stubbier than wheel teeth. */
  pinion?: boolean;
};

/** Pitch radius of a gear. */
export const pitchRadius = (teeth: number, module: number) => (module * teeth) / 2;

/**
 * A gear with real teeth: straight flanks that narrow toward a rounded tip,
 * rounded roots, and optional spokes cut out between rim and hub.
 * Tooth 0 is centred on angle 0.
 */
export function gearShape({ teeth, module: m, spokes = 0, hubRadius = 0.6, rimWidth = 0.45, pinion = false }: GearOptions) {
  const r = pitchRadius(teeth, m);
  const ra = r + m * (pinion ? 0.75 : 0.95);
  const rf = r - m * 1.25;
  const pitch = (Math.PI * 2) / teeth;
  const halfRoot = pitch * (pinion ? 0.3 : 0.28);
  const halfPitchLine = pitch * (pinion ? 0.24 : 0.22);
  const halfTip = pitch * (pinion ? 0.15 : 0.1);

  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * pitch;
    pts.push(polar(rf, a - halfRoot));
    pts.push(polar(r, a - halfPitchLine));
    pts.push(polar(ra - m * 0.12, a - halfTip));
    pts.push(polar(ra, a));
    pts.push(polar(ra - m * 0.12, a + halfTip));
    pts.push(polar(r, a + halfPitchLine));
    pts.push(polar(rf, a + halfRoot));
    // Rounded root between this tooth and the next.
    pts.push(polar(rf - m * 0.12, a + pitch / 2));
  }
  const shape = new THREE.Shape(pts);

  if (spokes > 0) {
    const rIn = rf - rimWidth;
    const spokeHalfWidth = 0.22;
    for (let k = 0; k < spokes; k++) {
      const a0 = (k / spokes) * Math.PI * 2 + Math.PI / spokes;
      const a1 = ((k + 1) / spokes) * Math.PI * 2 + Math.PI / spokes;
      const dIn = spokeHalfWidth / rIn;
      const dHub = spokeHalfWidth / (hubRadius + 0.25);
      const hole = new THREE.Path();
      hole.moveTo(...polar(rIn, a0 + dIn).toArray());
      hole.absarc(0, 0, rIn, a0 + dIn, a1 - dIn, false);
      hole.lineTo(...polar(hubRadius + 0.25, a1 - dHub).toArray());
      hole.absarc(0, 0, hubRadius + 0.25, a1 - dHub, a0 + dHub, true);
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  return shape;
}

/**
 * Escape wheel: 15 hooked club teeth leaning in the direction of travel,
 * with spokes.
 */
export function escapeWheelShape(teeth = 15, rootR = 1.85, tipR = 2.45) {
  const pitch = (Math.PI * 2) / teeth;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * pitch;
    pts.push(polar(rootR, a));
    pts.push(polar(rootR + 0.25, a + pitch * 0.1));
    pts.push(polar(tipR - 0.05, a + pitch * 0.3));
    pts.push(polar(tipR, a + pitch * 0.36));
    pts.push(polar(tipR - 0.12, a + pitch * 0.46));
    pts.push(polar(rootR + 0.35, a + pitch * 0.62));
    pts.push(polar(rootR, a + pitch * 0.9));
  }
  const shape = new THREE.Shape(pts);
  const spokes = 4;
  const rIn = rootR - 0.35;
  for (let k = 0; k < spokes; k++) {
    const a0 = (k / spokes) * Math.PI * 2 + 0.25;
    const a1 = ((k + 1) / spokes) * Math.PI * 2 - 0.25;
    const hole = new THREE.Path();
    hole.moveTo(...polar(rIn, a0).toArray());
    hole.absarc(0, 0, rIn, a0, a1, false);
    hole.lineTo(...polar(0.65, a1 - 0.15).toArray());
    hole.absarc(0, 0, 0.65, a1 - 0.15, a0 + 0.15, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  return shape;
}

/** Balance wheel: a rim with three arms. */
export function balanceShape(outerR = 4.3, rimWidth = 0.5, arms = 3) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const rIn = outerR - rimWidth;
  const armHalf = 0.3;
  for (let k = 0; k < arms; k++) {
    const a0 = (k / arms) * Math.PI * 2 + Math.PI / 2;
    const a1 = ((k + 1) / arms) * Math.PI * 2 + Math.PI / 2;
    const hole = new THREE.Path();
    hole.moveTo(...polar(rIn, a0 + armHalf / rIn).toArray());
    hole.absarc(0, 0, rIn, a0 + armHalf / rIn, a1 - armHalf / rIn, false);
    hole.lineTo(...polar(0.9, a1 - armHalf / 0.9).toArray());
    hole.absarc(0, 0, 0.9, a1 - armHalf / 0.9, a0 + armHalf / 0.9, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  return shape;
}

/**
 * A band of constant width along a polyline, with mitred joints and round
 * end caps: the outline of a bridge arm.
 */
export function bandShape(path: THREE.Vector2[], halfWidth: number, capSteps = 10) {
  const n = path.length;
  const dir = (i: number) => path[i + 1].clone().sub(path[i]).normalize();
  const normal = (d: THREE.Vector2) => new THREE.Vector2(-d.y, d.x);
  const offset = (i: number, side: 1 | -1) => {
    if (i === 0) return path[0].clone().addScaledVector(normal(dir(0)), halfWidth * side);
    if (i === n - 1) return path[n - 1].clone().addScaledVector(normal(dir(n - 2)), halfWidth * side);
    const n0 = normal(dir(i - 1));
    const n1 = normal(dir(i));
    const m = n0.clone().add(n1).normalize();
    const len = halfWidth / Math.max(m.dot(n1), 0.35);
    return path[i].clone().addScaledVector(m, len * side);
  };
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    left.push(offset(i, 1));
    right.push(offset(i, -1));
  }
  const pts: THREE.Vector2[] = [...right];
  // End cap.
  const endA = Math.atan2(dir(n - 2).y, dir(n - 2).x);
  for (let k = 1; k < capSteps; k++) pts.push(path[n - 1].clone().add(polar(halfWidth, endA - Math.PI / 2 + (Math.PI * k) / capSteps)));
  pts.push(...left.reverse());
  // Start cap.
  const startA = Math.atan2(dir(0).y, dir(0).x);
  for (let k = 1; k < capSteps; k++) pts.push(path[0].clone().add(polar(halfWidth, startA + Math.PI / 2 + (Math.PI * k) / capSteps)));
  return new THREE.Shape(pts);
}

/** A round pad: used where a bridge carries a pivot or is screwed down. */
export function discShape(cx: number, cy: number, r: number) {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, false);
  return s;
}

/** Slotted screw head as two halves either side of the slot. */
export function screwHalves(r = 0.62, slot = 0.11) {
  const d = Math.asin(slot / r);
  const left = new THREE.Shape();
  left.absarc(0, 0, r, Math.PI / 2 + d, (3 * Math.PI) / 2 - d, false);
  left.closePath();
  const right = new THREE.Shape();
  right.absarc(0, 0, r, -Math.PI / 2 + d, Math.PI / 2 - d, false);
  right.closePath();
  return [left, right];
}

/** Pallet fork: a lever toward the balance with forked horns, and two pallet arms. */
export function palletForkShapes(leverLength: number) {
  const lever = bandShape([new THREE.Vector2(0, 0), new THREE.Vector2(leverLength - 0.6, 0)], 0.24);
  const hornA = bandShape([new THREE.Vector2(leverLength - 0.7, 0.05), new THREE.Vector2(leverLength, 0.42)], 0.16, 6);
  const hornB = bandShape([new THREE.Vector2(leverLength - 0.7, -0.05), new THREE.Vector2(leverLength, -0.42)], 0.16, 6);
  const arms = bandShape(
    [new THREE.Vector2(-1.05, 1.75), new THREE.Vector2(-0.15, 0.25), new THREE.Vector2(-0.15, -0.25), new THREE.Vector2(-1.05, -1.75)],
    0.22,
    6,
  );
  const hub = discShape(0, 0, 0.42);
  return [lever, hornA, hornB, arms, hub];
}
