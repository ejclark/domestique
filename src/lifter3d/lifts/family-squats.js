/** Squats and lunges for the 3D lifter: words and shapes they share. Angles in degrees, metres on the floor, k 0 standing and 1 at the bottom. */
import { add, mix, clamp, smooth, rad, deg, way, swung, limb, openHand, flat, onBall, legTo, hipsAt, facing, sign, SIDES } from './kit.js';

/** A line drawn smoothly through [k, value] points: slopes shared between neighbours, never past the points at a peak. Values may be numbers or lists. */
export function through(points) {
  const K = points.map((p) => p[0]), many = Array.isArray(points[0][1]), V = points.map((p) => (many ? p[1] : [p[1]])), n = K.length;
  const cut = (i, a) => (V[i + 1][a] - V[i][a]) / (K[i + 1] - K[i]);
  const slope = V.map((v, i) => v.map((_, a) => { if (i === 0) return cut(0, a); if (i === n - 1) return cut(n - 2, a); const [p, q] = [cut(i - 1, a), cut(i, a)]; return p * q <= 0 ? 0 : (2 * p * q) / (p + q); }));
  return (k) => {
    const x = clamp(k, K[0], K[n - 1]); let i = 0; while (i < n - 2 && x > K[i + 1]) i++;
    const h = K[i + 1] - K[i], t = (x - K[i]) / h, t2 = t * t, t3 = t2 * t;
    const out = V[i].map((v, a) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * slope[i][a] + (3 * t2 - 2 * t3) * V[i + 1][a] + (t3 - t2) * h * slope[i + 1][a]);
    return many ? out : out[0];
  };
}
/** 0 at both ends of the way, 1 in the middle. */
export const hump = (k) => 4 * clamp(k) * (1 - clamp(k));
/** Easing onto straight legs: a knee turns fastest just before it is straight, so the last bit up is taken slower, or it snaps shut. */
export const gently = (k, over = 0.09) => (k * k * (1 + over)) / (k + over);
/** How far the joints have bent when the hips have come k of the way down: they fold fast near the top and slower near level, as a leg's height goes with the cosine. */
export const folded = (k, from = 14, to = 88) => { const [a, b] = [Math.cos(rad(from)), Math.cos(rad(to))]; return (deg(Math.acos(mix(a, b, clamp(k)))) - from) / (to - from); };
/** The trunk from its lean: the low back stays long, the head comes only part of the way so the eyes stay ahead. */
export const trunk = (lean, { low = 2, high = -1, look = 0.55 } = {}) => ({ pelvis: facing(-(lean + low)), chest: facing(-(lean + high)), head: facing(-lean * look) });

/** A dumbbell hanging in a long arm beside the hip, palm in. swing: degrees forward of straight down. */
export const hangs = (s, { swing = 0, wide = 9, soft = 7, toe = 3 } = {}) => limb(swung(s, swing - soft * 0.55, wide + 1), swung(s, swing + soft * 0.45, wide - 3), { handle: way(s, -Math.cos(rad(toe)), 0, Math.sin(rad(toe))) });
export { add, mix, clamp, smooth, rad, deg, way, swung, limb, openHand, flat, onBall, legTo, hipsAt, facing, sign, SIDES };
