/**
 * How a whole body answers a weight, laid over every lift's own pose: he sets himself before it moves, holds his breath through the
 * hard part, leans a hair against the weight so the middle of him and it stays over his feet, his knees soften, his neck sets.
 * His shoulders are not in it: what hangs from them weighs the same all rep long, so they stay where the lift's own pose has them
 * (Eric, Dec 26, on the curl: "the shoulders drop, and then like rise up ... it feels unnatural with how the weight would be like bearing on the body"). All of it is worked out from how hard the muscle works at each moment, so no lift writes its own.
 * No page here. The numbers are ours; MOST keeps them too small to teach cheating.
 */
import { add, mul, mix, clamp, qmul, qinv } from '../maths.js';
import { SIDES, sign, facing } from '../rig.js';

/** The most each part may give, degrees or metres. lean: the trunk against the weight; sway: the hips over the feet; low: the knees softening; drive: how far the knees press out in a lying lift; stir: the hips of someone on one knee giving; late: how far one hand trails the other. */
export const MOST = { lean: 1, sway: 0.006, ribs: 3.6, breath: 3.2, nod: 3, low: 0.003, late: 0.03, drive: 0.09, stir: 0.006 };
/** How far out the weight goes, metres, before most of the lean against it is there: he follows it all the way, he never runs into a stop. */
const LEANS = 0.04;
/** Share of the body's weight in each part and where along it (Winter's table). */
const MASS = { trunk: 0.497, head: 0.081, upper: 0.028, fore: 0.022, thigh: 0.1, shank: 0.0465, foot: 0.0145 }, HIM = 75;

/** The common middle of him and what he holds, metres. held: [{ at, kg }] */
export function middleOf(solved, held = []) {
  const J = solved.joints; let sum = [0, 0, 0], all = 0; const put = (m, a, b = a, t = 0) => { sum = add(sum, mul(add(mul(a, 1 - t), mul(b, t)), m)); all += m; };
  put(MASS.trunk, J.hips, J.neck, 0.5); put(MASS.head, J.head);
  for (const s of SIDES) { const j = J[s]; put(MASS.upper, j.shoulder, j.elbow, 0.44); put(MASS.fore, j.elbow, j.wrist, 0.68); put(MASS.thigh, j.hip, j.knee, 0.43); put(MASS.shank, j.knee, j.ankle, 0.43); put(MASS.foot, j.ankle); }
  for (const h of held) put(h.kg / HIM, h.at);
  return mul(sum, 1 / all);
}
/** Round-the-clock smoothing: every value becomes the middle of its neighbours, `wide` steps each way. */
const soften = (list, wide) => { const n = list.length, w = Array.from({ length: 2 * wide + 1 }, (_, i) => Math.exp(-0.5 * ((i - wide) / (wide / 2 || 1)) ** 2)), all = w.reduce((a, b) => a + b); return list.map((_, i) => w.reduce((a, v, d) => a + v * list[(i + d - wide + n * 4) % n], 0) / all); };
const tip = (d) => qmul(facing(d), qinv(facing(0)));

/**
 * The answer of a body to a set of reps.
 * clock(sec) -> { k, phase, breath, hard: 0..1 how hard this place in the rep is, tired: 1 or more } over `total` seconds; drift(k): how far
 * forward of its place at k 0 the common middle has gone, metres (null when something other than his feet holds him).
 */
export function bracing({ clock, total, drift = null }) {
  const STEP = 1 / 40, n = Math.max(8, Math.round(total / STEP)), wide = (s) => Math.max(1, Math.round((s * n) / total));
  const rows = Array.from({ length: n }, (_, i) => clock((i / n) * total));
  const raw = rows.map(({ phase, hard, tired }) => ({ set: 0.45 + 0.55 * hard, up: 0.45 + 0.55 * hard, hold: 0.25 + 0.4 * hard, down: 0.25 + 0.4 * hard }[phase] * tired));
  const quick = soften(raw, wide(0.14)), slow = soften(raw, wide(0.3)), air = soften(rows.map((r) => r.breath), wide(0.22)), out = soften(rows.map((r) => (drift ? drift(r.k) : 0)), wide(0.16));
  const read = (list, sec) => { const x = ((((sec / total) % 1) + 1) % 1) * n, i = Math.floor(x); return mix(list[i % n], list[(i + 1) % n], x - i); };
  /** At a second: effort, the slower part of it, the breath, and how far out the weight is, which his hips answer a moment ahead, his trunk with it and his head last. */
  return (sec) => ({ effort: read(quick, sec + 0.06), after: read(slow, sec - 0.05), breath: read(air, sec), drift: read(out, sec + 0.02), hips: read(out, sec + 0.12), last: read(out, sec - 0.08) });
}

/** Put it on a pose. how: { lean, breath } scales for one lift (0 leaves that part out). shrugs: 1 for the one lift whose shoulders still go up and down with the effort, until its own pose is put right (lifts/incline-curl.js). stands: only his feet hold him; lies: a pad or the floor does. */
export function braced(pose, b, { stands, lies, how = {} } = {}) {
  const { lean: L = 1, breath: B = 1, shrugs = 0 } = how, e = clamp(b.effort, 0, 1.3), full = b.breath - 0.5;
  // against the weight: his hips go back over his heels first, then the trunk, then the head, never as one plate
  const lean = (d) => (stands ? MOST.lean * Math.tanh(d / LEANS) * L : 0), back = lean(b.drift), first = lean(b.hips), sway = stands ? MOST.sway * Math.tanh(b.hips / LEANS) * L : 0;
  // breath in lifts the ribs, bracing draws them down over the pelvis
  const ribs = MOST.breath * full * 2 * 0.5 * B - MOST.ribs * (e - 0.4) * B, hips = pose.hips, blades = shrugs ? { back: (pose.blades?.back ?? 0) + 7 * (e - 0.3), up: (pose.blades?.up ?? 0) + 1.4 * full + 22 * (b.after - 0.55) } : pose.blades;
  return {
    ...pose, hips: stands ? add(hips, [sway, -MOST.low * clamp(e) * L, 0]) : lies ? hips : add(hips, [0, -MOST.stir * clamp(b.after), 0]),
    legs: stands ? pose.legs : Object.fromEntries(SIDES.map((s) => { const l = pose.legs[s]; return [s, { ...l, pole: add(l.pole, [0, 0, sign(s) * MOST.drive * (b.after - 0.4) * L]) }]; })), // feet press the floor: the knees open a finger's width
    pelvis: qmul(tip(first * 0.4 - 0.8 * ribs * (stands ? 1 : 0)), pose.pelvis), chest: qmul(tip(back + ribs), pose.chest),
    head: qmul(tip(lean(b.last) * 0.3 + ribs * 0.3 - MOST.nod * (b.after - 0.45)), pose.head ?? pose.chest),
    blades, curve: pose.curve ?? [0.03, 0.2, 0.48, 0.8, 1],
  };
}
/**
 * How tight each muscle that isn't the lift's own is held, 0..1, for the skin to show: the belt of the trunk, seat and legs under a
 * standing man, the grip and the neck. fill: 0..1 how full his chest is.
 */
export function tension(b, { stands, grips }) {
  const e = clamp(b.effort), a = clamp(b.after);
  return { core: 0.2 + 0.7 * e, back: 0.15 + 0.5 * e, glutes: stands ? 0.1 + 0.6 * e : 0.1 + 0.2 * e, quads: stands ? 0.1 + 0.4 * a : 0.05, hamstrings: stands ? 0.1 + 0.3 * a : 0.05, calves: stands ? 0.1 + 0.35 * a : 0.05, forearms: grips ? 0.45 + 0.5 * e : 0.05, shoulders: 0.1 + 0.4 * e, neck: 0.1 + 0.6 * a, fill: clamp(b.breath) };
}

