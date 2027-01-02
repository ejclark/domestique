#!/usr/bin/env node
/**
 * Does a dumbbell ever pass through the other one, the lifter or the bench? Plain numbers over whole reps, with everything the brace adds.
 *   node tools/lifter3d/lifts/clear.mts [lift …]     exit 1 when something meets
 * Checked at the smallest and the largest a dumbbell gets: the dialed one with no plates and with all of them. It keeps its full length at
 * every weight, and every fixed dumbbell to 60 lb fits inside the largest. A dumbbell held on end in both hands is a fixed one, and is checked at its own size.
 */
import { loadLifts, LIFTS } from '../../../src/lifter3d/lifts/index.ts';
import { perform } from '../../../src/lifter3d/lifts/move.ts';
import { whereIs, DIALED } from '../../../src/lifter3d/lifts/where.ts';
import { skinOf } from '../../../src/lifter3d/lifts/skin.ts';
import { BENCH, pads } from '../../../src/lifter3d/bench.ts';
import { add, sub, mul, unit, dot, cross, len } from '../../../src/lifter3d/maths.ts';
import { body } from './measure.mts';

/** Metres of air there must be between two dumbbells, and how deep a plate may press into skin or cloth. */
export const AIR = 0.01, PRESS = 0.008;
/** The two ends of its sizes, as drums [radius, from, to] along the handle on both sides of the hand. Between the plates counts as filled: nothing slides in there. */
export const SIZES = {
  smallest: [DIALED.at(-1)],
  largest: DIALED.map(([r, from, to], i) => [r, i ? DIALED[i - 1][2] : from, to]),
};
/** One held by its end in both hands is a fixed one, as big as it is drawn. */
const whole = ({ r = 0.082, size = 1 }) => [[r * size, 0.066 * size, 0.146 * size]];
type Held = { at: number[], axis: number[] };
/** How far a point is from a dumbbell lying at { at, axis }; under 0 it is inside. The handle between the hands counts for another dumbbell, not for his skin. */
function off(p, { at, axis }: Held, drums, handle = true) {
  const x0 = p[0] - at[0], y0 = p[1] - at[1], z0 = p[2] - at[2], a = x0 * axis[0] + y0 * axis[1] + z0 * axis[2], z = Math.abs(a), h = Math.hypot(x0 - axis[0] * a, y0 - axis[1] * a, z0 - axis[2] * a); let near = handle ? Math.hypot(Math.max(h - 0.017, 0), Math.max(z - 0.21, 0)) || Math.max(h - 0.017, z - 0.21) : Infinity;
  for (const [r, from, to] of drums) { const x = h - r, y = Math.max(from - z, z - to); near = Math.min(near, x > 0 || y > 0 ? Math.hypot(Math.max(x, 0), Math.max(y, 0)) : Math.max(x, y)); }
  return near;
}
/** The closest any of these points of him comes to any of the dumbbells. */
const nearest = (pts: number[][], bells: Held[], drums) => { let least = Infinity; for (const w of bells) for (const p of pts) { const d = off(p, w, drums, false); if (d < least) least = d; } return least; /* one point that is no number hides no other */ };
/** Points on both faces and the rim of every drum. */
function shell({ at, axis }, drums) {
  const x = unit(Math.abs(axis[1]) < 0.9 ? cross(axis, [0, 1, 0]) : cross(axis, [1, 0, 0])), y = cross(axis, x), out = [];
  for (const [r, from, to] of drums) for (const o of [-1, 1]) for (const z of [from, to]) for (const q of [0.55, 1]) for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * Math.PI; out.push(add(add(at, mul(axis, o * z)), add(mul(x, q * r * Math.cos(t)), mul(y, q * r * Math.sin(t))))); }
  return out;
}
const SKIN = { thigh: /upperleg|pelvis|root/, shin: /lowerleg|foot/, trunk: /spine|breast|clavicle|shoulder/, head: /neck|head|jaw|eye/, arm: /upperarm/ }, skins = Object.fromEntries(Object.entries(SKIN).map(([n, re]) => [n, skinOf(body, re, { every: 3 })]));
/**
 * The closest every pair of things comes in one lift: { 'bells apart': { by, at, size }, 'thigh in a plate': … }, metres; at: the k where.
 * @param {{ wrong?: boolean, sizes?: string[], steps?: number }} o steps: moments looked at over the whole show
 */
export function closest(lift, { wrong = false, sizes = Object.keys(SIZES), steps = 60 }: { wrong?: boolean; sizes?: any; steps?: number } = {}) {
  const bells = (lift.gear ?? []).filter((g) => g.kind === 'bell'), show = perform(lift, body, { wrong }), P = lift.bench && !lift.turned ? pads(lift.bench) : null, out: Loose = {};
  const keep = (what, by, at, size) => { if (!out[what] || by < out[what].by) out[what] = { by, at, size }; };
  if (bells.length) for (let n = 0; n < steps; n++) {
    const m = show.at((show.total * n) / steps), W = bells.map((g) => { const w = whereIs(g, m.solved, m.k); return { at: w.at, axis: unit(w.axis) }; }), own = bells[0].at && !bells[0].lies ? whole(bells[0]) : null;
    const his = Object.entries(skins).map(([name, skin]) => [name, skin.at(m.solved)] as const); // the same whatever size the dumbbells are
    for (const size of sizes) {
      const drums = own ?? SIZES[size], S = W.map((w) => shell(w, drums));
      if (W.length === 2) keep('the two dumbbells', Math.min(...[[0, 1], [1, 0]].flatMap(([a, b]) => S[a].map((p) => off(p, W[b], drums)))), m.k, size);
      if (P) for (const pts of S) for (const p of pts) for (const pad of Object.values(P)) {
        const v = sub(p, pad.from), a = dot(v, pad.along), h = dot(v, pad.up); // the pad as a box
        const d = [Math.max(-a, a - pad.long), Math.max(h, -h - BENCH.thick), Math.abs(p[2]) - BENCH.wide / 2], over = d.map((x) => Math.max(x, 0)); keep('a dumbbell and the bench', len(over) || Math.max(...d), m.k, size);
      }
      for (const [name, pts] of his) keep(`a dumbbell and his ${name}`, nearest(pts, W, drums), m.k, size);
    }
  }
  return out;
}
/** What is too close, in words. */
export const meets = (lift, o) => Object.entries(closest(lift, o)).filter(([what, { by }]) => by < (what === 'the two dumbbells' ? AIR : what.includes('bench') ? 0 : -PRESS)).map(([what, { by, at, size }]) => `${what}: ${(by * 1000).toFixed(0)} mm at ${at.toFixed(2)}, ${size}`);

if (process.argv[1]?.endsWith('lifts/clear.mts')) {
  const ids = process.argv.slice(2); await loadLifts(ids.length ? ids : undefined); let bad = 0;
  for (const id of ids.length ? ids : Object.keys(LIFTS)) if (LIFTS[id].gear?.some((g) => g.kind === 'bell')) for (const wrong of LIFTS[id].wrong ? [false, true] : [false]) {
    const m = meets(LIFTS[id], { wrong }), two = closest(LIFTS[id], { wrong, sizes: ['largest'] })['the two dumbbells']; bad += m.length;
    console.log(`${id}${wrong ? ', the mistake' : ''}: ${m.join('; ') || 'clear'}${two ? `  (dumbbells ${(two.by * 100).toFixed(1)} cm apart at the closest)` : ''}`);
  }
  process.exit(bad ? 1 : 0);
}
