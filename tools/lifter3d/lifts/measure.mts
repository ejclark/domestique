#!/usr/bin/env node
/**
 * Holds a lift's motion to what a body and a weight can do and to its technique sheet, all read off the solved body, never off its settings.
 *   node tools/lifter3d/lifts/measure.mts curl [rdl ...]        misses and the main readings
 *   node tools/lifter3d/lifts/measure.mts curl --read           every reading at 0, .25, .5, .75, 1
 *   node tools/lifter3d/lifts/measure.mts curl --plot out.svg   the weight's path and speed
 *   --json for a machine
 */
import { writeFileSync } from 'node:fs';
import { readBody } from '../body.mts';
import { sign, SIDES } from '../../../src/lifter3d/rig.ts';
import { add, sub, mul, dot, len, unit, turn, qmul, about, between, clamp } from '../../../src/lifter3d/maths.ts';
import { BENCH, pads } from '../../../src/lifter3d/bench.ts';
import { loadLifts, FILES } from '../../../src/lifter3d/lifts/index.ts';
import { perform } from '../../../src/lifter3d/lifts/move.ts';
import { whereIs } from '../../../src/lifter3d/lifts/where.ts';
import { skinOf } from '../../../src/lifter3d/lifts/skin.ts';
import { readJoints, overLimit, WRIST } from '../limits.ts';
import { UNIT, SOLE } from '../../../src/lifter3d/lifts/kit.ts';
import { onLegPiece } from '../../../src/lifter3d/leg-lifts.ts';
import { SHEETS, type Sheet } from '../../strength/sheets.ts';

export const body = await readBody();
const UP = [0, 1, 0], FOOT = body.info.foot, ANK = body.rig.head('foot.L');

/** A lift done across the bench, turned back so he faces -x like the rest: the readings are all taken there. */
export function unturned(s, { turned }) {
  if (!turned) return s;
  const q = about(UP, -turned.by), c = [turned.at[0], 0, turned.at[1]], P = (p) => add(turn(q, sub(p, c)), c), Q = (r) => qmul(q, r);
  const joints = Object.fromEntries(Object.entries(s.joints).map(([n, v]) => [n, Array.isArray(v) ? P(v) : Object.fromEntries(Object.entries(v).map(([m, w]) => [m, P(w)]))]));
  return { bones: s.bones.map((b) => ({ p: P(b.p), q: Q(b.q) })), joints, grip: Object.fromEntries(SIDES.map((d) => [d, { at: P(s.grip[d].at), axis: turn(q, s.grip[d].axis), q: Q(s.grip[d].q) }])), off: s.off };
}
/** The body as directions in the lifter's own terms: f the way he faces, u up, o out to that limb's own side. */
export function solid(world, lift) {
  const s = unturned(world, lift);
  const face = lift.faces === 'head' ? 1 : -1, B = (n) => s.bones[body.rig.at[n]];
  // o: away from the other side of the body
  const L = s.joints.L, R = s.joints.R, side = Math.sign((L.shoulder[2] + L.hip[2]) - (R.shoulder[2] + R.hip[2])) || 1;
  const bends = (lift.gear ?? []).find((g) => g.kind === 'toes'), toes = bends && whereIs(bends, world, 0);
  const v = (d, k) => [d[0] * face, d[1], d[2] * (k === 'L' ? side : -side)];
  const limbs = Object.fromEntries(SIDES.map((k) => {
    const j = s.joints[k], fq = B(`foot.${k}`).q, foot = (x, z) => add(j.ankle, turn(fq, [sign(k) * (x - ANK[0]), -ANK[1], z - ANK[2]])), mid = (FOOT.x[0] + FOOT.x[1]) / 2, up = toes ? (toes.lift(k, 0) * Math.PI) / 180 : 0, tip = FOOT.z[1] - 0.15; // a shoe that bends at the ball
    return [k, { upper: v(sub(j.elbow, j.shoulder), k), fore: v(sub(j.wrist, j.elbow), k), hand: v(sub(j.wrist, j.shoulder), k), thigh: v(sub(j.knee, j.hip), k), shin: v(sub(j.ankle, j.knee), k), toe: up ? add(j.ankle, turn(fq, [sign(k) * (mid - ANK[0]), tip * Math.sin(up) - ANK[1], 0.15 + tip * Math.cos(up) - ANK[2]])) : foot(mid, FOOT.z[1]), ball: foot(mid, 0.15), heel: foot(mid, FOOT.z[0]), axis: v(s.grip[k].axis, k) }];
  }));
  const up = (q) => { const d = turn(q, [0, 1, 0]); return [d[0] * face, d[1], lift.sideways ? d[2] * (lift.near === 'R' ? -side : side) : 0]; }; // sideways: he leans to his near side, so the lean is read there
  const low = up(B('root').q), high = up(B('spine01').q), neck = up(B('head').q), trunk = sub(s.joints.neck, s.joints.hips);
  const near = lift.near ?? (L.shoulder[2] > R.shoulder[2] ? 'L' : 'R');
  return { s, world, face, low, high, neck, torso: mul(unit([low[0] + high[0], low[1] + high[1], low[2] + high[2]]), len(trunk) * 0.97), near: limbs[near], far: limbs[near === 'L' ? 'R' : 'L'], names: { near, far: near === 'L' ? 'R' : 'L' }, limbs, v };
}
const DOWN = [0, -1, 0], deg = (r) => (r * 180) / Math.PI;
const frontOf = (t) => [t[1], -t[0], 0].map((x) => x / len(t)); // square to the trunk, on the belly's side
const MASS = { trunk: 0.497, head: 0.081, upper: 0.028, fore: 0.022, thigh: 0.1, shank: 0.0465, foot: 0.0145 }; // Winter's table, as in test/strength/technique-measure.ts
/** The common middle of him and the weight, and the feet he stands on. kg is the weight against a made-up 75 kg lifter. */
export function middle(S, lift, k = 0) {
  const { s } = S, J = s.joints, at = (a, b, t) => add(a, mul(sub(b, a), t)); let sum = [0, 0, 0], all = 0;
  const put = (m, p) => { sum = add(sum, mul(p, m)); all += m; };
  put(MASS.trunk, at(J.hips, J.neck, 0.5)); put(MASS.head, J.head);
  for (const d of SIDES) { const j = J[d]; put(MASS.upper, at(j.shoulder, j.elbow, 0.44)); put(MASS.fore, at(j.elbow, j.wrist, 0.68)); put(MASS.thigh, at(j.hip, j.knee, 0.43)); put(MASS.shank, at(j.knee, j.ankle, 0.43)); put(MASS.foot, at(S.limbs[d].heel, S.limbs[d].toe, 0.5)); }
  const heavy = (lift.gear ?? []).filter((g) => ['bell', 'bar'].includes(g.kind)); for (const g of heavy) put((lift.kg ?? 0) / 75 / heavy.length, whereIs(g, s, k).at);
  const mid = mul(sum, 1 / all), floor = [];
  for (const d of SIDES) for (const p of [S.limbs[d].heel, S.limbs[d].ball, S.limbs[d].toe]) if (p[1] < (lift.ground ?? 0) + 0.02) floor.push(p);
  return { mid, floor };
}
/** How far that middle is outside his feet, front to back and side to side: [{ by, n }], empty while he stands. */
export function tipping(S, lift, k) {
  const { mid, floor } = middle(S, lift, k); if (!floor.length) return [];
  const caught = (lift.gear ?? []).some((g) => g.kind === 'wall') ? 0.05 : 0; // a palm on the wall ahead of him catches a small tip forward, never one back
  return ([[0, 'front to back', 0.02], [2, 'side to side', 0]] as const).map(([a, n, m]) => { const lo = Math.min(...floor.map((p) => p[a])) - (a === 2 ? 0.045 : 0), hi = Math.max(...floor.map((p) => p[a])) + (a === 2 ? 0.045 : 0); return { by: Math.max(lo + m - (a === 0 ? caught : 0) - mid[a], mid[a] - hi + m), n }; }).filter((t) => t.by > 0);
}
export const MEASURES = {
  armToTorso: (S, k) => between(S[k].upper, mul(S.torso, -1)),
  elbowBend: (S, k) => between(S[k].upper, S[k].fore),
  armOffHang: (S, k) => between(S[k].upper, DOWN),
  foreOffUpright: (S, k) => { const v = [S[k].fore[0], S[k].fore[1], 0]; return Math.min(between(v, UP), between(v, DOWN)); },
  // a weight that lies on him between two hands is itself what must stay put, so it is read there and not at the wrist, and from the top of the trunk's line, where the sheet's drawing has its shoulder: this body's shoulder joint is 10 cm lower
  handDownTorso: (S, k, first, lift, t) => { const g = (lift.gear ?? []).find((x) => x.lies), v = g ? sub(whereIs(g, S.s, t).at, S.s.joints.neck) : S[k].hand, way = g ? [v[0] * S.face, v[1], 0] : v; return -dot(way, S.torso) / len(S.torso) ** 2; },
  handFromChest: (S, k) => dot(S[k].hand, frontOf(S.torso)) / (len(S[k].upper) + len(S[k].fore)),
  handAhead: (S, k) => S[k].hand[0] / UNIT,
  // how far the hand has gone since the rep began, level with the floor, as the sheets mean it (test/strength/technique-measure.ts)
  travel: (S, k, first) => ((S.s.joints[S.names[k]].wrist[0] - first.s.joints[first.names[k]].wrist[0]) * S.face) / UNIT,
  elbowBehind: (S, k) => -dot(S[k].upper, frontOf(S.torso)) / UNIT,
  torsoLean: (S) => between(S.torso, UP) * (S.torso[0] + Math.abs(S.torso[2]) < 0 ? -1 : 1),
  backBend: (S) => between(S.low, S.high),
  headOff: (S) => between(S.high, S.neck),
  torsoSway: (S, k, first) => between(S.torso, first.torso),
  armSway: (S, k, first) => between(S[k].upper, first[k].upper),
  kneeBend: (S, k) => between(S[k].thigh, S[k].shin),
  hipBend: (S, k) => 180 - between(S.torso, S[k].thigh),
  thighOverLevel: (S, k) => -deg(Math.asin(clamp(S[k].thigh[1] / len(S[k].thigh), -1, 1))),
  shinLean: (S, k) => deg(Math.atan2(-S[k].shin[0], -S[k].shin[1])),
  heelUp: (S, k) => (S[k].heel[1] - S[k].toe[1]) / UNIT,
  // along the foot, 0 heel to 1 toe, heel up or not, as the sheets mean it (test/strength/technique-measure.ts)
  balance: (S, k, first, lift, t) => { const { mid, floor } = middle(S, lift, t); if (!floor.length) return NaN; const x = SIDES.filter((d) => [S.limbs[d].heel, S.limbs[d].ball, S.limbs[d].toe].some((p) => floor.includes(p))).flatMap((d) => [S.limbs[d].heel[0] * S.face, S.limbs[d].toe[0] * S.face]), lo = Math.min(...x), hi = Math.max(...x); return (mid[0] * S.face - lo) / (hi - lo); },
  handleOffAcross: (S, k) => Math.min(between(S[k].axis, [0, 0, 1]), between(S[k].axis, [0, 0, -1])),
  handleSideways: (S, k) => 90 - Math.min(between(S[k].axis, [0, 0, 1]), between(S[k].axis, [0, 0, -1])),
  handsApart: (S) => { const J = S.s.joints; return Math.abs(J.L.wrist[2] - J.R.wrist[2]) / Math.abs(J.L.shoulder[2] - J.R.shoulder[2]); },
  kneeOverFoot: (S, k) => { const n = S.names[k], j = S.s.joints[n], o = sign(n) * (Math.sign(S.s.joints.L.hip[2] - S.s.joints.R.hip[2])); return ((j.knee[2] - j.ankle[2]) * o) / ((S[k].toe[2] - j.ankle[2]) * o); },
  feetApart: (S) => { const J = S.s.joints; return Math.abs(J.L.ankle[2] - J.R.ankle[2]) / Math.abs(J.L.shoulder[2] - J.R.shoulder[2]); },
};
const off = (v, { min = -Infinity, max = Infinity }) => Math.max(min - v, v - max, 0), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);
const range = ({ min, max }: { min?: number, max?: number }) => (min === undefined ? `up to ${max}` : max === undefined ? `${min} or more` : `${min} to ${max}`);
const allSkin = skinOf(body, /./, { every: 2 });

/** What a lift gets wrong, in words; track: the way of its weight, moment by moment. */
type Miss = { check: string, reads: string, wants: string, aim?: number, guards?: string, fault?: string, backing?: string };
type Told = { id: string, sheet: Miss[], body: Miss[], skipped: string[], reads: object, track?: { t: number, k: number, push: number, load: number, p: number[], speed: number }[] };
/** Everything a lift gets wrong: { sheet: [...], body: [...], reads: {...} }. */
export function report(lift) {
  const show = perform(lift, body), out: Told = { id: lift.id, sheet: [], body: [], skipped: [], reads: {} }, memo = new Map();
  const S = (k) => { if (!memo.has(k)) memo.set(k, solid(show.by(k), lift)); return memo.get(k); }, first = S(0), sheet: Sheet = SHEETS[lift.id];
  // ---- the technique sheet: its numbers were written for the drawings, and are read here off the 3D body
  for (const c of sheet?.checks ?? []) {
    if (typeof c.at === 'string') { out.skipped.push(`${c.measure} at ${c.at}`); continue; }
    const at = Array.isArray(c.at) ? STEPS.map((u) => c.at[0] + (c.at[1] - c.at[0]) * u) : [c.at]; let worst = null;
    for (const k of at) for (const d of c.side ? [c.side] : ['near', 'far']) { const v = MEASURES[c.measure](S(k), d, first, lift, k); if (Number.isNaN(v)) continue; const by = off(v, c); if (by > 0 && (!worst || by > worst.by)) worst = { by, v, k, d }; }
    if (worst) out.sheet.push({ check: `${c.measure} at ${c.at}${c.side ? ` (${c.side})` : ''}`, reads: `${r2(worst.v)} (${worst.d}, k ${r2(worst.k)})`, wants: range(c), aim: c.aim, guards: c.guards, fault: c.fault, backing: c.backing });
  }
  const bad = (what, reads, wants) => out.body.push({ check: what, reads, wants });
  // ---- a body: nothing out of reach, no joint past where a person's goes, planted things planted
  const J = (k) => S(k).s.joints, most = (f) => Math.max(...STEPS.map<number>(f)), spread = (f) => { const p = STEPS.map(f); return Math.max(...p.map((a) => len(sub(a, p[0])))); };
  for (const d of SIDES) {
    const miss = most((k) => Math.max(S(k).s.off[d].wrist, S(k).s.off[d].ankle)); if (miss > 0.004) bad(`${d} hand or foot misses its mark`, `${r1(miss * 100)} cm`, 'under 0.4 cm');
    const wr = most((k) => S(k).s.off[d].wristBend);
    const holds = lift.gear?.some((g) => g.hand === d || g.hand === 'both'), wrist = holds ? lift.wristMost ?? WRIST.holding : WRIST.empty; if (wr > wrist) bad(`${d} wrist bends`, r1(wr), `up to ${wrist}`); // an empty hand leaning on a wall or a floor bends further
    if ((lift.still ?? ['feet']).some((w) => w === 'feet' || w === `${d} foot`)) { const m = Math.min(spread((k) => J(k)[d].ankle), spread((k) => S(k).limbs[d].ball)); /* a foot up on its ball turns over it */ if (m > 0.002) bad(`${d} foot slides`, `${r1(m * 100)} cm`, 'planted'); }
    if ((lift.still ?? []).includes('elbows')) { const m = spread((k) => J(k)[d].elbow); if (m > (lift.elbowMost ?? 0.03)) bad(`${d} elbow wanders`, `${r1(m * 100)} cm`, `under ${r1((lift.elbowMost ?? 0.03) * 100)} cm`); }
    const under = Math.min(...STEPS.map((k) => Math.min(S(k).limbs[d].heel[1], S(k).limbs[d].toe[1], S(k).limbs[d].ball[1]))); if (under < -0.012 && !lift.ground) bad(`${d} shoe goes through the floor`, `${r1(under * 100)} cm`, '0');
  }
  // every joint inside what a person's does (limits.ts), the furthest it goes in the rep
  const past: Loose = {}; for (const k of STEPS) for (const o of overLimit(readJoints(body.rig, S(k).world))) { const n = `${o.side} ${o.joint} ${o.way} too far`.trim(); if (!(past[n]?.by >= o.by)) past[n] = { ...o, k }; }
  for (const [n, o] of Object.entries(past)) bad(n, `${r1(o.reads)} at k ${o.k}`, `up to ${o.most}`);
  if ((lift.still ?? []).includes('hips')) { const m = spread((k) => J(k).hips); if (m > 0.012) bad('hips move', `${r1(m * 100)} cm`, 'under 1.2 cm'); }
  // ---- balance: he and the weight over his feet, front to back and side to side
  if (lift.stands) { let worst = null; for (const k of STEPS) for (const t of tipping(S(k), lift, k)) if (!worst || t.by > worst.by) worst = { ...t, k }; if (worst) bad(`he would tip over ${worst.n}`, `${r1(worst.by * 100)} cm outside his feet at k ${worst.k}`, 'inside'); }
  // ---- nothing passes through anything: his skin against pads, floor and the weights
  const deepest: Loose = {}, note = (what, d, k, bone) => { if (d > 0.012 && d > (deepest[what]?.d ?? 0)) deepest[what] = { d, k, bone }; };
  for (const k of [0, 0.2, 0.4, 0.6, 0.8, 1]) passing(S(k), lift, k, note);
  for (const [what, { d, k }] of Object.entries(deepest)) bad(what, `${r1(d * 100)} cm at k ${k}`, 'touching at most');
  // ---- the weight's way: slower down than up, no jerk, no kink
  const N = 200, dt = show.total / N, hand = lift.near ?? S(0).names.near, w = Array.from({ length: N }, (_, i) => { const m = show.at(i * dt); m.solved = unturned(m.solved, lift); const g = (lift.gear ?? []).find((x) => ['bell', 'bar'].includes(x.kind)), G = g && whereIs(g, m.solved, m.k); return { t: i * dt, k: m.k, push: m.push, load: m.load, p: G ? G.at : lift.track ? lift.track(m.solved) : m.solved.grip[hand].at }; });
  const speed = w.map((_, i) => len(sub(w[(i + 1) % N].p, w[(i + N - 1) % N].p)) / (2 * dt)), jerk = Math.max(...speed.map((v, i) => Math.abs(v - speed[(i + 1) % N]) / dt)), clock = show.clock.beat;
  const p0 = w.reduce((a, b) => (b.k < a.k ? b : a)).p, p1 = w.reduce((a, b) => (b.k > a.k ? b : a)).p, line = sub(p1, p0);
  out.reads = { seconds: clock, moves: { forward: r1(line[0] * first.face * 100), up: r1(line[1] * 100), side: r1(line[2] * 100) }, pathCm: r1(speed.reduce((a, v) => a + v * dt, 0) * 50), topSpeed: r1(Math.max(...speed) * 100), greenLow: r2(Math.min(...w.map((x) => x.load))), greenHigh: r2(Math.max(...w.map((x) => x.load))) };
  if (clock.down < clock.up * 1.2) bad('not slower down than up', `${clock.down} s down, ${clock.up} s up`, 'at least 1.2 times'); if (jerk > 6) bad('the weight jerks', `${r1(jerk)} m/s²`, 'up to 6');
  out.track = w.map((x, i) => ({ ...x, speed: speed[i] }));
  return out;
}
/** Tells note(what, metres deep, k, bone) all that goes into something else at this moment: his skin, the pads, the floor, the weights. skin: which points of him to look at. */
export function passing(S, lift, k, note, skin = allSkin, bones = skin.pick.map((_, n) => skin.bone(n))) {
  const s = S.world, pts = skin.at(s), gear = (lift.gear ?? []).filter((g) => g.kind === 'bell').map((g) => ({ g, w: whereIs(g, s, k) })), P = lift.bench ? pads(lift.bench) : null;
  pts.forEach((p, n) => {
    const b = bones[n], foot = /foot|toe/.test(b), hand = /wrist|finger|metacarpal/.test(b);
    if (!foot) note(`${part(b)} through the floor`, -p[1] - 0.004, k, b);
    if (P) for (const [name, pad] of Object.entries(P)) { const v = sub(p, pad.from), a = dot(v, pad.along), h = dot(v, pad.up); if (a > 0.02 && a < pad.long - 0.02 && Math.abs(p[2]) < BENCH.wide / 2 - 0.02 && h < 0 && h > -BENCH.thick - (hand ? 0 : 0.05)) note(`${part(b)} into the ${name} pad`, hand ? Math.min(-h, h + BENCH.thick, BENCH.wide / 2 - Math.abs(p[2])) : -h - 0.012, k, b); } // a hand may hold the pad's edge from under
    if (!hand) for (const { w, g } of gear) { const v = sub(p, w.at), a = dot(v, unit(w.axis)), r = len(sub(v, mul(unit(w.axis), a))); const z = g.size ?? 1; if (Math.abs(a) > 0.066 * z && Math.abs(a) < 0.145 * z) note(`${part(b)} inside a dumbbell`, (g.r ?? 0.082) * z - r, k, b); }
  });
  const [a, b] = gear; if (a && b) { const d = len(sub(a.w.at, b.w.at)); if (d < 0.15 && Math.abs(dot(unit(a.w.axis), unit(b.w.axis))) > 0.8) { const along = Math.abs(dot(sub(a.w.at, b.w.at), unit(a.w.axis))), across = Math.sqrt(Math.max(d * d - along * along, 0)); if (along < 0.29 && across < 0.16) note('the two dumbbells into each other', 0.164 - across, k, ''); } else if (Math.abs(dot(unit(a.w.axis), unit(b.w.axis))) > 0.9) { const v = sub(a.w.at, b.w.at), along = Math.abs(dot(v, unit(a.w.axis))), across = Math.sqrt(Math.max(len(v) ** 2 - along * along, 0)); if (along < 0.29 && across < 0.15) note('the two dumbbells into each other', 0.164 - across, k, ''); } }
  for (const { w, g } of gear) { const low = w.at[1] - (g.r ?? 0.082) * Math.sqrt(1 - unit(w.axis)[1] ** 2) - 0.146 * Math.abs(unit(w.axis)[1]); note('a dumbbell through the floor', -low, k, ''); }
  // a dumbbell against the pads: points round its plates, inside a pad's slab
  if (P) for (const { w, g } of gear) for (const e of rim(w, g)) for (const [name, pad] of Object.entries(P)) { const v = sub(e, pad.from), a = dot(v, pad.along), h = dot(v, pad.up); if (a > 0 && a < pad.long && Math.abs(e[2]) < BENCH.wide / 2 && h < 0 && h > -BENCH.thick) note(`a dumbbell into the ${name} pad`, Math.min(-h, h + BENCH.thick, pad.long - a), k, ''); }
  // a bar across the body: at every place along it, is it between the front and the back of him?
  if (!lift.bench && lift.gear?.some((g) => g.kind === 'bar')) {
    const s = S.s, w = whereIs(lift.gear.find((g) => g.kind === 'bar'), s, k), near = skin.at(s).map((p, n) => [p, bones[n]]).filter(([p, b]) => Math.abs(p[1] - w.at[1]) < 0.02 && !/wrist|finger|metacarpal|lowerarm/.test(b));
    for (let z = -0.3; z <= 0.3; z += 0.04) { const x = near.filter(([p]) => Math.abs(p[2] - z) < 0.025).map(([p]) => p[0]); if (x.length > 3) note('the bar through him', Math.min(Math.max(...x) - w.at[0], w.at[0] - Math.min(...x)) + 0.0135, k, ''); }
  }
}
/** Points all over a dumbbell's plates. */
const rim = (w, g) => { const z = g.size ?? 1, r = (g.r ?? 0.082) * z, a = unit(w.axis), x = unit(Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]), y = [a[1] * x[2] - a[2] * x[1], a[2] * x[0] - a[0] * x[2], a[0] * x[1] - a[1] * x[0]]; return [-0.14, -0.1, -0.07, 0.07, 0.1, 0.14].flatMap((e) => [0.5, 1].flatMap((q) => Array.from({ length: 16 }, (_, i) => add(add(w.at, mul(a, e * z)), add(mul(x, q * r * Math.cos((i * Math.PI) / 8)), mul(y, q * r * Math.sin((i * Math.PI) / 8))))))); };
const part = (b) => (/upperleg/.test(b) ? 'thigh' : /lowerleg/.test(b) ? 'shin' : /upperarm|shoulder|clavicle/.test(b) ? 'upper arm' : /lowerarm/.test(b) ? 'forearm' : /wrist|finger|metacarpal/.test(b) ? 'hand' : /neck|head/.test(b) ? 'head' : /foot|toe/.test(b) ? 'foot' : /pelvis|root|spine05/.test(b) ? 'hips' : 'trunk');
void SOLE; void FILES;

if (process.argv[1]?.endsWith('lifts/measure.mts')) {
  const args = process.argv.slice(2), opt = (n) => args.includes(n), plot = args.indexOf('--plot'), ids = args.filter((a, i) => !a.startsWith('--') && (plot < 0 || i !== plot + 1));
  const lifts = await loadLifts(ids.length ? ids : undefined); let fails = 0;
  for (const id of ids.length ? ids : FILES) {
    const r = report(onLegPiece(lifts[id])); fails += r.sheet.length + r.body.length;
    if (opt('--json')) { const { track, ...rest } = r; console.log(JSON.stringify(rest)); void track; continue; }
    console.log(`\n${id}: ${r.sheet.length + r.body.length ? `${r.body.length} body, ${r.sheet.length} sheet misses` : 'all checks hold'}   ${JSON.stringify(r.reads)}`);
    for (const m of r.body) console.log(`  BODY  ${m.check}: ${m.reads}, wants ${m.wants}`);
    for (const m of r.sheet) console.log(`  SHEET ${m.check}: ${m.reads}, wants ${m.wants}${m.aim !== undefined ? ` (aim ${m.aim})` : ''} | ${m.fault} [${m.guards}, ${m.backing}]`);
    if (opt('--read')) { const show = perform(lifts[id], body), f = solid(show.by(0), lifts[id]); for (const [n, fn] of Object.entries(MEASURES)) console.log(`  ${n.padEnd(16)}`, ['near', 'far'].map((d) => [0, 0.25, 0.5, 0.75, 1].map((k) => String(r1(fn(solid(show.by(k), lifts[id]), d, f, lifts[id], k))).padStart(7)).join('')).join('   |')); }
    if (plot >= 0) {
      const w = r.track, X = (i) => 60 + (i / w.length) * 700, top = Math.max(...w.map((x) => x.speed)), xs = w.map((x) => x.p[0]), ys = w.map((x) => x.p[1]), k = 380 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 0.05), line = (f, c, y0, h) => `<path fill="none" stroke="${c}" stroke-width="3" d="${w.map((x, i) => `${i ? 'L' : 'M'}${X(i)} ${y0 + h - f(x) * h}`).join('')}"/>`;
      writeFileSync(args[plot + 1], `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="640" font-family="sans-serif" font-size="16"><rect width="1240" height="640" fill="#fff"/><text x="60" y="30">${id}: how far through the rep</text>${line((x) => x.k, '#1a56c4', 40, 160)}<text x="60" y="235">speed of the weight (top ${r1(top * 100)} cm/s)</text>${line((x) => x.speed / top, '#c43d1a', 245, 160)}<text x="60" y="440">green</text>${line((x) => x.load, '#159a45', 450, 160)}<text x="820" y="30">the weight's path from the side (same scale both ways)</text><path fill="none" stroke="#1a56c4" stroke-width="3" d="${w.map((x, i) => `${i ? 'L' : 'M'}${830 + (x.p[0] - Math.min(...xs)) * k} ${560 - (x.p[1] - Math.min(...ys)) * k}`).join('')}"/></svg>`);
    }
  }
  if (!opt('--json')) console.log(`\n${fails} misses`);
}
