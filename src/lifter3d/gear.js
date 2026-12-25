/**
 * The gear round the lifter: an adjustable bench that only stands in real notches, dumbbells the size their weight
 * really is, a mat and a low step. Our own plain shapes: no maker's art, name or mark. Sizes and sources: README.
 */
import * as T from './vendor/three.js';
import { BENCH, BACK_NOTCHES, SEAT_NOTCHES, pads } from './bench.js';
import { add, mul, rad } from './maths.js';
import { tube, rod, slab, turned, moved, mesh } from './shapes.js';

/** The rail under the bench: how high its top is at x. It falls a little toward the head end. */
const rail = (x) => 0.196 - 0.044 * (x + 0.3);
/** The two props that hold the pads up. at: how far along the pad each is hinged, long: its length, way: which side its foot is. */
const PROPS = { back: { at: 0.26, long: 0.58, way: 1 }, seat: { at: 0.2, long: 0.25, way: 1 } };
const UNDER = BENCH.thick + 0.034; // from the top of a pad down to the hinge of its prop

/** Where a prop is for a pad's line: its hinge under the pad and its foot on the rail, always the same length. */
export function prop(name, line) {
  const { at, long, way } = PROPS[name], top = add(add(line.from, mul(line.along, at)), mul(line.up, -UNDER)); let x = top[0];
  for (let n = 0; n < 12; n++) x = top[0] + way * Math.sqrt(Math.max(long ** 2 - (top[1] - rail(x)) ** 2, 0));
  return { top, foot: [x, rail(x), 0] };
}
/** Every rung a prop can stand on, one a notch. */
export const rungs = (name) => (name === 'back' ? BACK_NOTCHES : SEAT_NOTCHES).map((d) => prop(name, pads(name === 'back' ? { incline: d } : { seat: d })[name]).foot);

const both = (f) => [f(1), f(-1)].flat();
/** The bench as a group with set({ incline, seat }). paint: { pad, board, steel, dark, bright }. */
export function makeBench(paint) {
  const g = new T.Group();
  const half = (name, dir) => {
    const long = BENCH[name], mid = dir * (BENCH.gap / 2 + long / 2), h = new T.Group();
    h.add(mesh(moved(slab(long, BENCH.wide, BENCH.thick - 0.01, name === 'seat' ? { narrow: BENCH.wide * 0.8, soft: 0.02 } : { soft: 0.02 }), mid, 0, 0), paint.pad));
    h.add(mesh(moved(slab(long - 0.03, BENCH.wide * (name === 'seat' ? 0.86 : 0.94), 0.014, { soft: 0.003, steps: 1 }), mid, -BENCH.thick + 0.011, 0), paint.board));
    const y = -BENCH.thick - 0.018, reach = [dir * 0.03, dir * (BENCH.gap / 2 + long * (name === 'seat' ? 0.72 : 0.8))], at = dir * (BENCH.gap / 2 + PROPS[name].at);
    h.add(mesh([...both((s) => tube([reach[0], y, s * 0.062], [reach[1], y, s * 0.062], 0.03, 0.032)), tube([reach[1], y, -0.075], [reach[1], y, 0.075], 0.03, 0.03, [1, 0, 0])], paint.steel), mesh(rod([at, -UNDER, -0.07], [at, -UNDER, 0.07], 0.009), paint.bright));
    h.position.y = BENCH.top; g.add(h); return h;
  };
  const back = half('back', 1), seat = half('seat', -1), hinge = BENCH.top - BENCH.thick - 0.02;
  const ends = { front: [-0.3, -0.338], rear: [0.8, 0.84] }, low = 0.024;
  const [r0, r1] = [rungs('back'), rungs('seat')], span = (r) => [Math.min(...r.map((p) => p[0])) - 0.03, Math.max(...r.map((p) => p[0])) + 0.03], line = (x, s, up = 0) => [x, rail(x) + up, s];
  const comb = ([a, b]) => both((s) => tube(line(a, s * 0.047, 0.004), line(b, s * 0.047, 0.004), 0.008, 0.036));
  g.add(mesh([
    tube(line(ends.front[0], 0, -0.047), line(ends.rear[0], 0, -0.047), 0.064, 0.06), // the rail
    tube([ends.front[0] + 0.012, rail(ends.front[0]) - 0.03, 0], [ends.front[1], low, 0], 0.064, 0.05), tube([ends.rear[0] - 0.012, rail(ends.rear[0]) - 0.03, 0], [ends.rear[1], low, 0], 0.064, 0.05),
    tube([ends.front[1], low, -0.095], [ends.front[1], low, 0.095], 0.06, 0.046, [1, 0, 0]), tube([ends.rear[1], low, -BENCH.foot / 2 + 0.02], [ends.rear[1], low, BENCH.foot / 2 - 0.02], 0.06, 0.046, [1, 0, 0]),
    ...both((s) => tube([0, rail(0) - 0.07, s * 0.04], [0, hinge + 0.012, s * 0.04], 0.01, 0.075)), // the two cheeks that carry the hinge
    ...comb(span(r0)), ...comb(span(r1)),
  ], paint.steel));
  g.add(mesh([rod([0, hinge, -0.085], [0, hinge, 0.085], 0.013), ...[...r0, ...r1].map((p) => rod([p[0], p[1], -0.05], [p[0], p[1], 0.05], 0.0055, 10))], paint.bright));
  g.add(mesh([ // rubber feet, wheels, the carry handle's grip
    ...both((s) => tube([ends.rear[1], low, s * (BENCH.foot / 2 - 0.045)], [ends.rear[1], low, (s * BENCH.foot) / 2], 0.066, 0.05, [1, 0, 0])), ...both((s) => tube([ends.front[1], low, s * 0.06], [ends.front[1], low, s * 0.103], 0.066, 0.05, [1, 0, 0])),
    ...both((s) => rod([ends.rear[1] + 0.047, 0.033, s * 0.2], [ends.rear[1] + 0.047, 0.033, s * 0.225], 0.032, 28)), rod([-0.348, 0.17, -0.055], [-0.348, 0.17, 0.055], 0.013),
  ], paint.dark));
  const arms = { back: new T.Group(), seat: new T.Group() }; // each prop lies along x from its hinge, and is turned into place
  for (const [name, a] of Object.entries(arms)) { const l = PROPS[name].long, z = name === 'back' ? 0.03 : 0.026; a.add(mesh([...both((s) => tube([0, 0, s * z], [l, 0, s * z], 0.012, 0.03)), tube([l * 0.55, 0, -z], [l * 0.55, 0, z], 0.03, 0.014, [1, 0, 0])], paint.steel)); g.add(a); }
  g.userData.set = (want = {}) => {
    const p = pads(want); back.rotation.z = rad(p.back.deg); seat.rotation.z = -rad(p.seat.deg);
    for (const [name, a] of Object.entries(arms)) { const { top, foot } = prop(name, p[name]); a.position.set(...top); a.rotation.z = Math.atan2(foot[1] - top[1], foot[0] - top[0]); }
  };
  g.userData.set(); return g;
}

/** Pounds -> [whole length, head across] in inches: a maker's published table for fixed dumbbells (README). */
const BELLS = [[5, 9.5, 2.8], [10, 10.5, 3.8], [15, 11.5, 4.2], [20, 12, 4.7], [25, 13, 5.1], [30, 13, 5.4], [35, 13.4, 5.8], [45, 14.2, 6.2], [50, 14.6, 6.4], [55, 15.2, 6.6], [60, 15.2, 6.9]];
export const HANDLE = { r: 0.0145, clear: 0.073 }; // its half thickness, and from the middle of the hand to each head
/** How big a dumbbell of that weight is, in metres: { r, half } the head's radius and half the whole length. */
export function bellSize(lb) {
  const i = Math.max(1, BELLS.findIndex((b) => b[0] >= lb)), k = lb > 60 ? BELLS.length - 1 : i, [a, b] = [BELLS[k - 1], BELLS[k]], t = Math.min(Math.max((lb - a[0]) / (b[0] - a[0]), 0), 1.6), mid = (n) => (a[n] + (b[n] - a[n]) * t) * 0.0254;
  return { r: mid(2) / 2, half: mid(1) / 2 };
}
/** A fixed dumbbell with round heads. */
function roundBell(lb, paint) {
  const g = new T.Group(), { r, half } = bellSize(lb), a = HANDLE.clear, w = half - a, e = Math.min(0.012, w * 0.22), head = [], cap = [], arc = (cx, cz, from, to, rr) => Array.from({ length: 6 }, (_, i) => { const t = from + ((to - from) * i) / 5; return [cx + Math.cos(t) * rr, cz + Math.sin(t) * rr]; });
  const seam = a + w * 0.5, H = Math.PI / 2;
  const side = [[HANDLE.r, a + 0.004], [r * 0.45, a + 0.002], ...arc(r - e, a + e, -H, 0, e), [r, seam - 0.004], [r - 0.004, seam], [r, seam + 0.004], ...arc(r - e, half - e, 0, H, e), [r * 0.62, half], [r * 0.6, half - 0.004], [0.0001, half - 0.004]];
  const end = [[r * 0.585, half - 0.005], [r * 0.57, half - 0.0015], [r * 0.2, half - 0.0015], [r * 0.16, half - 0.004], [0.0001, half - 0.004]];
  head.push(turned(side)); cap.push(turned(end));
  // the other end: the same turned shape, swung round
  head.push(turned(side).rotateY(Math.PI)); cap.push(turned(end).rotateY(Math.PI));
  g.add(mesh(head, paint.plate), mesh([turned([[HANDLE.r * 0.93, -a], [HANDLE.r, -a * 0.6], [HANDLE.r, a * 0.6], [HANDLE.r * 0.93, a]], 24), ...both((s) => rod([0, 0, s * (a - 0.007)], [0, 0, s * (a + 0.004)], 0.021, 28)), ...cap], paint.bright));
  g.userData.lb = lb; return g;
}
/** The other common kind: a handle that picks up as many plates as you dial, each a tall slab with soft corners, so the end is bulkier and flatter. Metres. */
export const PLATES = { wide: 0.2, high: 0.206, r: 0.052, each: 0.0203, most: 7, full: 52.5 };
export const platesFor = (lb) => Math.max(1, Math.min(PLATES.most, Math.round((lb / PLATES.full) * PLATES.most)));
function squareBell(lb, paint) {
  const g = new T.Group(), n = platesFor(lb), a = HANDLE.clear, { wide, high, r, each } = PLATES, slabs = [], ends = [], out = a + n * each;
  // slab() lies flat with its top at 0: stood up so its flat side looks along the handle; x is its height
  const plate = (at, k, thick) => { const m = slab(high * k, wide * k, thick, { r: r * k, soft: 0.004, steps: 2 }); m.rotateX(Math.PI / 2); return moved(m, 0, 0, at + thick); };
  for (let i = 0; i < n; i++) slabs.push(plate(a + i * each, i === 0 && n > 2 ? 0.86 : 1, each - 0.0035));
  const both2 = (list) => list.flatMap((m) => [m, m.clone().rotateY(Math.PI)]);
  ends.push(turned([[0.056, out - 0.004], [0.056, out + 0.012], [0.05, out + 0.016], [0.0001, out + 0.016]]));
  g.add(mesh(both2(slabs), paint.plate), mesh(both2(ends), paint.dark ?? paint.plate), mesh([turned([[HANDLE.r * 0.93, -a], [HANDLE.r, -a * 0.6], [HANDLE.r, a * 0.6], [HANDLE.r * 0.93, a]], 24), ...both((s) => rod([0, 0, s * (a - 0.007)], [0, 0, s * (a + 0.004)], 0.021, 28))], paint.bright));
  g.userData.lb = lb; return g;
}
export const KINDS = ['round', 'square'];
/** A dumbbell of that many pounds, handle along its own z. kind: 'round', or 'square' for the kind you dial. paint: { plate, bright, dark }. */
export const makeBell = (lb, paint, kind = 'round') => (kind === 'square' ? squareBell : roundBell)(lb, paint);
/** A thin exercise mat, its middle on the floor at the origin, long way along x. */
export const makeMat = (paint) => { const g = new T.Group(); g.add(mesh(moved(slab(1.83, 0.61, 0.012, { r: 0.03, soft: 0.004, steps: 2 }), 0, 0.012, 0), paint.pad)); return g; };
export const STEP = { high: 0.15, long: 0.7, deep: 0.32 };
/** A low step to stand on, its middle on the floor at the origin, long way across (z). */
export function makeStep(paint) {
  const g = new T.Group(), { high, long, deep } = STEP, legs = both((s) => tube([-deep / 2 + 0.03, (high - 0.03) / 2, s * (long / 2 - 0.07)], [deep / 2 - 0.03, (high - 0.03) / 2, s * (long / 2 - 0.07)], 0.07, high - 0.03));
  g.add(mesh(moved(slab(deep, long, 0.036, { r: 0.03, soft: 0.008, steps: 3 }), 0, high - 0.006, 0), paint.steel), mesh(moved(slab(deep - 0.03, long - 0.03, 0.008, { r: 0.02, soft: 0.003, steps: 1 }), 0, high, 0), paint.dark), mesh(legs, paint.dark)); return g;
}
