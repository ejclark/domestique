/**
 * The body around the bones: outlines for every part of the figure, built
 * from the joints that figure.js joints() solved and nothing else. A look
 * (figure-ink.js) decides how an outline is painted; it never gets to move a
 * joint, because it is only handed points that are already placed. Each part
 * comes back as a closed list of points in the 200-wide view box.
 *
 * What gets real detail is what a lifter copies: the shoulder cap, the back,
 * the upper arm, and how the hand wraps the handle. The head has a plain
 * profile (brow, nose, lips, chin): it says which way he looks, not who he is.
 */
import { add, sub, mul, unit, lerp2, front, SEG, FLOOR } from './figure.js';

/** Smooth curve through points (Catmull-Rom), n steps a span. closed joins the ends. */
export function smooth(pts, n = 5, closed = false) {
  const N = pts.length;
  const at = (i) => (closed ? pts[(i + N) % N] : pts[Math.min(Math.max(i, 0), N - 1)]);
  const out = [];
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[N - 1]);
  return out;
}

/**
 * A frame along a bone: at(u, o) is the point u of the way from a to b, o units
 * toward the front (the way the joint folds; minus = the back of the limb).
 */
export function along(a, b, face) {
  const d = unit(sub(b, a));
  const n = [d[1] * face, -d[0] * face];
  return { d, n, at: (u, o = 0) => add(lerp2(a, b, u), mul(n, o)) };
}

/** A limb's outline from its profile: rows of [how far along, front depth, back depth]. */
export const limb = (fr, rows) => smooth([...rows.map(([u, f]) => fr.at(u, f)), ...[...rows].reverse().map(([u, , b]) => fr.at(u, -b))], 3, true);

/** How far a joint is folded, 0 (straight) .. 1 (closed): a bent arm's biceps is fuller. */
const folded = (a, m, b) => { const [p, q] = [unit(sub(a, m)), unit(sub(b, m))]; return (1 + p[0] * q[0] + p[1] * q[1]) / 2; };

const round = (c, r) => Array.from({ length: 16 }, (_, i) => add(c, [r * Math.cos((i * Math.PI) / 8), r * Math.sin((i * Math.PI) / 8)]));
/** The middle of a fold at m, between a and b: which way is into it, and how far in the two limbs (r thick) touch. bend: 0 straight .. 1 closed. */
function foldAt(a, m, b, out, r) {
  const [p, q] = [unit(sub(a, m)), unit(sub(b, m))];
  const cos = p[0] * q[0] + p[1] * q[1];
  const into = unit(sub(add(p, q), mul(out, 0.12)));
  const half = Math.sqrt(Math.max((1 - cos) / 2, 0.02)); // sine of half the angle between them
  return { into, cap: mul(into, -1), reach: Math.min(r / half, 17), bend: (1 + cos) / 2 };
}

/** Thigh, shin and shoe of one leg: shapes that overlap, to be painted as one. */
export function legParts(j, side) {
  const s = j[side];
  const th = along(j.hip, s.knee, j.face);
  const sh = along(s.knee, s.ankle, j.face);
  const ft = along(s.heel, s.toe, 1);
  const up = unit(sub(s.knee, s.ankle)); // the shoe opens toward the shin
  const w = ft.n[0] * up[0] + ft.n[1] * up[1] >= 0 ? 1 : -1;
  const f = (u, o) => ft.at(u, o * w);
  const fold = foldAt(j.hip, s.knee, s.ankle, th.n, 6.4);
  // up on the toes, the shoe bends at the ball: the toes stay flat on the floor
  const steep = Math.asin(Math.min(Math.max(ft.d[1], 0), 1));
  const bends = s.toe[1] > FLOOR - 8 ? Math.min(Math.max((steep - 0.2) / 0.3, 0), 1) : 0;
  const flat = unit(add(mul(ft.d, 1 - bends), mul([Math.sign(ft.d[0]) || 1, 0], bends)));
  const q = [flat[1], -flat[0]];
  const off = (q[0] * ft.n[0] + q[1] * ft.n[1]) * w >= 0 ? q : mul(q, -1);
  const t = (d, o) => add(s.toe, add(mul(flat, d), mul(off, o)));
  return {
    th, sh, fold,
    thigh: limb(th, [[-0.06, 7.5, 8], [0.12, 8.6, 8.8], [0.35, 8.8, 8], [0.62, 7.6, 6.4], [0.86, 5.9, 5], [1.02, 5.2, 4.6]]),
    knee: s.knee,
    cap: round(add(s.knee, mul(fold.cap, 0.7)), 5.3),
    shin: limb(sh, [[-0.05, 4.8, 4.4], [0.14, 4.6, 5.6], [0.32, 4.1, 6.7], [0.52, 3.6, 5.4], [0.78, 3, 3.4], [1.02, 3.1, 3.1]]),
    ankle: round(s.ankle, 3.4),
    // a heel, a flat sole with a little arch, a toe box: the way in at the ankle is part of the leg
    shoe: smooth([f(-0.13, 0.6), f(-0.06, 4.4), f(0.12, 6.2), f(0.34, 5.8), f(0.56, 3.6), f(0.82, 2.1), t(1.6, 1.4), t(3.7, -0.6), t(3.6, -3), t(0.6, -3.5), f(0.78, -3.5), f(0.45, -3), f(0.2, -3.5), f(-0.08, -3.5), f(-0.15, -2)], 4, true),
  };
}

/** Upper arm and forearm of one arm (the hand is hand(), below). */
export function armParts(j, side) {
  const s = j[side];
  const up = along(j.shoulder, s.elbow, j.face);
  const fo = along(s.elbow, s.wrist, j.face);
  const k = folded(j.shoulder, s.elbow, s.wrist);
  const long = Math.max(Math.hypot(...sub(s.wrist, s.elbow)), 14);
  return {
    up, fo, fold: foldAt(j.shoulder, s.elbow, s.wrist, mul(up.n, -1), 4.6),
    tip: round(s.elbow, 3.9),
    wrist: limb(fo, [[Math.max(1 - 13 / long, 0.2), 3, 2.9], [1 - 5 / long, 2.7, 2.6], [1 - 1 / long, 2.4, 2.3]]), // laid over the hand's own edge, so the hand grows out of the arm
    upper: limb(up, [[-0.24, 1.6, 2.2], [-0.16, 4.4, 5], [0.02, 6.1, 6.4], [0.22, 6, 6.3], [0.42, 5.2 + k, 5.4], [0.64, 5 + 1.6 * k, 5.2], [0.86, 4, 4.4], [1.04, 3.6, 4]]),
    elbow: s.elbow,
    fore: limb(fo, [[-0.05, 4, 3.8], [0.14, 5, 4.7], [0.34, 4.8, 4.5], [0.58, 3.7, 3.5], [0.8, 2.8, 2.7], [0.92, 2.7, 2.6]]),
  };
}

/** The trunk, from the seat to the collar: chest forward, shoulder blades and seat behind. */
export function trunk(j) {
  const f = front(j);
  const q = (u) => (u < 0 ? add(j.hip, mul(unit(sub(j.mid, j.hip)), u * 2 * SEG.torso)) : u > 1 ? add(j.shoulder, mul(unit(sub(j.shoulder, j.mid)), (u - 1) * 2 * SEG.torso)) : u < 0.5 ? lerp2(j.hip, j.mid, u * 2) : lerp2(j.mid, j.shoulder, u * 2 - 1));
  const at = (u, o) => add(q(u), mul(f, o));
  const rows = [[-0.17, 6.5, 7], [-0.04, 9, 11], [0.12, 9.6, 10.8], [0.34, 9.2, 8], [0.54, 10.2, 8.8], [0.74, 12, 11.4], [0.9, 10.4, 11.6], [1.01, 6.6, 9.4], [1.09, 3.4, 6]];
  const ring = (list) => smooth([...list.map(([u, o]) => at(u, o)), ...[...list].reverse().map(([u, , o]) => at(u, -o))], 4, true);
  return { f, at, outline: ring(rows), seat: ring([...rows.slice(0, 2), [0.1, 9.4, 10.4], [0.135, 6, 7]]) }; // seat: the part shorts cover
}

/**
 * Neck and head. at(up, fwd) places a point on the head. The profile runs down
 * from the forehead: brow, nose, lips, chin, each at its own height, and the
 * headband (band, tied at knot) goes round above the brow.
 */
export function headParts(j) {
  const d = unit(sub(j.head, j.shoulder));
  const n = mul([-d[1], d[0]], j.face);
  const at = (up, fwd) => add(j.head, add(mul(d, up), mul(n, fwd)));
  const f = front(j);
  const base = (o) => add(add(j.shoulder, mul(f, o)), mul(d, 1));
  return {
    d, n, at,
    neck: smooth([base(4), at(-10, 3), at(-4, 3), at(-2, -6), at(-8, -5.6), base(-7.5)], 3, true),
    skull: smooth([at(11.2, -1), at(10, 4), at(7.4, 7), at(4.4, 8.2), at(2.2, 8.7), at(0.7, 8), at(-1.2, 9.6), at(-2.5, 10.9), at(-3.4, 8.7), at(-4.5, 9.1), at(-5.3, 8.3), at(-6.2, 8.8), at(-7.2, 7.7), at(-8.6, 8), at(-9.9, 6.6), at(-9.6, 3.6), at(-7.4, 0.2), at(-4.4, -4), at(-3, -8), at(2, -9.6), at(7, -8.4), at(10.2, -5)], 3, true),
    eye: [at(1, 6.7), at(1.5, 5.6), at(1, 4.2)],
    mouth: [at(-5.4, 8.2), at(-5.3, 6.8), at(-5, 5.4)],
    ear: [at(1.2, -1.4), at(1, -3.2), at(-1.2, -3.2), at(-2.4, -1.8), at(-1, -0.8)],
    jaw: [at(-9.4, 4.4), at(-7.2, 0.4), at(-4.6, -2.4)],
    band: [at(6, 7.8), at(6.4, 3), at(5.4, -4), at(3.6, -9.4)],
    knot: at(3.4, -9.8),
  };
}

/**
 * A closed hand round a handle that points at you, seen from the thumb side
 * (palms up in a curl). The handle runs through the wrist point, where the
 * weight has always hung. Behind it the palm, under it the fingers coming
 * round, over it the thumb: so the open side of the grip says which way the
 * palm faces. big draws the hand larger than life, about the same point.
 */
export function gripEnd(j, side, big = 1) {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const at = (out, palm) => add(s.wrist, add(mul(d, out * big), mul(n, palm * big)));
  return {
    at,
    palm: smooth([at(-8.5, 2.6), at(-5, 2.6), at(-2.6, 0.4), at(1.6, -1), at(4.8, 0.4), at(6.8, -1.4), at(5.4, -5), at(1, -6), at(-4.4, -4.6), at(-8.5, -2.8)], 4, true),
    fingers: smooth([at(4.6, -3.4), at(6.9, -0.4), at(6.3, 3.6), at(3, 5.8), at(-0.6, 5.2)], 5),
    thumb: smooth([at(-5.4, 0.8), at(-3.6, 3.8), at(-0.6, 5.4), at(2.2, 4.8)], 5),
    handle: s.wrist,
  };
}
