/**
 * What every standing hinge shares: the hips travel back over the heels on nearly still knees, the trunk tips as one
 * piece, and the arms hang from the shoulders like ropes with the weight kept just off the front of the legs.
 */
import { solve } from '../rig.js';
import { skinOf } from './skin.js';
import { add, sub, mul, dot, len, turn, openHand, onBall, mix, clamp, smooth, rad, unit, SIDES, sign, facing, reachTo, legTo, flat, hipsAt, hipOver, BODY, SOLE } from './kit.js';

export { SIDES, sign, facing, mix, clamp, smooth, rad, add, sub, mul, unit, legTo, flat, onBall, hipsAt, hipOver, BODY, SOLE };

/** Joint angles of a hinge k of the way down, degrees. The knees unlock and the hips go back first, the trunk tips after; on the way up that same order has the chest leading and the hips coming through last. */
export function fold(k, { top = {}, low = {}, late = 1.12 } = {}) {
  const a = { shin: 5, knee: 14, lean: 2, ...top }, b = { shin: 1, knee: 26, lean: 71, ...low }, h = clamp(k), hips = h + 0.07 * Math.sin(Math.PI * h), knees = mix(h, Math.sin((Math.PI / 2) * h), 0.8);
  const shin = mix(a.shin, b.shin, hips), knee = mix(a.knee, b.knee, knees), lean = mix(a.lean, b.lean, h ** late);
  return { shin, knee, thigh: knee - shin, lean };
}
/** The front of a leg seen from the side: x (he faces -x) of the thigh's or shin's middle line at a height, less how thick the leg is there. */
export function shinsFront(y, hip, ankle, shin, { thick = [0.074, 0.062, 0.05] } = {}) {
  const knee = [ankle[0] - Math.sin(rad(shin)) * BODY.shin, ankle[1] + Math.cos(rad(shin)) * BODY.shin];
  const u = (y - knee[1]) / (hip[1] - knee[1]), d = (y - ankle[1]) / (knee[1] - ankle[1]);
  const high = mix(knee[0], hip[0], clamp(u, 0, 1.2)) - mix(thick[1], thick[0], smooth(0, 0.7, u)), low = mix(ankle[0], knee[0], clamp(d, 0, 1)) - mix(thick[2], thick[1], smooth(0.55, 1, d));
  return mix(low, high, smooth(-0.1, 0.1, y - knee[1]));
}
/**
 * An arm hanging from its shoulder with the weight against the leg: `front(y)` is where the leg's front is, `clear` how far the
 * handle stays off it, `out` how far the hand is from the middle, `slack` how much the arm gives off dead straight.
 */
export function rope(s, front, { clear = 0.08, out = 0.17, slack = 0.0022, pole = [0.75, 0, 0.6], handle = [0.3, 0, 1] } = {}) {
  const o = sign(s), HAND = 0.093, PALM = 0.031;
  const wrist = (S, a) => {
    const long = a.l1 + a.l2 - slack; let y = S[1] - long, x = S[0];
    // the hand carries on from the arm and its palm faces the leg, so the wrist sits up and in front of the handle
    for (let n = 0; n < 30; n++) {
      const d = unit([x - S[0], y - S[1], 0]), palm = [-d[1], d[0]];
      x = mix(x, front(y + d[1] * HAND + palm[1] * PALM) - clear - d[0] * HAND - palm[0] * PALM, 0.7);
      const side = o * out - S[2]; y = S[1] - Math.sqrt(Math.max(long * long - (x - S[0]) ** 2 - side * side, 0.04));
    }
    return [x, y, o * out];
  };
  return reachTo(wrist, [pole[0], pole[1], o * pole[2]], { handle: [handle[0], handle[1], o * handle[2]] });
}

/** How far a point is from a dumbbell and the hand on it: under 0 it is inside. */
export function offBell(p, { at, axis }, r = 0.082) {
  const v = sub(p, at), n = unit(axis), a = Math.abs(dot(v, n)), h = len(sub(v, mul(n, dot(v, n))));
  const drum = (from, to, R) => { const x = h - R, y = Math.max(from - a, a - to); return x > 0 || y > 0 ? Math.hypot(Math.max(x, 0), Math.max(y, 0)) : Math.max(x, y); };
  return Math.min(drum(0.067, 0.142, r), drum(0, 0.05, 0.036)); // the middle is the fist round the handle
}
/** How far a point is from the held part of an EZ bar, fists and all. */
export const offBar = (p, { at, axis }) => { const v = sub(p, at), n = unit(axis), a = dot(v, n); return Math.abs(a) < 0.4 ? len(sub(v, mul(n, a))) - 0.036 : 1; };

const found = new WeakMap();
/**
 * How far in front of the leg's middle line the weight has to hang to slide `gap` metres off this body's own skin, for every
 * moment of the rep. Worked out once a body: pose(k, clear) is the lift with that much room, far(point, solved) how far skin is from the weight.
 */
export function hug(body, id, pose, far, { gap = 0.008, bones = /leg/, steps = 10 } = {}) {
  if (!found.has(body)) found.set(body, {});
  const mine = found.get(body);
  if (!mine[id]) {
    const skin = skinOf(body, bones, { every: 3 }), at = (k) => { let lo = -0.02, hi = 0.2; for (let n = 0; n < 9; n++) { const c = (lo + hi) / 2, s = solve(body.rig, pose(k, c)); let near = 1; for (const p of skin.at(s)) near = Math.min(near, far(p, s)); if (near < gap) lo = c; else hi = c; } return hi; };
    const raw = Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), g = (i) => raw[clamp(i, 0, steps)];
    mine[id] = raw.map((v, i) => Math.max(v, (g(i - 1) + 2 * v + g(i + 1)) / 4)); // a hand's path has no corners in it
  }
  const t = mine[id], g = (i) => t[clamp(i, 0, steps)];
  return (k) => { const x = clamp(k) * steps, i = Math.min(Math.floor(x), steps - 1), u = x - i, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
}

/**
 * A hand resting on the hip bone while the other one works: the fingers wrap to the front, the thumb side is up, the elbow
 * points out and back. Everything is said in the pelvis's own terms, so the hand rides along with it.
 */
export function onHip(s, hips, pelvis, { at = [0.2, 0.085, -0.035], elbow = [0.75, 0.1, -0.75] } = {}) {
  const o = sign(s), W = (v) => turn(pelvis, [o * v[0], v[1], v[2]]);
  return { wrist: add(hips, W(at)), pole: W(elbow), ...openHand(W([-0.32, -0.42, 0.85]), W([-0.94, -0.05, -0.34]), 0.35) };
}
