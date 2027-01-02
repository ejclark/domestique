/**
 * Leg extension and lying leg curl on the leg attachment as it really mounts (leg-piece.ts): the bench is one slope, he works at its high end, his
 * knees on the lever's axle. onLegPiece(lift) moves the two plain lifts there; every other lift comes back as it is.
 */
import { add, sub, rad, deg, mix, clamp, turn } from './maths.ts';
import { SIDES, sign, solve, facing } from './rig.ts';
import { spin, reachTo, openHand, BODY, JOINT } from './lifts/kit.ts';
import { legBy } from './lifts/family-core.ts';
import { skinOf } from './lifts/skin.ts';
import { LEG, LEG_BENCH, ROOM, legAt } from './leg-piece.ts';
import { pads, BENCH } from './bench.ts';

const SLOPE = LEG_BENCH.incline, P = pads(LEG_BENCH).back, KNEE = [LEG.pivot[0], LEG.pivot[1] + 0.015], found = new WeakMap();
/** From his shins to the roller: off, from the bone to its middle; down, how far down the shin. */
const FRONT = { off: 0.102, down: 0.315 }, CALF = { off: 0.118, down: 0.345 };
/** The lever's place from the solved legs. face: +1 the roller is on the front of the shin (extension), -1 on the calf. */
const lever = (which, { off, down }, face) => (s) => {
  const { L, R } = s.joints, m = (n, i) => (L[n][i] + R[n][i]) / 2, k = [m('knee', 0), m('knee', 1)], a = [m('ankle', 0), m('ankle', 1)], l = Math.hypot(a[0] - k[0], a[1] - k[1]), d = [(a[0] - k[0]) / l, (a[1] - k[1]) / l], n = [-d[1] * face, d[0] * face];
  const r = [k[0] + d[0] * down + n[0] * off, k[1] + d[1] * down + n[1] * off], v = [r[0] - LEG.pivot[0], r[1] - LEG.pivot[1]], swing = deg(Math.atan2(v[1], v[0])) - LEG[which].at, at = { [which]: clamp(Math.hypot(...v), ...ROOM[which]) }, p = legAt(swing < -90 ? swing + 360 : swing, at);
  return { swing: swing < -90 ? swing + 360 : swing, ...at, points: [p.ext, p.curl, p.horn].flatMap((q) => [[...q, 0.27], [...q, -0.27]]) };
};
/** The hips' height at which the skin of these bones just sinks into the slope. x is what the knees leave them. */
function rest(body, name, make, bones, sunk) {
  const seen = found.get(body) ?? found.set(body, {}).get(body); if (seen[name] !== undefined) return seen[name]; const skin = skinOf(body, bones); let h = 0.72;
  for (let i = 0; i < 6; i++) { let low = Infinity; for (const p of skin.at(solve(body.rig, make(h)))) { const u = (p[0] - P.from[0]) * P.along[0] + (p[1] - P.from[1]) * P.along[1]; if (u > 0 && u < BENCH.back && Math.abs(p[2]) < BENCH.wide / 2) low = Math.min(low, (p[0] - P.from[0]) * P.up[0] + (p[1] - P.from[1]) * P.up[1]); } h -= (low + sunk) / P.up[1]; }
  return (seen[name] = h);
}
/** Where the hips are for hips this high and knees on the axle, and how far the thighs rise to the knees, degrees. The thigh starts at the hip joint, which is not the middle of the hips. face: -1 for a pose written facing the foot end and turned round later. */
const thighs = (h, pelvis, face = 1) => { const [jx, jy] = turn(pelvis, [0, JOINT[1], JOINT[2]]), rise = Math.asin(clamp((KNEE[1] - jy - h) / BODY.thigh, -0.9, 0.9)); return { x: KNEE[0] - BODY.thigh * Math.cos(rise) - face * jx, rise: deg(rise) }; };

/** A shin swinging in its own thigh's plane, given both from the side: the thigh goes out by o, so the shin does as far as it runs along with it. Straight down it hangs straight; straight out it carries on the thigh's line, and the knee's hinge never turns. */
const inPlane = (shin, way, o) => [...shin, o * (shin[0] * way[0] + shin[1] * way[1])];

/** Sitting on the high end, a little back from upright, hands on the handles. Written facing the foot end, then turned round. wrong: 0..1 into the mistake: his seat comes up and he rocks back to swing it. */
function sitting(k, push, h0, body?, wrong = 0) {
  const h = h0 + 0.1 * wrong, pelvis = facing(14 + 16 * wrong), { x, rise } = thighs(h, pelvis, -1), legs: Loose = {}, arms: Loose = {}, hips = [-x, h, 0];
  for (const s of SIDES) { const o = sign(s) * 0.05, a = rad(180 - rise + mix(91 + rise, 8, k)), shin = [Math.cos(a), Math.sin(a)], way = [-Math.cos(rad(rise)), Math.sin(rad(rise))]; legs[s] = legBy(s, hips, pelvis, [...way, o], inPlane(shin, way, o), [shin[1], -shin[0], sign(s) * 0.1], mix(-4, -2, k)); }
  const pose = { hips, pelvis, chest: facing(10 + 2 * push + 20 * wrong), head: facing(4 + 1.5 * push + 8 * wrong), blades: { back: 5 + 3 * push, up: -7 - 2 * push }, legs }, hold = (s) => [-0.85, 0.576, sign(s) * 0.325], bar = [Math.cos(rad(SLOPE)), -Math.sin(rad(SLOPE)), 0];
  let at: Record<string, number[]> = { L: add(hold('L'), [0, 0.08, 0]), R: add(hold('R'), [0, 0.08, 0]) };
  const make = () => ({ ...pose, arms: Object.fromEntries(SIDES.map((s) => [s, reachTo(at[s], [0.9, 0, sign(s) * 0.5], { handle: bar })])) });
  if (body) for (let i = 0; i < 3; i++) { const g = solve(body.rig, make()).grip; at = Object.fromEntries(SIDES.map((s) => [s, add(at[s], sub(hold(s), g[s].at))])); }
  return spin(make(), 180);
}
/** Face down on the slope, head at the low end, hands on the end of the seat. wrong: 0..1 into the mistake: his hips come up off the pad. */
function lying(k, push, h0, breath, wrong = 0) {
  const h = h0 + 0.075 * wrong, pelvis = facing(-90 - SLOPE + 1.5 * push - 10 * wrong), { x, rise } = thighs(h, pelvis), legs: Loose = {}, arms: Loose = {}, hips = [x, h, 0];
  for (const s of SIDES) { const a = rad(rise + mix(8, 100, k)), shin = [Math.cos(a), Math.sin(a)], way = [Math.cos(rad(rise)), Math.sin(rad(rise))], o = sign(s) * 0.03; legs[s] = legBy(s, hips, pelvis, [...way, o], inPlane(shin, way, o), [shin[1], -shin[0], sign(s) * 0.06], mix(2, 12, k)); }
  for (const s of SIDES) arms[s] = reachTo([-0.13, 0.406, sign(s) * 0.182], [-0.2, -0.1, sign(s)], openHand([-0.5, -0.85, -sign(s) * 0.12], [0, -0.1, -sign(s)], 0.85)); // over the edge of the seat, the fingers under it
  return { hips, pelvis, chest: facing(-88 - SLOPE + 3 * breath - 9 * wrong), head: facing(-96 - SLOPE * 0.6), blades: { back: 3, up: 14 }, legs, arms };
}
const EXTENSION = { wrong: 'He comes up off the seat and rocks back to swing the weight.', bench: LEG_BENCH, faces: 'head', gear: [{ kind: 'legs', side: 10, at: lever('ext', FRONT, 1) }, { kind: 'toes' }], hands: undefined,
  track: (s) => [...legAt(lever('ext', FRONT, 1)(s).swing).ext, 0], pose: (k, { push, body, wrong }) => sitting(k, push, rest(body, 'ext', (h) => sitting(0, 0, h), /root|pelvis|upperleg01/, 0.02), body, wrong) };
const CURL = { wrong: 'His hips lift off the pad.', bench: LEG_BENCH, faces: 'foot', gear: [{ kind: 'legs', side: 10, at: lever('curl', CALF, 1) }, { kind: 'toes' }], hands: undefined,
  track: (s) => [...legAt(lever('curl', CALF, 1)(s).swing).curl, 0], pose: (k, { push, breath, body, wrong }) => lying(k, push, rest(body, 'curl', (h) => lying(0, 0, h, 1), /spine|root|pelvis|upperleg/, 0.026), breath, wrong) };
const NEW = { 'leg-extension': EXTENSION, 'leg-curl': CURL };
export const onLegPiece = (lift) => (NEW[lift?.id] ? { ...lift, ...NEW[lift.id] } : lift);
