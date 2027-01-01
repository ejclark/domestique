/**
 * Hands in ink, seen from the side the lifter stands: one drawing for each way
 * of holding a weight (grips.ts). Every hand is built about the wrist point,
 * where the weight hangs, and turns with the forearm; neither ever moves.
 *
 * near hands are on the lifter's side nearest you, so what you see of one is:
 *   up    the thumb side: fingers come round from under, the thumb over them
 *   down  the little-finger side: one curled finger, no thumb
 *   in    the back of the hand: knuckles, and the thumb over the front edge
 *   cup   the back of a hand laid under a dumbbell's top end; half: a shelf half under a wide plate, the handle free
 *   flat  a hand laid on the floor, the pad or a plate
 *   open  nothing held
 */
import { gripEnd, smooth, along } from './anatomy.js';
import { add, mul, sub, unit, len, FLOOR } from './figure.js';
import { GEAR } from './rig.js';
import { path, brush, edged } from './ink-brush.js';

const lay = (tone) => (tone === 'body' ? edged : (p, c) => [path(p, c)]);
const line = (pts, w, c) => ({ k: 'line', pts, w, c });
/** A finger or thumb: a round-ended stroke with a night edge. */
const digit = (pts, w, tone) => [line(pts, w + 2, 'bg'), line(pts, w, tone)];
const dot = (at, tone) => ({ k: 'circle', at, r: 2.5, c: tone === 'body' ? 'kit' : 'far', stroke: 'bg', sw: 1.6 });
const markOf = (load) => load.find((p) => p[GEAR])?.[GEAR] ?? null;
const turned = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

const palmUp = (j, side, tone) => {
  const g = gripEnd(j, side, 1.05);
  return [...lay(tone)(g.palm, tone), dot(g.handle, tone), ...digit(g.fingers, 4, tone), ...digit(g.thumb, 3.6, tone)];
};

/** Palm turned away from the front of the arm: the heel and back of the hand in front, the little finger coming round behind. end: the handle points at you, so its end shows. */
const palmDown = (j, side, tone, end) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const at = (out, front) => add(s.wrist, add(mul(d, out), mul(n, front)));
  const finger = smooth([at(4.4, 2.8), at(6.6, -0.2), at(5.6, -4), at(2, -5.4), at(-1.6, -4.2)], 5);
  if (end) {
    const back = smooth([at(-8.6, -2.7), at(-5, -2.8), at(-2.8, -0.6), at(1.4, 1), at(4.8, -0.2), at(6.8, 1.6), at(5.4, 5), at(1, 5.9), at(-4.4, 4.5), at(-8.6, 2.7)], 4, true);
    return [...lay(tone)(back, tone), dot(s.wrist, tone), ...digit(finger, 4.2, tone)];
  }
  const fist = smooth([at(-8.6, -2.7), at(-4.8, -3.6), at(-1, -5.8), at(4, -5.6), at(7, -1.6), at(6.4, 3), at(2.4, 5.6), at(-4.2, 4.5), at(-8.6, 2.7)], 4, true);
  return [...lay(tone)(fist, tone), ...(tone === 'body' ? [path(brush(smooth([at(5, 3.4), at(3.4, -1.2), at(0.2, -2.2), at(-1.8, -4.6)], 5), () => 1.4), 'bg')] : [])];
};

/** The back of a closed hand, its knuckles square to the handle; the handle runs behind it. */
const palmIn = (j, side, tone, mark) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  // the fist lines up with the handle it holds, unless the handle is drawn along the arm
  let h = mark && !mark.cup ? turned(mark.deg) : n;
  if (Math.abs(h[0] * n[0] + h[1] * n[1]) < 0.8) h = n;
  if (h[0] * n[0] + h[1] * n[1] < 0) h = mul(h, -1);
  let k = [-h[1], h[0]];
  if (k[0] * d[0] + k[1] * d[1] < 0) k = mul(k, -1);
  const arm = (out, front) => add(s.wrist, add(mul(d, out), mul(n, front)));
  const at = (out, front) => add(s.wrist, add(mul(k, out), mul(h, front)));
  const fist = smooth([arm(-8.6, -2.6), at(-3.6, -4), at(1.4, -5.6), at(5, -4.6), at(6, -1), at(5.8, 2.4), at(4, 5), at(0, 5), at(-4, 3.8), arm(-8.6, 2.6)], 4, true);
  const thumb = smooth([at(-4.8, 3.4), at(-1.6, 5.9), at(2.2, 6)], 5);
  return [
    ...lay(tone)(fist, tone), ...digit(thumb, 3.2, tone),
    ...(tone === 'body' ? [-2.9, -0.3, 2.3].map((o) => path(brush([at(6.6, o), at(4.4, o), at(1.8, o * 0.9)], (u) => 1.5 - 0.9 * u), 'bg')) : []),
  ];
};

/** Laid against the side of a dumbbell's top end, the fingers hooked under it. */
const cupped = (j, side, tone, mark) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const to = unit(sub(mark.at, s.wrist)); // down the handle
  const a = [to[1], -to[0]];
  const f = a[0] * n[0] + a[1] * n[1] >= 0 ? a : mul(a, -1);
  const at = (down, front) => add(s.wrist, add(mul(to, down * mark.scale), mul(f, front * Math.max(mark.scale, 0.8))));
  const arm = (out, front) => add(s.wrist, add(mul(d, out), mul(n, front)));
  const back = smooth([arm(-6, -2.6), at(1, -4.6), at(6.5, -5.4), at(10.6, -4.6), at(11.2, 0), at(10.6, 4.6), at(6, 5), at(1, 4), arm(-6, 2.6)], 4, true);
  return [
    ...lay(tone)(back, tone),
    ...(tone === 'body' ? [-2.4, 0, 2.4].map((o) => path(brush([at(11.4, o), at(9, o), at(6, o)], (u) => 1.4 - 0.9 * u), 'bg')) : []),
  ];
};

/** A shelf for a dumbbell's top end: half of the palm flat under the plate, the fingertips up round its front edge, the thumb up its side. Nothing reaches the handle: a dialed one has room for one hand. */
const shelf = (j, side, tone, mark) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const to = turned(mark.deg); // down the handle
  const f = mul([to[1], -to[0]], j.face); // ahead of the chest
  const at = (down, front) => add(s.wrist, add(mul(to, down * mark.scale), mul(f, front * mark.scale)));
  const arm = (out, front) => add(s.wrist, add(mul(d, out), mul(n, front)));
  const palm = smooth([arm(-6, -2.6), at(2, -5), at(2.4, 2), at(2.2, 9.6), at(-3.6, 10.8), at(-3.4, 13.8), at(4, 13.6), at(7, 9.6), at(7.4, 2), at(6.4, -3.6), arm(-6, 2.6)], 4, true);
  return [
    ...lay(tone)(palm, tone),
    ...(tone === 'body' ? digit(smooth([at(4.4, -2.6), at(0.6, -0.8), at(-4.4, 0)], 5), 3.4, tone) : []),
  ];
};

/** Flat on what is under it: the floor, the pad, a plate. The fingers point where the forearm heads, or ahead of a straight-down arm. */
const flat = (j, side, tone) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const way = Math.abs(d[0]) > 0.5 ? Math.sign(d[0]) : j.face * (Math.abs(n[0]) > 0.3 ? Math.sign(n[0] * j.face) || 1 : 1);
  const low = Math.min(s.wrist[1] + 4.6, FLOOR - 0.6);
  const at = (x, up) => [s.wrist[0] + x * way, low - up];
  const arm = (out, w) => add(s.wrist, add(mul(d, out), mul([-d[1], d[0]], w)));
  const [p, q] = [arm(-4.5, 2.7), arm(-4.5, -2.7)];
  const [backSide, frontSide] = (p[0] - q[0]) * way < 0 ? [p, q] : [q, p];
  const palm = smooth([backSide, at(-3.4, 2.6), at(-2.4, 0), at(5, 0), at(12, 0.2), at(12.4, 1.8), at(7.6, 3.2), at(3.6, 5.6), frontSide], 4, true);
  return lay(tone)(palm, tone); // seen edge-on: one clean hand, no fingers to count
};

/** An empty hand at ease: the fingers a little bent, the palm down on a raised arm and toward the leg on a hanging one. */
const open = (j, side, tone) => {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const up = Math.min(Math.max((-n[1] - 0.45) / 0.4, 0), 1);
  const w = 1 - 2 * up * up * (3 - 2 * up); // as the arm is raised the palm rolls over to face the floor
  const at = (out, front) => add(s.wrist, add(mul(d, out), mul(n, front * w)));
  const palm = smooth([at(-4, 2.6), at(1, 2.9), at(5, 3), at(8.6, 4.4), at(10.6, 4.2), at(10, 2.2), at(6.6, -0.8), at(2, -2.7), at(-4, -2.6)], 4, true);
  return [path(palm, tone), ...digit(smooth([at(-0.6, 1.6), at(2.4, 4), at(5, 5.6)], 4), 2.4, tone)];
};

/** Is the weight drawn with its handle pointing at you (a hexagon or a round end, or a handle turned past half way)? */
const endOn = (load, mark) => load.some((p) => p[GEAR] && p.k === 'poly' && p.pts.length === 6) || (mark?.yaw ?? 0) > 45;
/** A weight this far from the wrist is in the other hand. */
const REACH = 11.6;

/**
 * One hand as primitives, drawn over its forearm. told: { grip (or 'hold': a fist
 * round a bench leg or a post), bar, band, load (what is in it: [] for nothing),
 * tone: 'body' | 'far' | 'ghost' }.
 */
export function hand(j, side, { grip = 'open', half = false, load = [], bar = false, band = false, tone = 'body' }                                                                                              = {}) {
  const mark = markOf(load);
  const held = band || (bar && tone !== 'body') || (load.length > 0 && !(mark && !mark.onHips && len(sub(mark.at, j[side].wrist)) > REACH));
  if (grip === 'hold') return palmIn(j, side, tone, null);
  if (grip === 'flat') return flat(j, side, tone);
  if (half && !held) return []; // the other palm is behind the plate
  if (grip === 'cup' && !held && tone !== 'body') return palmIn(j, side, tone, null); // the other palm, behind the dumbbell's end
  if (grip === 'open' || !held) return open(j, side, tone);
  if (half && mark) return shelf(j, side, tone, mark);
  if (mark?.cup || grip === 'cup') return mark ? cupped(j, side, tone, mark) : open(j, side, tone);
  if (grip === 'up') return palmUp(j, side, tone);
  if (grip === 'in') return palmIn(j, side, tone, mark);
  return palmDown(j, side, tone, bar || band || mark?.kind === 'bar' || endOn(load, mark));
}
