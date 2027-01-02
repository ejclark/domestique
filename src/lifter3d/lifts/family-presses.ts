/**
 * Shared words for the presses: the arm of a press on any slant, a body leaning on two pads, feet, breath and blades.
 */
import { flat, legTo } from './kit.ts';
import { add, sub, mul, dot, unit, len, mix, rad, clamp, smooth } from '../maths.ts';
import { SIDES, sign, facing } from '../rig.ts';
import { pads, BENCH } from '../bench.ts';

/**
 * One arm of a press, k of the way down, any slant of trunk. The elbow leads: the upper arm swings from beside the body to
 * upright while the forearm stays under the weight, leaning in a little from the front as the hands come together, so the
 * dumbbell goes up in a shallow arc and the wrist stays stacked. Seen from the side the forearm is upright all the way.
 *   open, dip   the upper arm at the bottom, against the trunk: degrees from the ribs, degrees behind the back
 *   lean        the trunk: 90 flat on the back, 0 upright      out    degrees the elbow stays outside the shoulder at the top
 *   apart       metres the hand ends outside the shoulder       inward the most the forearm leans in from the front, degrees
 *   sweep       0: the upper arm goes the shortest way, one turn of the shoulder, so the elbow comes in as it rises; 1: it goes out
 *               level with the shoulder first      under   degrees the forearm already leans in at the bottom
 *   ahead       metres the hand ends toward the feet (or in front of a sitter) of the shoulder joint
 * Answers a function (S, arm) -> { elbow, wrist }, S the shoulder joint.
 */
export function pressPath(s, k, { open, dip, lean = 90, out = 7, apart = 0.034, inward = 9, ahead = 0, sweep = 0.5, under = 0 }) {
  const o = sign(s), l = rad(lean), down = Math.cos(rad(open)), behind = Math.sin(rad(dip));
  const low = { a: -down * Math.sin(l) + behind * Math.cos(l), u: -down * Math.cos(l) - behind * Math.sin(l) };
  return (S, { l1, l2 }) => {
    const end = -ahead / l1, from = Math.asin(clamp(low.u / Math.sqrt(1 - low.a ** 2), -1, 1)), to = rad(90 - out), tip = Math.asin(clamp((l1 * Math.sin(rad(out)) - apart) / l2, -1, 1));
    const at0 = [low.a, low.u, Math.sqrt(Math.max(1 - low.a ** 2 - low.u ** 2, 0))], r1 = Math.sqrt(1 - end * end), at1 = [end, Math.sin(to) * r1, Math.cos(to) * r1], wide = Math.acos(clamp(dot(at0, at1), -1, 1));
    /** q 0 low, 1 high: the arm with the elbow q of the way up. */
    const at = (q) => {
      const a = mix(end, low.a, (1 - q) ** 1.25), r = Math.sqrt(1 - a * a), f = mix(from, to, q), t = mix(rad(under), tip, q ** 1.5) + rad(inward) * Math.sin(Math.PI * q ** 0.9);
      const short = add(mul(at0, Math.sin((1 - q) * wide) / Math.sin(wide)), mul(at1, Math.sin(q * wide) / Math.sin(wide))), round = [a, Math.sin(f) * r, Math.cos(f) * r];
      const elbow = mul(unit(add(mul(short, 1 - sweep), mul(round, sweep))), l1);
      return { elbow, hand: [elbow[0], elbow[1] + Math.cos(t) * l2, elbow[2] - Math.sin(t) * l2] };
    };
    // k runs along the hand's own way, so the weight keeps the clock's speed however the path bends
    const n = 60, way = [0]; for (let i = 1; i <= n; i++) way.push(way[i - 1] + len(sub(at(i / n).hand, at((i - 1) / n).hand)));
    const want = (1 - clamp(k)) * way[n]; let i = 1; while (i < n && way[i] < want) i++;
    const { elbow, hand } = at((i - 1 + (want - way[i - 1]) / (way[i] - way[i - 1])) / n), put = ([a, u, z]: number[]) => add(S, [a, u, z * o]);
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
/** Sitting up on the seat, back off the pad. */
export const seatedOn = (set, sunk) => leaning(set, sunk).slice(0, 1).map((r) => ({ ...r, slide: [0, 1, 0] }));
/** What holds up a body flat on a bench (y its top) or on the floor (y 0): the lowest of his back and seat. */
export const lyingOn = (y = BENCH.top, wide = BENCH.wide / 2 - 0.01, sunk = 0.012) => [{ bones: /root|pelvis|spine|shoulder|clavicle/, from: [0, y, 0], up: [0, 1, 0], inside: (p) => Math.abs(p[2]) < wide, sunk }];
/** The blades of a presser: held back and low, they give a little with the arm. k: how far down. */
export const pinned = (k, { back = 13, give = 5, up = -3 }: { back?: number; give?: number; up?: any } = {}) => ({ back: back - give * (1 - smooth(0, 0.9, k)), up: up + 2 * (1 - k) });
/** The blades of an overhead press: they turn up with the arm, about a third of the way it goes, and settle back by the shoulders. k: how high. */
export const reaching = (k) => ({ back: 4 - 6 * k, up: 30 * smooth(0.05, 1, k) });
/** The trunk's breath over a rep, -1..1: ribs fill on the way down, brace to push. */
export const breath = (k, push) => clamp(k) * (1 - 0.6 * push);
/**
 * What a braced body gives, 0..1 parts of a degree or a few millimetres, all small and slow: `fill` the ribs filling before the weight comes down
 * and emptying on the way up, `give` the shoulders sinking as the weight lands low, taken back by the push.
 */
export const braced = (low, push, full = 1) => ({ fill: full * (0.4 + 0.6 * low), give: low * (1 - 0.7 * push) });
/** A trunk on its back, seat and shoulders both down: as the ribs fill (0..1) the back arches a degree at each end, so neither end lifts. */
export const onBack = (fill, { pelvis = 83.5, chest = 91, by = 1.1 }: { pelvis?: number; chest?: number; by?: number } = {}) => ({ pelvis: facing(pelvis - by * fill), chest: facing(chest + by * fill) });
/**
 * Both hands on one bar: they can't slide along it, so they stay `wide` from the middle while the bar goes up and down. Seen from the side
 * the forearm is upright all the way, which with the two bone lengths says where the elbow is.
 *   low: { x, y } the elbow from the shoulder joint at the bottom, metres (x < 0 the way a sitter faces)   topX: the hand from the shoulder at the top
 *   way: how far over from low.x to topX the bar is at q, 0 low to 1 high      short: metres short of a straight arm
 */
export function barPath(s, k, { low, topX = 0, wide, way = (q) => q, short = 0.002 }) {
  const o = sign(s), q = 1 - clamp(k);
  return (S, { l1, l2 }) => {
    const over = wide - Math.abs(S[2]), high = (x) => { const r = Math.sqrt(l1 * l1 - x * x); return { r, y: Math.sqrt((r + l2 - short) ** 2 - over ** 2) }; };
    const z0 = Math.sqrt(Math.max(l1 * l1 - low.x ** 2 - low.y ** 2, 0)), y0 = low.y + Math.sqrt(l2 * l2 - (z0 - over) ** 2);
    const x = mix(low.x, topX, way(q)), { r, y: most } = high(x), y = Math.min(mix(y0, high(topX).y, q), most), D = Math.hypot(y, over), a = (D * D + r * r - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(r * r - a * a, 0));
    const elbow = [x, (y * a - over * h) / D, (over * a + y * h) / D], put = (v) => add(S, [v[0], v[1], v[2] * o]);
    return { elbow: put(elbow), wrist: put([x, y, over]) };
  };
}
/** That arm on an EZ bar, palms away from him or toward the feet. */
export function pressingBar(s, k, how, more = {}) {
  const path = barPath(s, k, how);
  return { wrist: (S, arm) => path(S, arm).wrist, pole: (S, arm) => { const p = path(S, arm); return sub(p.elbow, mul(add(S, p.wrist), 0.5)); }, handle: across(s, 0), level: 1, curl: 1, ...more };
}
/** How hard a press is at this moment: the way the elbow hangs outside the line of the weight. */
export const levered = (s, side = 'L') => { const j = s.joints[side]; return clamp(Math.hypot(j.elbow[0] - j.shoulder[0], j.elbow[2] - j.shoulder[2]) / 0.235); };

/**
 * Both palms up under the top plate of one dumbbell standing on end, its handle down between thumbs and forefingers. The plate
 * lies level on the outer halves of the palms all the way; they slope in to the handle like a funnel, which leaves the thumbs
 * room under the plate. So the wrists are bent back with the arms up and nearly straight with the forearms level.
 * cupWrist: a wrist from the middle of the plate's underside. The right hand lies a finger's half under the left.
 */
const [INWARD, SLOPE] = [rad(42), rad(24)]; // the fingers point this far inward of straight back; the palms slope this much
const fingers = (s) => [Math.cos(INWARD), 0, -sign(s) * Math.sin(INWARD)], thumbs = (s) => [-Math.sin(INWARD), 0, -sign(s) * Math.cos(INWARD)];
export const UNDER = 0.007;
export const cupWrist = (s) => add(mul(add(mul(fingers(s), 0.085), mul(thumbs(s), 0.046)), -1), [0, -0.041 - (s === 'R' ? UNDER : 0), 0]);
export const cupHand = (s) => ({ handle: null, hand: { point: fingers(s), palm: add([0, Math.cos(SLOPE), 0], mul(thumbs(s), Math.sin(SLOPE))) }, curl: 0.04 });
