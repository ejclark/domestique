/**
 * The ink look: the lifter as a brushed figure, white ink on night (dark ink
 * on day paper), with a cloth headband whose tails follow the head.
 *
 * Three rules keep it calm:
 *   - It only paints. Every outline comes from anatomy.js, built on the joints
 *     the move already solved; a look can't bend a limb or shift a weight.
 *   - One brushstroke means something: the stroke behind the weight is where
 *     it just was, so it says which way and how fast. No weight in the hand,
 *     no stroke. At a hold it dries up and is gone.
 *   - The headband wears the Strength mood color (theme.css --mood-strength):
 *     identity, never a state. Its tails are the head's own last quarter
 *     second, so they stream when the body travels and hang when it is still.
 *
 * Pure: a time in seconds in, a list of paths out. The ink's grain is fixed to
 * the body (no randomness per frame), so nothing boils while it moves.
 */
import { add, sub, mul, unit, len } from './figure.js';
import { toSvg } from './card.js';
import { smooth, legParts, armParts, trunk, headParts, gripEnd, openHand } from './anatomy.js';

/** A brush stroke along pts: width(u) at each point, u 0..1, as a closed outline. */
export function brush(pts, width) {
  const n = pts.length;
  const L = [];
  const R = [];
  pts.forEach((p, i) => {
    const d = unit(sub(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]));
    const w = width(i / (n - 1)) / 2;
    L.push(add(p, [-d[1] * w, d[0] * w]));
    R.push(add(p, [d[1] * w, -d[0] * w]));
  });
  return [...L, ...R.reverse()];
}
/** Pressure of a stroke that lands, swells and lifts: thickest at peak. */
export const press = (w, peak = 0.35, tip = 0.08) => (u) => w * (tip + (1 - tip) * (u < peak ? Math.sin((u / peak) * Math.PI / 2) : Math.cos(((u - peak) / (1 - peak)) * Math.PI / 2)));

const path = (pts, c, more = {}) => ({ k: 'poly', pts, c, ...more });
const EDGE = 1.9;
/** A shape with a night edge under it, so near parts stand off what is behind them. */
const edged = (pts, c) => [path(pts, c, { stroke: 'bg', sw: EDGE * 2, under: true })];
/** Ink strokes laid along a bone: rows of [from u, to u, offset from, offset to, width]. */
const grain = (fr, rows, c = 'bg') => rows.map(([a, b, o, p, w, bow = 0]) => {
  const mid = fr.at((a + b) / 2, (o + p) / 2 + bow);
  return path(brush(smooth([fr.at(a, o), mid, fr.at(b, p)], 5), press(w)), c);
});

/** The weight as drawn by the move, repainted: its heads as brushed rings, the handle a dab. Position, size and turn are the move's own. */
function weight(prims, faint) {
  const c = faint ? 'far' : 'kit';
  const heads = prims.filter((p) => p.k === 'poly');
  const bars = prims.filter((p) => p.k === 'line').map((p) => ({ ...p, c }));
  const rest = prims.filter((p) => p.k !== 'poly' && p.k !== 'line');
  return [...heads.map((p) => ({ ...p, c: 'panel', stroke: c, sw: 2.8 })), ...bars, ...rest];
}

function arm(j, side, load, tone, blank = false) {
  const A = armParts(j, side);
  const P = [];
  P.push(...(tone === 'body' ? edged(A.upper, tone) : [path(A.upper, tone)]));
  P.push(...(tone === 'body' ? edged(A.fore, tone) : [path(A.fore, tone)]));
  // elbow: closes the two without an edge between them
  P.push({ k: 'circle', at: A.elbow, r: 3.7, c: tone });
  if (tone === 'body') {
    P.push(...grain(A.up, [[-0.06, 0.4, -4.6, -1.2, 1.5, -0.8], [0.42, 0.98, -3.4, -2.8, 1.7, -0.9]])); // under the shoulder cap; the triceps
  }
  if (!load) {
    const h = openHand(j, side);
    P.push(path(h.outline, tone), path(brush(h.thumb, () => 2.6), tone));
    return P;
  }
  const g = gripEnd(j, side, 1.05);
  const w = weight(load, tone !== 'body');
  if (blank) return [...w, ...P];
  const hand = [
    ...(tone === 'body' ? edged(g.palm, tone) : [path(g.palm, tone)]),
    { k: 'circle', at: g.handle, r: 2.5, c: tone === 'body' ? 'kit' : 'far', stroke: 'bg', sw: 1.6 },
    { k: 'line', pts: g.fingers, w: 6, c: 'bg' }, { k: 'line', pts: g.fingers, w: 4, c: tone },
    { k: 'line', pts: g.thumb, w: 5.8, c: 'bg' }, { k: 'line', pts: g.thumb, w: 3.6, c: tone },
  ];
  return [...w, ...P, ...hand];
}

function leg(j, side, tone) {
  const L = legParts(j, side);
  const e = tone === 'body' ? edged : (p, c) => [path(p, c)];
  const P = [...e(L.thigh, tone), ...e(L.shin, tone), { k: 'circle', at: L.knee, r: 5, c: tone }, ...e(L.shoe, tone)];
  if (tone === 'body') {
    P.push(...shorts(L.th));
    P.push(...grain(L.sh, [[0.08, 0.62, -3.4, -2.2, 1.8, -1.6]])); // the calf
  }
  return P;
}

/** Shorts to mid-thigh: one wash with a clean hem. */
const shorts = (th) => [
  path(smooth([th.at(-0.1, 7.9), th.at(0.12, 8.9), th.at(0.35, 9.1), th.at(0.56, 8.5), th.at(0.6, 7.6), th.at(0.57, -6), th.at(0.54, -7.6), th.at(0.35, -8.5), th.at(0.12, -9), th.at(-0.1, -8.3)], 4, true), 'far'),
  ...grain(th, [[0.2, 0.55, -3.4, -4.4, 1.5, -0.6]]), // one fold
];

/** Trunk, neck and head, with the back drawn: the shoulder blade, the long muscle beside the spine, the waist. */
function torso(j) {
  const T = trunk(j);
  const H = headParts(j);
  const s = (list, w, peak) => path(brush(smooth(list.map(([u, o]) => T.at(u, o)), 6), press(w, peak)), 'bg');
  return [
    ...edged(H.neck, 'body'), ...edged(T.outline, 'body'), path(H.neck, 'body'), ...edged(H.skull, 'body'),
    path(brush(smooth([H.at(-9.2, 5), H.at(-6.2, 0), H.at(-5.4, -4.5)], 5), press(1.4)), 'bg'), // under the jaw
    s([[0.96, -8.6], [0.8, -7], [0.66, -8.4]], 2.2, 0.4), // shoulder blade
    s([[0.6, -6.4], [0.36, -5.2], [0.12, -6.4]], 1.9, 0.5), // beside the spine
    s([[0.86, 8.6], [0.7, 7.6], [0.62, 3.6]], 1.7, 0.4), // under the chest
    path(T.seat, 'far'), // the top of the shorts
    path(brush(smooth([T.at(0.13, 7.6), T.at(0.13, 0), T.at(0.15, -8.2)], 6), () => 1.6), 'bg'), // waistband
  ];
}

/** Seconds a tail's tip runs behind the knot. */
export const TAIL_LAG = 0.26;
/**
 * The headband: a band round the skull, a knot behind, two tails. jointsAt(s)
 * gives the pose s seconds into the rep; each point of a tail is where the knot
 * was a moment ago, plus the way cloth hangs, so its length never changes and it
 * needs no memory between frames.
 */
export function headband(jointsAt, sec, c = 'mood') {
  const H = headParts(jointsAt(sec));
  const knotAt = (s) => headParts(jointsAt(s)).knot;
  const tail = (length, spread, lag) => {
    const N = 9;
    const out = [H.knot];
    const back = mul(H.n, -1);
    for (let i = 1; i <= N; i++) {
      const u = i / N;
      const then = knotAt(sec - lag * u);
      const before = knotAt(sec - lag * (u - 1 / N));
      const drag = mul(sub(then, before), 1.7); // where it was, behind where it is
      const sway = Math.sin(sec * 1.7 - u * 2.2 + spread) * 0.22 * u; // a still room, not a frozen one
      const hang = add(mul(back, 0.85 - 0.75 * u + spread * 0.3 + sway * 0.6), [0, 0.5 + 0.8 * u]);
      const dir = unit(add(mul(unit(hang), length / N), drag));
      out.push(add(out[i - 1], mul(dir, length / N)));
    }
    return smooth(out, 3);
  };
  const cloth = (u) => 3.4 - 0.5 * Math.cos(u * 9) * u - 1.2 * Math.max(0, u - 0.8) * 5 * 0.4;
  return {
    behind: [path(brush(tail(17, 0.5, TAIL_LAG * 0.85), cloth), c, { o: 0.72 })],
    over: [
      path(brush(smooth(H.band, 5), (u) => 3.9 - 0.5 * u), c),
      path(brush(tail(23, -0.35, TAIL_LAG), cloth), c),
      { k: 'circle', at: H.knot, r: 2.3, c },
    ],
  };
}

/** How long the weight's stroke lasts, in seconds. */
export const STROKE = 0.5;
/**
 * The one brushstroke: where the weight has just been. Thick and wet at the
 * weight, splitting into dry bristles behind. wristAt(s): the weight s seconds in.
 * Empty when it hasn't moved (a hold).
 */
export function wake(wristAt, sec, c = 'body') {
  const N = 14;
  const pts = Array.from({ length: N + 1 }, (_, i) => wristAt(sec - (STROKE * i) / N));
  const run = pts.slice(1).reduce((s, p, i) => s + len(sub(p, pts[i])), 0);
  if (run < 2.5) return [];
  const live = pts.filter((p, i) => i === 0 || len(sub(p, pts[i - 1])) > 0.12);
  if (live.length < 4) return [];
  const line = smooth(live, 2);
  const wet = Math.min(run / 26, 1);
  // bristles: each starts under the weight and lifts at its own moment
  return [[-5.8, 0.7, 3.2], [-2.9, 1, 3.8], [0.3, 0.84, 4], [3.3, 1, 3.4], [6, 0.74, 2.6]].map(([o, reach, w]) => {
    const part = line.slice(0, Math.max(4, Math.round(line.length * reach)));
    const off = part.map((p, i) => { const d = unit(sub(part[Math.min(i + 1, part.length - 1)], part[Math.max(i - 1, 0)])); return add(p, [-d[1] * o, d[0] * o]); });
    return path(brush(off, (u) => w * (1 - u) ** 0.6 + 0.15), c, { o: 0.55 + 0.2 * wet });
  });
}

/**
 * The grip, close up and from the front: one hand hanging with its palm toward
 * you, a handle across it. The heel of the hand above, four fingers coming up
 * from under the handle, the thumb crossing over them from the outside. This is
 * the only place the hand is big enough to read across a room.
 */
export function palmsForward([x, y], r = 27) {
  const k = r / 27;
  const at = (a, b) => [x + a * k, y + b * k];
  const ink = (pts, w, c = 'body') => [path(brush(pts, (u) => (w + 2.4) * k * (0.94 + 0.06 * u)), 'bg'), path(brush(pts, (u) => w * k * (0.96 - 0.08 * u)), c)];
  const tip = (p, d, c) => ({ k: 'circle', at: p, r: d * k, c });
  const finger = (a, top, w) => { const pts = smooth([at(a, 11.6), at(a + 0.2, 5), at(a + 0.1, top)], 4); return [tip(at(a, 11.6), w / 2 + 1.1, 'bg'), tip(at(a + 0.1, top), w / 2 + 1.1, 'bg'), ...ink(pts, w), tip(at(a, 11.6), w / 2, 'body'), tip(at(a + 0.1, top), w / 2 - 0.15, 'body'), path(brush([at(a - w * 0.24, top - 0.4), at(a, top - 1.3), at(a + w * 0.24, top - 0.4)], () => 0.7 * k), 'bg')]; };
  const head = (s) => ({ k: 'poly', pts: smooth([at(s * 15, -6.4), at(s * 22, -6.4), at(s * 22.4, 13), at(s * 15, 13)], 1, true), c: 'panel', stroke: 'kit', sw: 2.2 * k });
  return [
    { k: 'circle', at: [x, y], r, c: 'panel' },
    head(-1), head(1),
    path(smooth([at(-7, -25.6), at(-6.4, -18.5), at(-10.2, -11), at(-12.2, -1), at(-11, 9), at(11, 9), at(12.2, -1), at(10.4, -11), at(6.4, -18.5), at(7, -25.6)], 5, true), 'body'), // forearm, heel, palm
    { k: 'line', pts: [at(-16, 3.4), at(16, 3.4)], w: 5.6 * k, c: 'bg' }, { k: 'line', pts: [at(-16, 3.4), at(16, 3.4)], w: 3.4 * k, c: 'kit' },
    ...finger(9.6, -1.6, 4.6), ...finger(4.3, -3.8, 5.2), ...finger(-1.3, -4, 5.3), ...finger(-6.9, -2.6, 5),
    ...ink(smooth([at(-9, -9.5), at(-12, -3), at(-9, 2.2), at(-1.4, 3.8)], 6), 5.8), tip(at(-1.4, 3.8), 2.5, 'body'), // thumb, from the outside over the fingers
    path(brush(smooth([at(-3.6, -15.5), at(-6, -11), at(-5.6, -7)], 5), press(1.5 * k)), 'bg'), // the pad of the thumb
    path(brush(smooth([at(-4.4, -17), at(0, -16), at(4.6, -17)], 5), press(1.1 * k, 0.5)), 'bg'), // the wrist's crease
    { k: 'circle', at: [x, y], r: r + 1.5, c: 'none', stroke: 'bg', sw: 3 }, { k: 'circle', at: [x, y], r, c: 'none', stroke: 'rule', sw: 1 }, // the rim, over the forearm's end
  ];
}

/** The floor: one long stroke. */
export const ground = (y) => [path(brush(smooth([[10, y + 0.6], [70, y + 0.2], [140, y + 0.5], [192, y]], 8), (u) => 2.6 * (1 - u) ** 0.5 + 0.3), 'far')];

/** The working muscle as a brushed mark on the part itself. */
export function limeOn(j, names) {
  const A = armParts(j, 'near');
  const L = legParts(j, 'near');
  const T = trunk(j);
  const on = (fr, rows) => grain(fr, rows, 'lime');
  return names.flatMap((m) => ({
    biceps: () => on(A.up, [[0.3, 0.92, 2, 1.8, 5, 1]]),
    triceps: () => on(A.up, [[0.26, 0.92, -2.4, -2, 4.6, -0.8]]),
    quads: () => on(L.th, [[0.12, 0.94, 3.6, 2.4, 6.4, 1.2]]),
    hamstrings: () => on(L.th, [[0.16, 0.94, -3.8, -2.2, 5.6, -1]]),
    glutes: () => [path(brush(smooth([T.at(0.1, -8.4), T.at(-0.02, -8), T.at(-0.12, -5)], 6), press(6.4, 0.5)), 'lime')],
    chest: () => [path(brush(smooth([T.at(0.92, 6.4), T.at(0.76, 8), T.at(0.64, 6)], 6), press(6.4, 0.5)), 'lime')],
  })[m]?.() ?? []);
}

/**
 * The figure at a moment. jointsAt(s): the move's joints s seconds into the
 * rep; load(j): the move's own weight for each hand ({ near, far }, empty for
 * none); works: the muscles doing the work. Drawn back to front.
 */
export function inkFigure({ jointsAt, sec, load, works = [], cloth = true, stroke = true, noHand = false }) {
  const j = jointsAt(sec);
  const L = load(j);
  const has = (s) => (L[s]?.length ? L[s] : null);
  const H = cloth ? headband(jointsAt, sec) : { behind: [], over: [] };
  const trail = stroke && has('near') ? wake((s) => jointsAt(s).near.wrist, sec) : [];
  const near = arm(j, 'near', has('near'), 'body', noHand);
  const lime = limeOn(j, works);
  const armWorks = works.some((w) => w === 'biceps' || w === 'triceps');
  return [
    ...arm(j, 'far', has('far'), 'far'), ...leg(j, 'far', 'far'),
    ...H.behind, ...torso(j), ...H.over, ...leg(j, 'near', 'body'), ...(armWorks ? [] : lime),
    ...trail, ...near, ...(armWorks ? lime : []),
  ];
}

/** One ink primitive as SVG: card.js toSvg(), plus o (see-through) and under (the edge painted beneath the fill, so one path does for both). */
export const inkSvg = (p) => toSvg(p).replace(/^<(\w+)/, `<$1${p.o == null ? '' : ` opacity="${Math.round(p.o * 100) / 100}"`}${p.under ? ' paint-order="stroke"' : ''}`);
