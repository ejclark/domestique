/**
 * Shared words for the presses: the arm of a press on any slant, a body leaning on two pads, feet, breath and blades.
 */
import { add, sub, mul, mix, rad, clamp, smooth, SIDES, sign, facing, flat, legTo } from './kit.js';
import { pads, BENCH } from '../bench.js';

/**
 * One arm of a press, k of the way down, any slant of trunk. The elbow leads: the upper arm swings from beside the body to
 * upright while the forearm stays under the weight, leaning in a little from the front as the hands come together, so the
 * dumbbell goes up in a shallow arc and the wrist stays stacked. Seen from the side the forearm is upright all the way.
 *   open, dip   the upper arm at the bottom, against the trunk: degrees from the ribs, degrees behind the back
 *   lean        the trunk: 90 flat on the back, 0 upright      out    degrees the elbow stays outside the shoulder at the top
 *   apart       metres the hand ends outside the shoulder       inward the most the forearm leans in from the front, degrees
 *   ahead       metres the hand ends toward the feet (or in front of a sitter) of the shoulder joint
 * Answers a function (S, arm) -> { elbow, wrist }, S the shoulder joint.
 */
export function pressPath(s, k, { open, dip, lean = 90, out = 7, apart = 0.02, inward = 9, ahead = 0 }) {
  const o = sign(s), l = rad(lean), down = Math.cos(rad(open)), behind = Math.sin(rad(dip));
  const low = { a: -down * Math.sin(l) + behind * Math.cos(l), u: -down * Math.cos(l) - behind * Math.sin(l) };
  return (S, { l1, l2 }) => {
    const end = -ahead / l1, from = Math.asin(clamp(low.u / Math.sqrt(1 - low.a ** 2), -1, 1)), to = rad(90 - out), tip = Math.asin(clamp((l1 * Math.sin(rad(out)) - apart) / l2, -1, 1));
    /** q 0 low, 1 high: the arm with the elbow q of the way up. */
    const at = (q) => {
      const a = mix(end, low.a, (1 - q) ** 1.25), r = Math.sqrt(1 - a * a), f = mix(from, to, q), t = mix(0, tip, q ** 1.5) + rad(inward) * Math.sin(Math.PI * q ** 0.9);
      const elbow = [a * l1, Math.sin(f) * r * l1, Math.cos(f) * r * l1];
      return { elbow, hand: [elbow[0], elbow[1] + Math.cos(t) * l2, elbow[2] - Math.sin(t) * l2] };
    };
    const lo = at(0).hand[1], hi = at(1).hand[1], want = mix(hi, lo, k); let [p, q] = [0, 1];
    for (let n = 0; n < 26; n++) { const m = (p + q) / 2; if (at(m).hand[1] < want) p = m; else q = m; }
    const { elbow, hand } = at((p + q) / 2), put = ([a, u, z]) => add(S, [a, u, z * o]);
    return { elbow: put(elbow), wrist: put(hand) };
  };
}
/** Which way a dumbbell's handle lies, thumb side to little finger, with the palms turned in by `turn`: 0 facing the feet, 90 facing each other. */
export const across = (s, turn) => [-Math.sin(rad(turn)), 0, sign(s) * Math.cos(rad(turn))];
/** That arm with a dumbbell in its hand. how: pressPath's, and turn. */
export function pressing(s, k, how, more = {}) {
  const path = pressPath(s, k, how);
  return { wrist: (S, arm) => path(S, arm).wrist, pole: (S, arm) => { const p = path(S, arm); return sub(p.elbow, mul(add(S, p.wrist), 0.5)); }, handle: across(s, how.turn), level: 0.93, curl: 1, ...more };
}
/** Both feet flat under a sitter or a lifter on his back: ankles at x along the floor, `out` from the middle, knees over the toes. */
export const footing = (x, out = 0.25, toes = 20, apart = 0.34) => Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, x, out, toes), { up: 0.5, apart })]));

/**
 * What holds up a body leaning back on a set bench: his seat on the seat pad, his back on the back pad. Each contact slides him
 * along the other pad, so finding one never loses the other. sunk: how far a pad gives, metres.
 */
export function leaning(set, sunk = 0.012) {
  const P = pads(set), on = (pad, more = 0) => (p) => { const a = (p[0] - pad.from[0]) * pad.along[0] + (p[1] - pad.from[1]) * pad.along[1]; return a > -0.01 && a < pad.long + more && Math.abs(p[2]) < BENCH.wide / 2 - 0.01; };
  return [
    { bones: /root|pelvis|spine05|upperleg01/, from: P.seat.from, up: P.seat.up, slide: P.back.along, inside: on(P.seat), sunk: sunk * 1.6 },
    { bones: /root|pelvis|spine|shoulder|clavicle/, from: P.back.from, up: P.back.up, slide: P.seat.along, inside: on(P.back), sunk },
  ];
}
/** The blades of a presser: held back and low, they give a little with the arm. k: how far down. */
export const pinned = (k, { back = 13, give = 5, up = -3 } = {}) => ({ back: back - give * (1 - smooth(0, 0.9, k)), up: up + 2 * (1 - k) });
/** The trunk's breath over a rep, -1..1: ribs fill on the way down, brace to push. */
export const breath = (k, push) => clamp(k) * (1 - 0.6 * push);
/** How hard a press is at this moment: the way the elbow hangs outside the line of the weight. */
export const levered = (s, side = 'L') => { const j = s.joints[side]; return clamp(Math.hypot(j.elbow[0] - j.shoulder[0], j.elbow[2] - j.shoulder[2]) / 0.235); };
export { mix, facing };
