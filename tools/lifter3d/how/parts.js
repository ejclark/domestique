/**
 * The ways into and out of a lift, as single moments of the 3D lifter for the pictures on a lift's how-to page (../how.mts). Most lifts share a few: both
 * dumbbells off the floor or out of their stands, one, a bar, the bench with the weights on his thighs. No page here and nothing the app loads: tests run it as it is.
 *
 * Every part answers a moment: { pose, gear, bench?, rest?, stands?, view? }
 *   pose    for the rig (../../../src/lifter3d/rig.ts), he faces -x, floor y 0      gear    as a lift's own list (lifts/gear.ts), every place written down
 *   rest    what holds him up (lifts/move.ts settleOn), or none                      stands  where a dumbbell's empty stand is: [{ at, axis }]
 *   view    { round, up } where the lift's own camera is no good for it
 */
import { solve, facing, sign, SIDES, planted } from '../../../src/lifter3d/rig.js';
import { settleOn } from '../../../src/lifter3d/lifts/move.js';
import { trunk, riding } from '../../../src/lifter3d/lifts/family-squats.js';
import { flat, onBall, legTo, hipsAt, limb, swung, way, reachTo, openHand, spin } from '../../../src/lifter3d/lifts/kit.js';
import { add, sub, mul, unit, about, turn, qmul } from '../../../src/lifter3d/maths.js';
import { BENCH } from '../../../src/lifter3d/bench.js';
import { footing, leaning, seatedOn, lyingOn, pressing } from '../../../src/lifter3d/lifts/family-presses.js';
import { lying, PRESS } from '../../../src/lifter3d/poses.js';
import { DIAL, SLOTS } from '../../../src/lifter3d/dial-stack.js';

/** The middle of a hand on a handle sits this far from the handle's own middle (lifts/where.ts whereIs). */
const OFF = 0.011;
/** How high the handle of a dumbbell lies: on the floor, on its widest plates, and in its stand (dial-bell.ts STAND: 14 mm under the plates). */
export const LIES = { floor: SLOTS[0].r, stand: SLOTS[0].r + 0.014 };
const at = (kind, w, more ) => ({ kind, at: () => w, ...more });
/** A dumbbell in a hand. small: a light pair with no dial, pounds. */
const inHand = (hand, small ) => ({ kind: 'bell', hand, ...(small && { lb: small, r: 0.048, fixed: true }) });

/**
 * The pose with each named hand round its handle: where the wrist goes is found by trying, as a hand's own hold decides it.
 * to: { L: { at, axis }, .. } the handles, the thumb's end first
 */
export function holding(body, pose, to, rests = null) {
  const down = rests ? settleOn(body, rests) : (p) => ({ pose: p }), sides = Object.keys(to), rested = down({ ...pose, arms: { ...pose.arms, ...Object.fromEntries(sides.map((s) => [s, { ...pose.arms[s], wrist: add(to[s].at, [0, 0.1, 0]), handle: to[s].axis }])) } }).pose;
  const wrist = Object.fromEntries(sides.map((s) => [s, add(to[s].at, [0, 0.1, 0])])), made = () => ({ ...rested, arms: { ...rested.arms, ...Object.fromEntries(sides.map((s) => [s, { curl: 1, level: 1, ...pose.arms[s], wrist: wrist[s], handle: to[s].axis }])) } });
  for (let i = 0; i < 14; i++) { const { grip } = solve(body.rig, made()); for (const s of sides) wrist[s] = add(wrist[s], sub(sub(to[s].at, mul(unit(to[s].axis), OFF)), grip[s].at)); }
  return made();
}

/** Bent down with a flat back, both feet flat: hips back and low, the chest over what he takes. */
export function bent({ hip = [0.27, 0.515], lean = 62, feet = 0.13, toes = 8, look = 0.35 }                                                                            = {}) {
  const t = trunk(lean, { low: -9, high: 4, look }), legs = Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, 0, feet, toes), { apart: 0.2 })]));
  return { hips: hipsAt(hip, t.pelvis), ...t, blades: riding(1, { back: -4, up: -4 }), legs, arms: Object.fromEntries(SIDES.map((s) => [s, { ...limb(swung(s, 4, 8), swung(s, 8, 4)), pole: [0.4, 0, sign(s) * 0.5] }])) };
}
/** Both dumbbells, one beside each foot. on: 'floor' or 'stand'; small: a light pair, pounds. */
export function takeBoth(body, { on = 'stand', small = null, out = 0.335, x = -0.02, ...how } = {}) {
  const lies = (s) => ({ at: [x, small ? 0.052 : LIES[on], sign(s) * out], axis: [1, 0, 0] }), to = { L: lies('L'), R: lies('R') };
  return { pose: holding(body, bent({ ...(small && { hip: [0.27, 0.47], lean: 68 }), ...(on === 'floor' && !small && { hip: [0.27, 0.5], lean: 65 }), ...how }), to), gear: SIDES.map((s) => inHand(s, small)), stands: on === 'stand' && !small ? [to.L, to.R] : [] };
}
/** One dumbbell in the right hand from beside the right foot, the other hand on its thigh. */
export function takeOne(body, { on = 'stand', out = 0.33, x = -0.02 }                                         = {}) {
  const lies = { at: [x, LIES[on], sign('R') * out], axis: [1, 0, 0] }, p = bent(on === 'floor' ? { hip: [0.27, 0.5], lean: 65 } : {});
  p.arms.L = { ...reachTo([-0.2, 0.5, -0.15], [0.3, 0.1, -0.8], openHand([-0.8, -0.4, 0.35], [0, -1, 0.1], 0.15)) };
  return { pose: holding(body, p, { R: lies }), gear: [inHand('R')], stands: on === 'stand' ? [lies] : [], view: { round: 140, up: 8 } };
}
/** The one dumbbell of a goblet squat, on its end between his feet: both hands under the top head. */
export function takeGoblet(body, { x = -0.2 }              = {}) {
  const p = bent({ hip: [0.24, 0.47], lean: 47, feet: 0.228, toes: 18 }), top = 2 * DIAL.half - 0.075;
  for (const s of SIDES) p.arms[s] = reachTo([x + 0.075, top + 0.055, sign(s) * 0.115], [0.5, -0.1, sign(s) * 0.7], openHand([-0.72, -0.62, -sign(s) * 0.32], [0.1, 0.25, -sign(s)], 0.35));
  return { pose: p, gear: [at('bell', { at: [x, DIAL.half, 0], axis: [0, 1, 0] })] };
}
/** The EZ bar on the floor over the middle of his feet, a hand on each outer bend. arms(pose) puts both hands on it (family-arms.ts barCurl); he goes down until its plates stand on the floor. */
export function takeBar(body, arms, gear) {
  const high = 0.102, make = (y, x) => arms(bent({ hip: [x, y], lean: 66 })), barAt = (p) => { const s = solve(body.rig, p); return gear.at(s).at; };
  let y = 0.5, x = 0.27; for (let i = 0; i < 12; i++) { const at_ = barAt(make(y, x)); y -= at_[1] - high; x -= at_[0] + 0.2; }
  return { pose: make(y, x), gear: [gear] };
}
/** On the bench with the left knee and hand, as the row and the kickback stand: the standing knee bends and his right side goes down until his hand is round the dumbbell on the floor. */
export function takeBeside(body, { on = 'stand', small = null }                               = {}) {
  const mid = -0.17, lean = small ? -104 : -101, hips = [0.03, small ? 0.8 : 0.845, mid], lies = { at: [-0.44, small ? 0.052 : LIES[on], mid - 0.27], axis: [1, 0, 0] };
  const p = holding(body, {
    hips, pelvis: facing(lean + 8, { twist: 5 }), chest: facing(lean, { twist: 17 }), head: facing(lean + 16, { twist: 6 }), blades: { back: -6, up: 0 },
    arms: { R: { pole: [1, 0, -0.5] }, L: { ...reachTo([-0.592, 0.458, mid + 0.19], [0.5, 0, 0.8], openHand([-1, 0.03, -0.12], [0.04, -1, -0.11], -0.09)), blade: { back: -5, up: 2 } } },
    legs: { L: { ankle: [0.37, 0.457, mid + 0.1], pole: [-1, -0.2, 0], foot: planted('L', 0, 145) }, R: legTo('R', flat('R', 0.225, 0.36, 16)) },
  }, { R: lies });
  const turned = (v) => [-v[0], v[1], -v[2]];
  return { pose: spin(p, 180), bench: { incline: 0, seat: 0 }, gear: [inHand('R', small)], stands: on === 'stand' && !small ? [{ at: turned(lies.at), axis: [1, 0, 0] }] : [] };
}
/** A pose tipped d degrees about the bench's hinge, as its back pad is, and moved along by x first. */
function tipped(p, d, x) {
  const q = about([0, 0, 1], d), o = [0, BENCH.top, 0], P = (v) => add(turn(q, sub(add(v, [x, 0, 0]), o)), o), D = (v) => turn(q, v), each = (g, f) => Object.fromEntries(SIDES.map((s) => [s, f(g[s])]));
  return { ...p, hips: P(p.hips), pelvis: qmul(q, p.pelvis), chest: qmul(q, p.chest), head: qmul(q, p.head), legs: each(p.legs, (l) => ({ ankle: P(l.ankle), pole: D(l.pole), foot: qmul(q, l.foot) })), arms: each(p.arms, (a) => ({ ...a, wrist: P(a.wrist), pole: D(a.pole), hand: { point: D(a.hand.point), palm: D(a.hand.palm) } })) };
}
/** On both knees and both hands on the bench set for the leg curl: knees to the high end, his head to the low one. */
export function onAllFours() {
  const legs = Object.fromEntries(SIDES.map((s) => [s, { ankle: [0.37, 0.457, sign(s) * 0.085], pole: [-1, -0.2, 0], foot: planted(s, 0, 145) }]));
  const arms = Object.fromEntries(SIDES.map((s) => [s, reachTo([-0.55, 0.47, sign(s) * 0.12], [0.6, 0, sign(s) * 0.5], openHand([-1, 0.03, 0], [0, -1, 0], -0.05))]));
  return { pose: tipped({ hips: [-0.06, 0.9, 0], pelvis: facing(-80), chest: facing(-78), head: facing(-62), blades: { back: 0, up: 0 }, arms, legs }, 15, 0.76) };
}
/** Sitting on the bench, a dumbbell on end on each thigh. set: its notches; back: he leans back on the pad. up: the side whose knee has gone up, its dumbbell at the shoulder. */
export function onThighs(body, { incline = 0, seat = 0, hips = [-0.1, 0.55, 0], lean = 4, ahead = -0.5, up = null, high = null, hold = null, small = null }                                                                                                                             = {}) {
  const set = { incline, seat }, back = incline >= 60, legs = footing(ahead, 0.17), arms        = {}, to        = {};
  if (up) legs[up] = { ankle: [ahead + 0.1, 0.33, sign(up) * 0.15], foot: planted(up, 6, -12), pole: [-1, 0.9, sign(up) * 0.2] };
  const base = { hips, pelvis: facing(back ? lean - 3 : -2), chest: facing(back ? lean + 1 : -lean), head: facing(-6), blades: { back: 4, up: -2 }, legs, arms: Object.fromEntries(SIDES.map((s) => [s, reachTo([-0.3, 0.8, sign(s) * 0.17], [0.5, -0.4, sign(s) * 0.6])])) };
  const rests = back ? leaning(set, 0) : seatedOn(set, 0.012), rested = settleOn(body, rests)(base), knee = rested.solved.joints;
  for (const s of SIDES) {
    if (s === up && high) { arms[s] = high; continue; }
    const j = knee[s], u = 0.62, on = add(j.hip, mul(sub(j.knee, j.hip), u)); to[s] = { at: add(on, [0, 0.078 + (small ? 0.12 : DIAL.half), 0]), axis: [0.04, -1, 0] };
  }
  const pose = holding(body, { ...rested.pose, arms: { ...rested.pose.arms, ...arms } }, to);
  return { pose, bench: set, gear: SIDES.map((s) => inHand(s, small)), hold };
}
/** Lying back with a dumbbell at the shoulder: one has ridden up with its knee (up: 'R'), the other still stands on its thigh; or both are there and both knees are up (up: 'both'). press: the lift's own low pose. */
export function lyingBack(body, press, { up = 'R', incline = 0, seat = 0, rest, low = 1 }                                                                             = {}) {
  // on a flat bench he is on his way down as the first knee goes up, half sat: lying flat already, his other hand would not reach his thigh
  const set = { incline, seat }, base = settleOn(body, rest)(up !== 'both' && !incline ? lying(low, PRESS, { x: -0.02, lean: 52 }) : press.pose(low, { push: 0, breath: 1, body })).pose, j = solve(body.rig, base).joints, legs = { ...base.legs }, x = j.R.hip[0];
  for (const s of SIDES) if (up === 'both' || s === up) legs[s] = { ankle: [x - 0.36, 0.72, sign(s) * 0.13], foot: planted(s, 4, 8), pole: [-0.5, 1, sign(s) * 0.15] };
  if (up === 'both') return { pose: { ...base, legs }, bench: set, gear: SIDES.map((s) => inHand(s)) };
  const o = up === 'R' ? 'L' : 'R', k = solve(body.rig, { ...base, legs }).joints[o], on = add(k.hip, mul(sub(k.knee, k.hip), 0.36));
  return { pose: holding(body, { ...base, legs, arms: { ...base.arms, [o]: reachTo([0, 0, 0], [0.4, -0.2, sign(o) * 0.8]) } }, { [o]: { at: add(on, [0, 0.085 + DIAL.half, 0]), axis: [0.1, -1, 0] } }), bench: set, gear: SIDES.map((s) => inHand(s)) };
}
export { at, inHand, footing, leaning, lyingOn, pressing, solve, planted, spin, onBall, flat, legTo, swung, way, limb, reachTo, openHand, facing, add, sub, mul, unit, sign, SIDES, trunk, hipsAt, about, qmul, tipped };
