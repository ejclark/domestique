/**
 * Hands in ink, seen from the side the lifter stands: one hand, the same twelve points round it in every pose, so it can
 * open, close and turn and never changes into another drawing. It is built about the wrist point, where the weight hangs,
 * in line with the forearm: a straight wrist. Only a hand laid flat on something bends there.
 *
 * What it does follows from what is near it, not from a card's name:
 *   open   nothing there yet: fingers together, a little bent, the thumb beside them
 *   fist   closed round a handle that runs across the picture: four fingers over it, the thumb across the front
 *   end    closed round a handle that points at you: the fist from its side, the handle's end in the middle
 *   cup    a palm on the side of an upright dumbbell's top end, four fingers up it, the thumb round the handle
 *   wrap   a fist round an upright handle, over the other hand's
 *   flat   on the floor, a pad or a plate
 * Coming near a weight it closes (`near`), and as a handle turns toward you a fist turns into an end, a little each frame.
 */
import { smooth, along } from './anatomy.js';
import { add, mul, sub, unit, len, lerp, lerp2, FLOOR } from './figure.js';
import { GEAR } from './rig.js';
import { path, brush, edged } from './ink-brush.js';

const lay = (tone) => (tone === 'body' ? edged : (p, c) => [path(p, c)]);
const markOf = (load) => load.find((p) => p[GEAR] && p[GEAR].kind !== 'towel')?.[GEAR] ?? null;
const ease = (x) => { const u = Math.min(Math.max(x, 0), 1); return u * u * (3 - 2 * u); };

/**
 * The poses, each as [out along the forearm, toward the front of the arm]. ring: from the back of the wrist, round the
 * fingertips, to its front. grooves: between the four fingers. thumb: from its root to its tip.
 */
const POSES = {
  open: {
    ring: [[-8.5, -2.6], [-4, -2.8], [0, -3], [4, -2.4], [7.6, -0.8], [10.4, 1.8], [10.9, 3.6], [9.2, 4.1], [6, 3.2], [2, 3], [-3, 2.7], [-8.5, 2.6]],
    grooves: [[[9.6, 0.8], [7.4, -0.2], [5, -1]], [[10.4, 1.9], [8, 0.7], [5.4, 0]], [[10.4, 3], [8.2, 1.8], [5.8, 1.1]]],
    thumb: [[-1.6, 1.4], [1.2, 3.3], [3.6, 4.4], [5.8, 5]],
    wide: 2.7, lines: 0, end: 0,
  },
  fist: {
    ring: [[-8.5, -2.6], [-4.6, -3], [-1.6, -4.6], [2, -5.4], [5, -4.9], [6.4, -2.4], [6.6, 1], [5.8, 4.2], [2.6, 5.2], [-1, 4.7], [-4.6, 3.2], [-8.5, 2.6]],
    grooves: [[[6.6, -2.6], [4, -2.6], [1.2, -2.5]], [[6.9, 0], [4.2, 0], [1, 0]], [[6.6, 2.6], [4, 2.5], [1.2, 2.4]]],
    thumb: [[-4, 2.6], [-1.8, 4.8], [0.8, 5.6], [3.2, 4.8]],
    wide: 3.1, lines: 1, end: 0,
  },
  end: {
    ring: [[-8.5, -2.6], [-4.8, -3.1], [-1.6, -4.5], [2, -5], [5.2, -3.8], [6.8, -1], [6.6, 2.4], [4.6, 5], [1.4, 5.9], [-1.8, 5], [-4.8, 3.1], [-8.5, 2.6]],
    grooves: [[[1.8, 5.8], [3.2, 3.9], [3, 1.9]], [[1.8, 5.8], [3.2, 3.9], [3, 1.9]], [[1.8, 5.8], [3.2, 3.9], [3, 1.9]]], // the first finger, rolled in
    thumb: [[-4.4, 1.8], [-2.4, 3.8], [-0.2, 4.6], [1.8, 4.2]],
    wide: 3.1, lines: 1, end: 1,
  },
  cup: {
    ring: [[-8.5, -2.6], [-4.6, -2.8], [-1.6, -4], [2.4, -5], [6.4, -5], [9.4, -3.6], [10.2, -0.4], [9.4, 3], [6, 4.4], [1.6, 4.2], [-4, 3], [-8.5, 2.6]],
    grooves: [[[9.8, -2.7], [7, -2.6], [4.2, -2.4]], [[10.3, -0.3], [7.4, -0.2], [4.4, 0]], [[9.8, 2], [7, 2], [4.4, 2]]],
    thumb: [[-2.4, 1.8], [-0.4, 4], [1.6, 5.4], [3.6, 6.2]],
    wide: 3.1, lines: 1, end: 0,
  },
};
const mixed = (a, b, u) => (u <= 0 ? a : u >= 1 ? b : {
  ring: a.ring.map((p, i) => lerp2(p, b.ring[i], u)),
  grooves: a.grooves.map((g, i) => g.map((p, k) => lerp2(p, b.grooves[i][k], u))),
  thumb: a.thumb.map((p, i) => lerp2(p, b.thumb[i], u)),
  ...Object.fromEntries(['wide', 'lines', 'end'].map((k) => [k, lerp(a[k], b[k], u)])),
});
/** The same hand with its palm the other way: the thumb and the rolled fingers on the back of the arm. */
const turnedOver = (p) => { const f = ([a, b]) => [a, -b]; return { ...p, ring: p.ring.map(f).reverse(), grooves: p.grooves.map((g) => g.map(f)), thumb: p.thumb.map(f) }; };

/** A pose by name in any frame (the front view has its own): { ring, on }. */
export const posed = (name, at, tone) => paint(POSES[name], at, tone);

/** A pose as paint: its outline, and what is drawn on it. at: hand space to the picture. */
function paint(p, at, tone) {
  const ring = smooth(p.ring.map((q) => at(...q)), 3, true);
  const thumb = smooth(p.thumb.map((q) => at(...q)), 4);
  const line = (w, c) => ({ k: 'line', pts: thumb, w, c });
  const body = tone === 'body';
  return { ring, on: [
    ...(body && p.lines > 0.05 ? p.grooves.map((g) => path(brush(smooth(g.map((q) => at(...q)), 3), (u) => (1.4 - 0.9 * u) * p.lines), 'bg')) : []),
    ...(p.end > 0.05 && tone !== 'ghost' ? [{ k: 'circle', at: at(0, 0), r: 2.6 * p.end, c: body ? 'kit' : 'far', stroke: 'bg', sw: 1.6 * p.end }] : []),
    line(p.wide + 2, tone === 'ghost' ? tone : 'bg'), line(p.wide, tone),
  ] };
}

/** How far a handle is turned to point at you, 0 (it runs across the picture) .. 1. */
const pointing = (load, mark, { bar, band, grip }) => (grip === 'in' ? 0 : bar || band || mark?.kind === 'bar' || load.some((p) => p[GEAR] && p.k === 'poly' && p.pts.length === 6) ? 1 : ease(((mark?.yaw ?? 0) - 20) / 45));

/** A fist lines up with the handle in it, as far as a wrist tips sideways without looking bent. */
function tipped(d, n, deg) {
  const h = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  let off = Math.atan2(h[0] * d[0] + h[1] * d[1], h[0] * n[0] + h[1] * n[1]); // from the front of the arm toward the fingers
  if (off > Math.PI / 2) off -= Math.PI;
  if (off < -Math.PI / 2) off += Math.PI;
  return off * ease((1.15 - Math.abs(off)) / 0.75) * 0.8;
}

/** Flat on what is under it: the fingers point ahead of the lifter, or where a forearm that lies back heads; turning, they point at you. */
const flat = (j, side) => {
  const s = j[side];
  const { d } = along(s.elbow, s.wrist, j.face);
  const low = Math.min(s.wrist[1] + 4.6, FLOOR - 0.6);
  const back = ease((-d[0] * j.face - 0.02) / 0.92);
  const arm = (out, w) => add(s.wrist, add(mul(d, out), mul([-d[1], d[0]], w)));
  const seen = (way) => {
    const at = (x, up) => [s.wrist[0] + x * way, low - up];
    const [back, front] = [arm(-7, 2.7 * way), arm(-7, -2.7 * way)];
    const tips = [at(-3.4, 2.6), at(-2.4, 0), at(1, 0), at(5, 0), at(9, 0.1), at(12, 0.2), at(12.4, 1.8), at(10, 2.5), at(7.6, 3.2), at(3.6, 5)]; // edge-on: no fingers to count
    return way === j.face ? [back, ...tips, front] : [front, ...tips.reverse(), back];
  };
  const ahead = j.face * (1 - 2 * back);
  return {
    ring: seen(j.face).map((p, i) => lerp2(p, seen(-j.face)[i], back)),
    thumb: [[-0.6, 3], [2.4, 1.8], [5.6, 1.3]].map(([x, up]) => [s.wrist[0] + x * ahead, low - up]),
  };
};

/** How far a hand still is from a weight when it starts to close, and when it is closed. */
const REACH = 15;
const CLOSED = 5;

/**
 * One hand: { ring, on }, its outline, to be painted as one with the forearm, and what goes on top. told: { grip (or 'hold': a fist round a bench leg or a post), bar, band,
 * load (what is in it or near it: [] for nothing), tone: 'body' | 'far' | 'ghost' }.
 */
export function handParts(j, side, { grip = 'open', load = [], bar = false, band = false, tone = 'body' } = {}) {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const mark = markOf(load);
  const cup = mark?.cup;
  // how far from the weight: to its handle, or to an upright one's top end
  const gap = mark ? Math.max(len(sub(mark.at, s.wrist)) - ((cup && grip !== 'wrap') || grip === 'cup' ? 7 * (mark.scale ?? 1) : 0), 0) : 0;
  const held = grip === 'hold' || band || (bar && tone !== 'body') || (grip === 'cup' && tone !== 'body') ? 1 : grip === 'open' || !load.length || mark?.onHips ? 0 : 1 - ease((gap - CLOSED) / (REACH - CLOSED));
  // an empty hand on a raised arm rolls over, palm to the floor; on a hanging one it faces the leg
  const roll = ease((-n[1] - 0.45) / 0.4);
  const open = mixed(POSES.open, turnedOver(POSES.open), roll);
  if (grip === 'flat') { // open on its way there, flat once it is down: on the floor, or on the weight it steadies
    const down = Math.max(ease((s.wrist[1] - FLOOR + 24) / 14), mark ? 1 - ease((gap - 8) / 16) : 0);
    const F = flat(j, side);
    const line = (w, c) => ({ k: 'line', pts: F.thumb, w, c });
    return { ring: smooth(open.ring.map(([a, b], i) => lerp2(add(s.wrist, add(mul(d, a), mul(n, b))), F.ring[i], down)), 3, true), on: tone === 'body' && down > 0.05 ? [line(3.6 * down, 'bg'), line(2 * down, tone)] : [] };
  }
  let shut = POSES.fist;
  let turn = 0;
  let out = 0;
  if (grip !== 'wrap' && (cup || (grip === 'cup' && mark))) {
    // under the top end when the forearm comes from below; round the handle when it comes from above (picking it up)
    const to = unit(sub(mark.at, s.wrist));
    const above = ease((d[0] * to[0] + d[1] * to[1] + 0.1) / 0.6);
    shut = turnedOver(mixed(POSES.cup, POSES.fist, above)); // the thumb is on the handle's side
    out = 5 * above;
    turn = tipped(d, n, (Math.atan2(to[1], to[0]) * 180) / Math.PI) * above;
  } else if (grip === 'wrap') { // the handle stands: the fist closes round it from the side, its knuckles away from the chest
    turn = mark ? tipped(d, n, 90) : 0;
  } else {
    const e = grip === 'hold' ? 0 : pointing(load, mark, { bar, band, grip });
    shut = mixed(POSES.fist, POSES.end, e);
    if (mark) turn = tipped(d, n, mark.deg ?? 0) * (1 - e);
    if (grip === 'down') shut = turnedOver(shut);
  }
  const [c, z] = [Math.cos(turn * held), Math.sin(turn * held)];
  const at = (a, b) => { const k = Math.min(Math.max((a + 8.5) / 6, 0), 1); const [u, v] = [a + out * held * k, b]; return add(s.wrist, add(mul(d, u * (1 - k) + (u * c + v * z) * k), mul(n, v * (1 - k) + (v * c - u * z) * k))); };
  return paint(mixed(open, shut, held), at, tone);
}

/** One hand on its own, as primitives (a weight drawn over the arm: the fist goes back on top of it). */
export function hand(j, side, told = {}) {
  const { ring, on } = handParts(j, side, told);
  return [...lay(told.tone ?? 'body')(ring, told.tone ?? 'body'), ...on];
}
