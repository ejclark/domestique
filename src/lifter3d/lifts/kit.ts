/**
 * Words for writing a lift down as motion for the 3D lifter (../README.md has the rig's own pose shape).
 * A lift is data in its own file beside this one: see index.ts for the shape. Nothing here draws.
 *
 * Directions are the lifter's own: f forward (the way he faces), u up, o out to that arm's or leg's own side.
 * Built the way the rig builds a body: he faces -x. A lift that faces the head end is turned as a whole by spin().
 */
import { add, sub, mul, clamp, smooth, rad, unit, len, turn, qmul, about } from '../maths.ts';
import { SIDES, sign, planted } from '../rig.ts';

/** Metres in one unit of the technique sheets' drawings (a plate is 45 cm and 41 units wide). */
export const UNIT = 0.45 / 41;
/** The ankle joint over a flat sole, metres. */
export const SOLE = 0.0715;
/** Bone lengths of this body, metres, for working out where hips go before the rig is asked. Read off body.json. */
export const BODY = { thigh: 0.42106, shin: 0.44383, upper: 0.25328, fore: 0.26884, hipOut: 0.092, trunk: 0.547 };

/** A direction in the lifter's own terms, for side s. */
export const way = (s, f, u, o = 0) => [-f, u, sign(s) * o];
/** A direction hanging down and swung: `ahead` degrees forward of straight down, `wide` degrees out to the side. 90 ahead is level in front, 180 straight up. */
export const swung = (s, ahead, wide = 0) => { const [a, w] = [rad(ahead), rad(wide)]; return way(s, Math.sin(a) * Math.cos(w), -Math.cos(a) * Math.cos(w), Math.sin(w)); };

/**
 * An arm by its two bones' directions, so its joint angles are exactly these whatever the trunk does.
 * @param upper way the upper arm points, shoulder to elbow @param fore elbow to wrist
 */
export const limb = (upper: number[], fore: number[], more = {}) => {
  const [u, f] = [unit(upper), unit(fore)];
  const elbow = (S, a) => add(S, mul(u, a.l1)), wrist = (S, a) => add(elbow(S, a), mul(f, a.l2));
  return { wrist, pole: (S, a) => { const v = sub(elbow(S, a), mul(add(S, wrist(S, a)), 0.5)); return len(v) > 1e-5 ? v : [1, 0, 0]; }, curl: 1, level: 1, ...more };
};
/** An arm that goes to a point, elbow toward `pole`. */
export const reachTo = (wrist, pole, more = {}) => ({ wrist, pole, curl: 1, level: 1, ...more });
/** A resting hand: fingers along `point`, palm facing `palm`. */
export const openHand = (point, palm, curl = 0.2) => ({ hand: { point, palm }, curl, handle: null });

/** The ankle of a flat foot at x along the floor and `out` metres from the middle line. */
export const flat = (s, x, out, toes = 12) => ({ ankle: [x, SOLE, sign(s) * out], foot: planted(s, toes) });
/**
 * A foot up on its ball, heel lifted `lift` degrees: the ball stays where it is on the floor (x, out, height), the ankle rises over it.
 * Under 0 the heel sinks below the ball (off a plate's edge).
 */
const BALL = [0.0053, -SOLE, 0.135]; // ball of the foot from the ankle joint at rest, +x being the left foot's outside, its sole
export function onBall(s, x, out, lift, { toes = 8, height = 0 }: { toes?: number; height?: number } = {}) {
  const foot = planted(s, toes, lift), r = turn(foot, [sign(s) * BALL[0], BALL[1], BALL[2]]);
  return { ankle: sub([x, height, sign(s) * out], r), foot };
}
/** A leg from a foot: the knee goes over the toes, `apart` further out. */
export const legTo = (s, foot, { ahead = 1, up = 0.35, apart = 0.12 }: { ahead?: number; up?: number; apart?: number } = {}) => ({ pole: [-ahead, up, sign(s) * apart], ...foot });
/** The hip joint from the middle of the hips at rest (no left-right part). Read off body.json. */
export const JOINT = [0, -0.0113, 0.0395];
/** The spot in the pelvis the lifts steer by, 2 cm behind that joint: their numbers were set by it, and his middle stays where they put it. */
export const STEER = [0, -0.0113, 0.0205];
/** The middle of the hips (a pose's `hips`) for a hip joint at x, y with the pelvis turned like this. */
export const hipsAt = ([x, y]: number[], pelvis) => { const r = turn(pelvis, STEER); return [x - r[0], y - r[1], 0]; };
/**
 * The hip joint over an ankle, seen from the side, for a shin tipped `shin` degrees forward and a thigh leaning `thigh`
 * degrees back from the knee (0 upright, 90 level). His knees going out to the side shorten both a little: wide 0..1 of a leg.
 */
export const hipOver = (ankle, shin, thigh, wide = 0) => { const c = Math.sqrt(1 - wide * wide); return [ankle[0] - Math.sin(rad(shin)) * BODY.shin * c + Math.sin(rad(thigh)) * BODY.thigh * c, ankle[1] + Math.cos(rad(shin)) * BODY.shin * c + Math.cos(rad(thigh)) * BODY.thigh * c]; };

/** Turn a whole pose about the upright line through `at` (x, z): the way he faces, or which side is near. */
export function spin(pose, d, at = [0, 0]) {
  const q = about([0, 1, 0], d), back = about([0, 1, 0], -d), c = [at[0], 0, at[1]];
  const P = (p) => add(turn(q, sub(p, c)), c), D = (v) => v && turn(q, v), R = (r) => r && qmul(q, r);
  const each = (o, f) => Object.fromEntries(SIDES.map((s) => [s, f(o[s])]));
  const fn = (w, out) => (typeof w === 'function' ? (S, a) => out(w(add(turn(back, sub(S, c)), c), a)) : out(w));
  return { ...pose, hips: P(pose.hips), pelvis: R(pose.pelvis), chest: R(pose.chest), head: R(pose.head ?? pose.chest),
    legs: each(pose.legs, (l) => ({ ...l, ankle: P(l.ankle), pole: D(l.pole), foot: R(l.foot) })),
    arms: each(pose.arms, (a) => ({ ...a, wrist: fn(a.wrist, P), pole: fn(a.pole, D), handle: D(a.handle), hand: a.hand?.point ? { point: D(a.hand.point), palm: D(a.hand.palm) } : R(a.hand) })) };
}

/** Share of the way covered by u of a move whose speed is u^a (1-u)^b: a big, slow to start; b big, slow to finish. */
export function ramp(a, b, n = 400) {
  const sum = [0]; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; sum.push(sum[i] + u ** a * (1 - u) ** b); }
  return (u) => { const x = clamp(u) * n, i = Math.min(Math.floor(x), n - 1); return (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / sum[n]; };
}
/** Seconds of one rep: the easy way (lowering), the turn at the low end, the hard way (lifting), the wait at the high end. */
export const BEAT = { down: 2.1, turn: 0.15, up: 1.3, top: 0.35 };
/**
 * The clock of a rep. A lift that starts low (starts: 'bottom') goes up first; one that starts high goes down first.
 * at(sec) -> { k, push, breath }: k 0 at the start of the rep, 1 at its far end; push 0..1, how much he is lifting just now; breath 0 let go to 1 held.
 * Lowering is slower than lifting, both ease in and out, the hard way is slow off the bottom.
 * hard(q): how hard the weight is q of the way up, 0..1. It creeps off the bottom, gets going, slows where it is hardest and comes through, and is let down slower there.
 */
/** Seconds the slow place adds to the way up, as a share of it. */
export const GRIND = 1.22;
export const SLOWS = { up: 0.7, down: 0.35 };
/**
 * Share of the way at u of a move whose speed is u^a (1-u)^c, as a hand's is, held back by up to `much` where the weight is hard:
 * hard(q) 0..1 at q of the way. The push that just gets there is found by trying.
 */
function felt(hard, much, [a, c], n = 300) {
  const go = (push) => { const way = [0]; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, q = way[i]; way.push(q + (push * u ** a * (1 - u) ** c * (1 - much * clamp(hard(Math.min(q, 1))) ** 2)) / n); } return way; };
  let lo = 0, hi = 60; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (go(m)[n] < 1) lo = m; else hi = m; }
  const way = go(hi), end = way[n]; return (u) => { const x = clamp(u) * n, i = Math.min(Math.floor(x), n - 1); return (way[i] + (way[i + 1] - way[i]) * (x - i)) / end; };
}
export function liftClock(beat: Partial<typeof BEAT> & {half?: {to: number, up: number, top: number, down: number, turn: number}} = {}, starts = 'top', hard = null) {
  const b = { ...BEAT, ...beat }; b.up *= GRIND; const total = b.down + b.turn + b.up + b.top, LOWER = hard ? felt((q) => hard(1 - q), SLOWS.down, [1.15, 1]) : ramp(1.2, 1.05), PUSH = hard ? felt(hard, SLOWS.up, [starts === 'bottom' ? 2.1 : 1.8, 1.8]) : ramp(1.5, 1.25), PART = ramp(1.5, 0.7), SINK = ramp(0.7, 1.05); // PART, SINK: a half rise turns round without stopping, or it reads as the end of a rep
  // half: { to, up, top, down, turn }: before the real way up he rises part of the way (to, 0..1) and sinks back once more
  const h = b.half, extra = h ? h.up + h.top + h.down + h.turn : 0, whole = total + extra;
  const dip = (s) => (s < h.up ? h.to * PART(s / h.up) : s < h.up + h.top ? h.to : s < h.up + h.top + h.down ? h.to * (1 - SINK((s - h.up - h.top) / h.down)) : 0);
  /** How high the weight is: 1 high, 0 low; s counts from the moment lifting begins. */
  const high = (s) => (s < b.up ? PUSH(s / b.up) : s < b.up + b.top ? 1 : s < b.up + b.top + b.down ? 1 - LOWER((s - b.up - b.top) / b.down) : 0);
  const from = starts === 'bottom' ? 0 : b.up + b.top, pushing = (s, up) => smooth(-0.12, 0.25, s) * (1 - smooth(up * 0.8, up + 0.1, s));
  const at = (sec) => {
    const w = (((sec + from + extra) % whole) + whole) % whole, first = w < extra, s = first ? w : w - extra, up = first ? dip(s) : high(s);
    const to = whole - w < 0.12 ? w - whole : w, push = h ? Math.max(pushing(to, h.up), pushing(w - extra, b.up)) : pushing(to, b.up);
    // breath: 1 full and braced for the way down and the turn, let go on the way up, taken again while he waits, so he is never frozen
    const breath = first ? 1 : 1 - smooth(b.up * 0.35, b.up + b.top * 0.3, s) + smooth(b.up + b.top * 0.3, b.up + b.top + 0.4, s);
    const phase = first || s < b.up ? 'up' : s < b.up + b.top ? 'hold' : s < b.up + b.top + b.down ? 'down' : 'set';
    return { k: starts === 'bottom' ? up : 1 - up, high: up, push, breath, phase };
  };
  return { at, total: whole, beat: b, low: starts === 'bottom' ? 0 : b.down, liftFrom: starts === 'bottom' ? 0 : b.down + b.turn };
}
/** Green, 0..1, from how hard the muscle works (0..1): never fully dark, brightest while lifting. */
export const glow = (work, push = 0) => clamp(0.08 + (0.74 + 0.18 * push) * clamp(work) ** 1.1);
