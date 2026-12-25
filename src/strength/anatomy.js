/**
 * The body around the bones: outlines for every part of the figure, built
 * from the joints that figure.js joints() solved and nothing else. A look
 * (figure-ink.js) decides how an outline is painted; it never gets to move a
 * joint, because it is only handed points that are already placed. Each part
 * comes back as a closed list of points in the 200-wide view box.
 *
 * What gets real detail is what a lifter copies: the shoulder cap, the back,
 * the upper arm, and how the hand wraps the handle. The head has no face.
 */
import { add, sub, mul, unit, lerp2, front, SEG } from './figure.js';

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
export const limb = (fr, rows) => smooth([...rows.map(([u, f]) => fr.at(u, f)), ...[...rows].reverse().map(([u, , b]) => fr.at(u, -b))], 4, true);

/** How far a joint is folded, 0 (straight) .. 1 (closed): a bent arm's biceps is fuller. */
const folded = (a, m, b) => { const [p, q] = [unit(sub(a, m)), unit(sub(b, m))]; return (1 + p[0] * q[0] + p[1] * q[1]) / 2; };

/** Thigh, shin and shoe of one leg. */
export function legParts(j, side) {
  const s = j[side];
  const th = along(j.hip, s.knee, j.face);
  const sh = along(s.knee, s.ankle, j.face);
  const ft = along(s.heel, s.toe, 1);
  const up = unit(sub(s.knee, s.ankle)); // the shoe opens toward the shin
  const w = ft.n[0] * up[0] + ft.n[1] * up[1] >= 0 ? 1 : -1;
  const f = (u, o) => ft.at(u, o * w);
  return {
    th, sh,
    thigh: limb(th, [[-0.06, 7.5, 8], [0.12, 8.6, 8.8], [0.35, 8.8, 8], [0.62, 7.6, 6.4], [0.86, 5.9, 5], [1.02, 5.2, 4.6]]),
    knee: s.knee,
    shin: limb(sh, [[-0.05, 4.8, 4.4], [0.14, 4.6, 5.8], [0.32, 4.2, 6.9], [0.52, 3.7, 5.6], [0.78, 3.1, 3.5], [1, 3, 3.2]]),
    shoe: smooth([f(-0.1, 1.5), f(-0.02, 5.5), f(0.28, 6), f(0.5, 3.6), f(0.8, 2), f(1.1, 0.2), f(1.12, -2.6), f(0.7, -3.5), f(0.3, -3.3), f(-0.08, -3.5)], 4, true),
  };
}

/** Upper arm and forearm of one arm (the hand is hand(), below). */
export function armParts(j, side) {
  const s = j[side];
  const up = along(j.shoulder, s.elbow, j.face);
  const fo = along(s.elbow, s.wrist, j.face);
  const k = folded(j.shoulder, s.elbow, s.wrist);
  return {
    up, fo,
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
 * Neck and head: a skull and a jaw with no face on them. at(up, fwd) places a
 * point on the head; band is where a headband sits, knot where it ties.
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
    skull: smooth([at(11, -1), at(9.4, 5), at(5, 7.9), at(0.8, 8.2), at(-1.6, 9), at(-4.6, 8), at(-7.8, 7), at(-8.6, 4.6), at(-6.6, 0.2), at(-4.4, -4), at(-3, -8), at(2, -9.6), at(7, -8.4), at(10.2, -5)], 4, true),
    band: [at(5.6, 8.1), at(5.7, 3), at(4.6, -4), at(2.6, -9.6)],
    knot: at(2.4, -10),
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

/** An empty hand, fingers long, carrying on the line of the forearm. */
export function openHand(j, side) {
  const s = j[side];
  const { d, n } = along(s.elbow, s.wrist, j.face);
  const at = (out, palm) => add(s.wrist, add(mul(d, out), mul(n, palm)));
  return { at, outline: smooth([at(-4, 2.6), at(1, 3), at(6, 2.2), at(10.5, 0.6), at(10, -1.2), at(5, -2.4), at(-4, -2.6)], 4, true), thumb: smooth([at(-1, 1.6), at(2, 4), at(5, 4.6)], 4) };
}
