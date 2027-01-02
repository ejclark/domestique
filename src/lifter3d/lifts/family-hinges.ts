/**
 * What every standing hinge shares: the hips travel back over the heels on nearly still knees, the trunk tips as one
 * piece, and the arms hang from the shoulders like ropes with the weight kept just off the front of the legs.
 */
import { solve, reach, sign, facing } from '../rig.ts';
import { slerp, swing, NONE, between, qinv, qmul, about, add, sub, mul, dot, len, turn, mix, clamp, smooth, rad, unit } from '../maths.ts';
import { BENCH } from '../bench.ts';
import { skinOf } from './skin.ts';
import { openHand, reachTo, BODY } from './kit.ts';


/** Joint angles of a hinge k of the way down, degrees. The knees unlock and the hips go back first, the trunk tips after; on the way up that same order has the chest leading and the hips coming through last. */
export function fold(k, { top = {}, low = {}, late = 1.12 }: { top?: any; low?: any; late?: number } = {}) {
  const a = { shin: 5, knee: 14, lean: 2, ...top }, b = { shin: -6, knee: 25, lean: 80, ...low }, h = clamp(k), hips = h + 0.07 * Math.sin(Math.PI * h), knees = mix(h, Math.sin((Math.PI / 2) * h), 0.8);
  const shin = mix(a.shin, b.shin, hips), knee = mix(a.knee, b.knee, knees), lean = mix(a.lean, b.lean, h ** late);
  return { shin, knee, thigh: knee - shin, lean };
}
/**
 * The trunk of a hinge: one flat piece from hips to neck, the chest held proud of the pelvis by a few degrees so the upper back never rounds, the
 * head carried by the neck, eyes on the floor ahead. He fills his ribs before the way down, and as he starts to drive the chest comes a hair before the hips.
 */
export function hinged(lean, k, { push = 0, breath = 1, ...more } = {}) {
  const deep = smooth(0, 0.6, k), ribs = 1.8 * breath * (1 - 0.5 * deep), give = 1.8 * push * deep;
  const chest = lean - 4.5 * deep - ribs + give, head = lean - mix(1, 15, smooth(0.1, 1, k)) - ribs * 0.6 + give;
  return { pelvis: facing(-(lean + 1.5 * k - 0.6 * give), more), chest: facing(-chest, more), head: facing(-head), curve: [0.1, 0.4, 0.68, 0.9, 1], blades: { back: mix(17, 17, k) - 1.5 * (1 - breath), up: mix(-7, -9, k) - 1.2 * (1 - breath) - 0.8 * push } };
}
/** The front of a leg seen from the side: x (he faces -x) of the thigh's or shin's middle line at a height, less how thick the leg is there. */
export function shinsFront(y, hip, ankle, shin, { thick = [0.074, 0.062, 0.05] }: { thick?: any } = {}) {
  const knee = [ankle[0] - Math.sin(rad(shin)) * BODY.shin, ankle[1] + Math.cos(rad(shin)) * BODY.shin];
  const u = (y - knee[1]) / (hip[1] - knee[1]), d = (y - ankle[1]) / (knee[1] - ankle[1]);
  const high = mix(knee[0], hip[0], clamp(u, 0, 1.2)) - mix(thick[1], thick[0], smooth(0, 0.7, u)), low = mix(ankle[0], knee[0], clamp(d, 0, 1)) - mix(thick[2], thick[1], smooth(0.55, 1, d));
  return mix(low, high, smooth(-0.1, 0.1, y - knee[1]));
}
/**
 * An arm hanging from its shoulder with the weight against the leg: `front(y)` is where the leg's front is, `clear` how far the
 * handle stays off it, `out` how far the hand is from the middle, `slack` how much the arm gives off dead straight.
 */
export function rope(s, front, { clear = 0.08, out = 0.17, slack = 0.0009, pole = [0.75, 0, 0.6], handle = [0.3, 0, 1] }: { clear?: number; out?: number; slack?: number; pole?: any; handle?: any } = {}) {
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

/** How much room a dialed dumbbell takes, metres: how round its widest plates are, and half its length (DIALED, where.ts). */
export const HEAD = { r: 0.103, half: 0.21 };
/** How far a point is from a dumbbell and the hand on it: under 0 it is inside. */
export function offBell(p, { at, axis }, { r = HEAD.r, half = HEAD.half }: { r?: any; half?: any } = {}) {
  const v = sub(p, at), n = unit(axis), a = Math.abs(dot(v, n)), h = len(sub(v, mul(n, dot(v, n))));
  const drum = (from, to, R) => { const x = h - R, y = Math.max(from - a, a - to); return x > 0 || y > 0 ? Math.hypot(Math.max(x, 0), Math.max(y, 0)) : Math.max(x, y); };
  return Math.min(drum(0.07, half, r), drum(0, 0.05, 0.036)); // the middle is the fist round the handle
}
/** How far a point is from an EZ bar and the fists on it, held `out` from its middle. */
export const offBar = (p, { at, axis }, out = 0.205) => { const v = sub(p, at), n = unit(axis), a = dot(v, n), h = len(sub(v, mul(n, a))); return Math.min(Math.abs(a) < 0.4 ? h - 0.0145 : 1, Math.abs(Math.abs(a) - out) < 0.045 ? h - 0.036 : 1); };
/** An EZ bar in two hands on its outer bends, which slope down and out: the bar's own line runs a little under the fists. */
export const SLOPE = 0.38;
export const ezBar = (solved, under = 0.014) => { const { L, R } = solved.grip, axis = unit(sub(L.at, R.at)); return { at: add(mul(add(L.at, R.at), 0.5), [0, -under, 0]), axis }; };

const found = new WeakMap();
/**
 * How far in front of the leg's middle line the weight has to hang to slide `gap` metres off this body's own skin, for every
 * moment of the rep. Worked out once a body: pose(k, clear) is the lift with that much room, far(point, solved, k, clear) how far skin is from the weight.
 */
export function hug(body, id, pose, far, { gap = 0.008, bones = /leg/, steps = 10, from = -0.02, to = 0.2 }: { gap?: number; bones?: any; steps?: number; from?: any; to?: number } = {}) {
  if (!found.has(body)) found.set(body, {});
  const mine = found.get(body);
  if (!mine[id]) {
    const skin = skinOf(body, bones, { every: 3 }), at = (k) => { let lo = from, hi = to; for (let n = 0; n < 9; n++) { const c = (lo + hi) / 2, s = solve(body.rig, pose(k, c)); let near = 1; for (const p of skin.at(s)) near = Math.min(near, far(p, s, k, c)); if (near < gap) lo = c; else hi = c; } return hi; };
    const raw = Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), g = (i) => raw[clamp(i, 0, steps)];
    mine[id] = raw.map((v, i) => Math.max(v, (g(i - 1) + 2 * v + g(i + 1)) / 4)); // a hand's path has no corners in it
  }
  const t = mine[id], g = (i) => t[clamp(i, 0, steps)];
  return (k) => { const x = clamp(k) * steps, i = Math.min(Math.floor(x), steps - 1), u = x - i, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
}

/** The near long edge of a pad he lies across, in his own terms (he faces -x, his head beyond the pad), and how that is turned to the bench as it stands. */
export const EDGE = [-BENCH.wide / 2, BENCH.top];
export const ACROSS = { by: 90, at: [0.225, -0.225] }; // his middle ends up 45 cm up the back pad, his left side toward the head end
const backs = new WeakMap();
/** Where his back is on the edge: the height, standing, of the bit of back that stays on the corner of the pad. */
const ON_EDGE = 1.2;
/**
 * Put a pose's trunk on the bench: the same bit of his back stays over the pad's edge all rep, so it turns there and never slides,
 * and he is let down until his skin rests on the pad. Answers the middle of the hips and where the shoulders are.
 */
export function backOnEdge(body, { pelvis, chest, curve, blades }: {pelvis: number[], chest: number[], curve?: number[], blades: object}, { at = ON_EDGE, sunk = 0.012 }: { at?: any; sunk?: number } = {}) {
  if (!backs.has(body)) backs.set(body, { back: skinOf(body, /spine|shoulder01|clavicle|root/, { every: 2, keep: (x, y, z) => z < -0.01 }), line: skinOf(body, /spine/, { every: 1, keep: (x, y, z) => z < -0.05 && Math.abs(y - at) < 0.02 && Math.abs(x) < 0.09 }) });
  const { back, line } = backs.get(body), up = [0, 1, 0], arm = { wrist: (S) => add(S, [-0.4, 0, 0]), pole: [0, -1, 0] }, leg = { ankle: [-1, 0, 0], pole: up, foot: [0, 0, 0, 1] };
  const s = solve(body.rig, { hips: [0, 0, 0], pelvis, chest, curve, blades, arms: { L: arm, R: arm }, legs: { L: leg, R: leg } });
  const spots = line.at(s), x = EDGE[0] - spots.reduce((a, p) => a + p[0], 0) / spots.length;
  let low = Infinity; for (const p of back.at(s)) if (p[0] + x > EDGE[0] && p[0] + x < EDGE[0] + BENCH.wide && Math.abs(p[2]) < 0.3) low = Math.min(low, p[1]);
  const hips = [x, EDGE[1] - low - sunk, 0]; return { hips, shoulders: { L: add(s.joints.L.shoulder, hips), R: add(s.joints.R.shoulder, hips) } };
}
/**
 * A hand laid on something: `on` is where the root of its fingers goes (or a function of which way the palm ends up facing, for a round thing), fingers along `point`, palm facing `palm`. The wrist gives
 * only so far (`most` degrees), so where the forearm comes in too steep the fingers follow the forearm. S is the shoulder.
 */
export function layHand(rig, s, S, on, point, palm, pole, { curl = 0.3, skin = 0.0165, most = 28 }: { curl?: number; skin?: number; most?: number } = {}) {
  const { arm, hand } = rig[s], span = dot(hand.hold, hand.point); let p = unit(point), wrist, n;
  for (let i = 0; i < 6; i++) {
    n = unit(sub(palm, mul(p, dot(palm, p)))); wrist = sub(typeof on === 'function' ? on(n) : on, add(mul(p, span), mul(n, skin)));
    const E = reach(S, wrist, pole, arm.l1, arm.l2), fore = unit(sub(E.end, E.mid)), bend = between(fore, unit(point));
    p = turn(slerp(NONE, swing(fore, unit(point)), Math.min(1, most / Math.max(bend, 1))), fore);
  }
  return { wrist, pole, ...openHand(p, n, curl) };
}
/** An arm whose closed fist is on a bar lying across him at `at`, seen from the side, `out` from the middle: the hand carries on from the forearm, its palm on the bar from above. */
export function onBar(s, at, out, pole) {
  const o = sign(s), HAND = 0.093, PALM = 0.034;
  const wrist = (S, a) => { let w = [at[0], at[1], o * out]; for (let n = 0; n < 12; n++) { const E = reach(S, w, pole, a.l1, a.l2), f = sub(E.end, E.mid), d = unit([f[0], f[1], 0]); w = [at[0] - d[0] * HAND + d[1] * PALM, at[1] - d[1] * HAND - d[0] * PALM, o * out]; } return w; };
  return reachTo(wrist, pole, { handle: [0, 0, o] });
}
/** Where something that lies on his hips is: `at` in the pelvis's own terms (o to his left, u up him, f out of the belly). The first bone is the pelvis. */
export const onPelvis = (solved, [o, u, f]: number[]) => add(solved.joints.hips, turn(solved.bones[0].q, [o, u, f]));

/** What a braced trunk gives, degrees: the ribs open with a full chest, and the weight pulls him down a hair until he drives back. */
export const brace = (breath, push, load = 1) => ({ ribs: 1.6 * breath, give: load * (1.4 * push) });
/**
 * A round weight nested where belly and thighs meet: how far it is from the hip joint along the line halfway between them, in the pelvis's own terms
 * [o, u, f]. fold: degrees the hips are bent; nudge: up him (+) or toward the thighs (-).
 */
export const nest = (fold, clear, nudge = 0) => [0, clear * Math.sin(rad(fold / 2)) + nudge, clear * Math.cos(rad(fold / 2))];
/**
 * The cloth between a round weight and him, lying on this body's own skin: rays go out from the weight's middle, each point of the cloth lies
 * where its ray meets him. pose(k) the lift, spot(k) the weight's middle in the pelvis's own terms, r how round the weight is.
 * Answers (solved, k) => the line of the cloth for gear.ts. Worked out once a body.
 */
export function drape(body, id, pose, spot, { r, thick = 0.02, long = 0.36, reach = [48, 56], count = 13, steps = 8, half = [0.05, 0.17] }: { r?: any; thick?: number; long?: number; reach?: any; count?: number; steps?: number; half?: any } = {}) {
  if (!found.has(body)) found.set(body, {});
  const mine = found.get(body), key = `${id} cloth`, ways = Array.from({ length: count }, (_, i) => mix(-reach[0], reach[1], i / (count - 1)));
  mine[key] ??= (() => {
    const skin = skinOf(body, /leg|root|pelvis|fold|spine0[2345]/, { every: 2 });
    return Array.from({ length: steps + 1 }, (_, n) => {
      const k = n / steps, s = solve(body.rig, pose(k)), back = qinv(s.bones[0].q), c = spot(k), aim = Math.atan2(c[1], c[2]) * 0.9, far = ways.map(() => 1);
      for (const q of skin.at(s)) { const v = sub(turn(back, sub(q, s.joints.hips)), c), o = Math.abs(v[0]); if (o < half[0] || o > half[1]) continue; const a = ((Math.atan2(-v[1], -v[2]) - aim) * 180) / Math.PI, h = Math.hypot(v[1], v[2]); ways.forEach((w, i) => { if (Math.abs(a - w) < 5) far[i] = Math.min(far[i], h); }); }
      let d = far.map((h) => clamp(h - thick * 0.4, r + thick / 2 - 0.003, r + 0.11)); for (let i = 0; i < 2; i++) d = d.map((v, j) => (d[Math.max(j - 1, 0)] + 2 * v + d[Math.min(j + 1, count - 1)]) / 4);
      return { aim, d };
    });
  })();
  return (solved, k) => {
    const x = clamp(k) * steps, i = Math.min(Math.floor(x), steps - 1), u = x - i, [a, b] = [mine[key][i], mine[key][i + 1]], c = spot(k), aim = mix(a.aim, b.aim, u);
    return { points: ways.map((w, j) => { const t = rad(w) + aim, h = mix(a.d[j], b.d[j], u); return onPelvis(solved, [0, c[1] - Math.sin(t) * h, c[2] - Math.cos(t) * h]); }), axis: turn(solved.bones[0].q, [1, 0, 0]), long, thick };
  };
}
/** The mistake of a hinge, u of the way into it: he rounds his back to reach down: the hips stop tipping and the chest hangs over. */
export const rounded = ({ pelvis, chest, head }, u) => { const tip = (q, by) => qmul(about([0, 0, 1], by * u), q); return { pelvis: tip(pelvis, -36), chest: tip(chest, 28), head: tip(head, 34) }; };
