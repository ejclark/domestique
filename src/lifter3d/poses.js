/** What a lift looks like as targets for the rig: hips, trunk, hands and feet at a moment of a rep. */
import { add, sub, mul, mix, rad, clamp, turn, smooth } from './maths.js';
import { SIDES, sign, facing, planted, solve } from './rig.js';
import { BENCH } from './bench.js';

/** How far above the pad the hip joint starts; settle() then lets the body down to touch. */
const UP = 0.1;
/** Feet flat, a little wider than the hips. x: the ankle, out: from the middle line. */
export const feet = (x, out, toes = 8, y = 0.0715) => Object.fromEntries(SIDES.map((s) => [s, { ankle: [x, y, sign(s) * out], pole: [-1, 0.35, sign(s) * 0.12], foot: planted(s, toes) }]));

/**
 * The bench press: the numbers of the lift-technique sheet, at this body's own arm lengths.
 *   open  degrees between the upper arm and the trunk at the bottom (0 along the ribs, 90 a T)
 *   dip   degrees the elbow drops behind the back there
 *   turn  degrees the palms are turned in, toward each other: the thumb's end of each dumbbell goes toward his head, the little finger's toward his feet
 *   apart metres each hand is outside its shoulder at the top: at 6 the biggest dialed dumbbells stay 9 cm apart, at 2 they touched
 */
export const PRESS = { open: 60, dip: 18, turn: 10, apart: 0.062 };

/**
 * One arm of a press, k of the way down. The hand's height leads; it slides toward the feet mostly in the
 * low half (a shallow curve, near upright at the top). The forearm stays upright seen from the side, so the
 * elbow is always right under the hand: that and the two bone lengths settle where the elbow is.
 * axes: along (to the head), up (out of the chest), side (away from the middle).
 */
export function pressArm(S, { l1, l2 }, k, { open, dip, apart }, axes) {
  const [o, d] = [rad(open), rad(dip)];
  const flat = Math.cos(o), out = Math.sqrt(Math.max(1 - flat * flat - Math.sin(d) ** 2, 0));
  const low = { a: -flat * l1, u: -Math.sin(d) * l1 + l2, s: out * l1 };
  const top = { a: 0, u: Math.sqrt((l1 + l2 - 0.0022) ** 2 - apart ** 2), s: apart };
  const slide = 0.65 * k + 0.35 * k * k;
  const hand = { a: mix(top.a, low.a, slide), u: mix(top.u, low.u, k), s: mix(top.s, low.s, Math.sin((Math.PI / 2) * clamp(k)) * 0.35 + k * 0.65) };
  const r = Math.sqrt(Math.max(l1 * l1 - hand.a ** 2, 0)); // the upper arm's length seen from the feet
  const D = Math.min(Math.hypot(hand.u, hand.s), r + l2 - 1e-5), eu = hand.u / Math.hypot(hand.u, hand.s), es = hand.s / Math.hypot(hand.u, hand.s);
  const x = (D * D + r * r - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(r * r - x * x, 0));
  const at = (a, u, s) => add(S, add(mul(axes.along, a), add(mul(axes.up, u), mul(axes.side, s))));
  return { elbow: at(hand.a, eu * x - es * h, es * x + eu * h), wrist: at(hand.a, eu * D, es * D) };
}

/**
 * Lying on the bench with a pair of dumbbells, k of the way down. x: where along the bench the hips are.
 * breath 0..1: the ribs lift a little on the way down.
 */
export function lying(k, how = PRESS, { x = 0.1, lean = 90, breath = 0, blades = { back: 14, up: -4 } }                                                               = {}) {
  const l = rad(lean), along = [Math.sin(l), Math.cos(l), 0], up = [-Math.cos(l), Math.sin(l), 0], arms        = {};
  for (const s of SIDES) {
    const o = sign(s), axes = { along, up, side: [0, 0, o] };
    arms[s] = {
      wrist: (S, arm) => pressArm(S, arm, k, how, axes).wrist,
      pole: (S, arm) => { const p = pressArm(S, arm, k, how, axes); return sub(p.elbow, mul(add(S, p.wrist), 0.5)); },
      handle: [-Math.sin(rad(how.turn)), 0, o * Math.cos(rad(how.turn))], level: 0.93, curl: 1,
    };
  }
  return { hips: [x, BENCH.top + UP, 0], pelvis: facing(lean - 8), chest: facing(lean + 1 - breath * 1.2), head: facing(lean + 9), blades: { ...blades, up: blades.up + 1.5 * (1 - k) }, arms, legs: feet(x - 0.415, 0.19) };
}
/**
 * The skin's lowest point over the pads for a solved pose: the back and seat of the body, sampled.
 * Answers a function: how high that point is over `test(x)`.
 */
export function undersides({ pos, who, how, info }) {
  const pick = [], names = info.bones.map((b) => b.name), trunk = new Set(names.map((n, i) => (/root|pelvis|spine|upperleg01/.test(n) ? i : -1)));
  for (let i = 0; i < info.points; i += 3) if (pos[i * 3 + 2] < 0.02 && Math.abs(pos[i * 3]) < 0.13 && trunk.has(who[i * 4])) pick.push(i);
  const heads = info.bones.map((b) => b.head);
  return (solved, test                       = () => 0) => {
    let low = Infinity;
    for (const i of pick) {
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; let x = 0, y = 0;
      for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (!w) continue; const b = who[i * 4 + k], s = solved.bones[b], v = turn(s.q, [p[0] - heads[b][0], p[1] - heads[b][1], p[2] - heads[b][2]]); x += (s.p[0] + v[0]) * w; y += (s.p[1] + v[1]) * w; }
      low = Math.min(low, y - test(x));
    }
    return low;
  };
}
/** Let a body down (or up) until its lowest skin over the pads touches them. sunk: how far the pad gives. */
export function settle(rig, pose, low, sunk = 0.012) {
  let p = pose, s = solve(rig, p);
  for (let n = 0; n < 3; n++) { const d = low(s) + sunk; if (Math.abs(d) < 0.0004) break; p = { ...p, hips: add(p.hips, [0, -d, 0]) }; s = solve(rig, p); }
  return { pose: p, solved: s };
}

/** Where along the bench the hips go so the whole head is on the pad, and how far too near the head end the usual mistake sits. */
export const SEAT = { x: 0.1, tooFar: 0.3 };
/** How a trunk goes from sitting (0) to lying (1): the hips roll first, the ribs follow, the head comes down last. */
export function rolling(u) {
  const step = (from, to) => smooth(from, to, u);
  return { pelvis: mix(9, 86, step(0, 0.72)), chest: mix(3, 95, step(0.1, 0.95)), head: mix(-2, 99, step(0.28, 1)) };
}
/**
 * On the bench with empty hands: u 0 sitting, 1 lying. x: where the hips are; past the seat the legs must go one
 * on each side of the pad. stride: { L, R } 0..1 how far each foot is into a step from `was` (its hips' x) to x.
 */
export function onBench(u, x = SEAT.x, { step = null, off = 0 }                               = {}) {
  const r = rolling(u), foot = (s, hipX) => { const wide = smooth(0.12, 0.34, hipX); return { x: hipX - mix(0.415, 0.33, wide), out: mix(0.19, 0.36, wide), toes: mix(8, 30, wide) }; };
  const legs        = {}, arms        = {};
  for (const s of SIDES) {
    const o = sign(s), a = foot(s, step ? step.from : x), b = foot(s, step ? step.to : x), k = step ? step[s] : 0, e = smooth(0, 1, k), lift = Math.sin(Math.PI * k);
    const at = { x: mix(a.x, b.x, e), out: mix(a.out, b.out, e), toes: mix(a.toes, b.toes, e) };
    legs[s] = { ankle: [at.x, 0.0715 + 0.07 * lift, o * at.out], pole: [-1, 0.5, o * mix(0.12, 0.7, smooth(0.22, 0.36, at.out))], foot: planted(s, at.toes, -14 * lift) };
    // the hands: on the thighs sitting, resting on the stomach lying
    const wide = smooth(0.12, 0.34, x), knee = [x - 0.27, BENCH.top + 0.215, o * mix(0.15, 0.24, wide)], belly = [x + 0.21, BENCH.top + 0.262, o * 0.085], v = smooth(0.12, 0.8, u);
    const wrist = add(mul(knee, 1 - v), mul(belly, v)); wrist[1] += 0.05 * Math.sin(Math.PI * v);
    arms[s] = { wrist, pole: [mix(0.6, 0.1, v), mix(-0.2, -0.25, v), o * mix(0.55, 1, v)], hand: { point: [mix(-1, -0.25, v), mix(-0.22, 0.02, v), -o * mix(0.05, 0.9, v)], palm: [mix(-0.2, 0, v), -1, 0] }, curl: 0.22 };
  }
  return { hips: [x, BENCH.top + UP, 0], pelvis: facing(r.pelvis), chest: facing(r.chest), head: facing(r.head + 16 * off), blades: { back: 6 * u, up: -2 }, arms, legs, curve: [0.08, 0.3, 0.55, 0.8, 1] };
}
