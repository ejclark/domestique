/**
 * A lift in three dimensions, drawn flat: a camera, and round shapes seen
 * through it. The side view only knows left-right and up-down; a pose that
 * also knows how far out each joint is (figure.js openArm: z) can be looked at
 * from anywhere. Everything comes out as figure.js primitives.
 *
 * A point is [x, y, z]: x and y as in the side view's box (y grows downward),
 * z out from the middle of the body, plus toward the lifter's own left.
 */
import { path, EDGE } from './ink-brush.js';
import { smooth } from './anatomy.js';
import { rad } from './figure.js';

/**
 * A camera. lift: degrees above level; round: degrees off the lifter's feet
 * toward their left; aim: the point in the middle; far: how far away it stands;
 * zoom: picture units per unit there; mid: where aim lands in the picture.
 */
export function camera({ lift, round = 0, aim, far = 330, zoom = 1, mid }) {
  const [e, a] = [rad(lift), rad(round)];
  const ahead = [Math.cos(e) * Math.cos(a), -Math.sin(e), -Math.cos(e) * Math.sin(a)];
  const right = [Math.sin(a), 0, Math.cos(a)];
  const up = [Math.sin(e) * Math.cos(a), Math.cos(e), -Math.sin(e) * Math.sin(a)];
  const dot = (v, p) => v[0] * (p[0] - aim[0]) + v[1] * (aim[1] - p[1]) + v[2] * (p[2] - aim[2]);
  const size = (p) => (zoom * far) / (far + dot(ahead, p));
  return {
    /** Where a point lands in the picture. */
    at: (p) => { const s = size(p); return [mid[0] + s * dot(right, p), mid[1] - s * dot(up, p)]; },
    /** Picture units per unit at that point: near things are bigger. */
    size,
    /** How far from the camera, for what is in front of what. */
    depth: (p) => dot(ahead, p),
  };
}

/** The outline round a cloud of points (Andrew's monotone chain). */
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }
    return h.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

const ROUND = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 2 * Math.PI), Math.sin((i / 16) * 2 * Math.PI)]);
/** A ball, as the points of its outline. */
export const ball = (cam, p, r) => { const [x, y] = cam.at(p); const s = cam.size(p) * r; return ROUND.map(([c, d]) => [x + c * s, y + d * s]); };
/** A ring of points: middle, and the two half-widths as directions in space. */
export const ring = (cam, p, v, w) => ROUND.map(([c, d]) => cam.at([0, 1, 2].map((k) => p[k] + v[k] * c + w[k] * d)));

/** Slices joined pair by pair: the outlines that make up one round body. */
export const joined = (slices) => slices.slice(1).map((s, i) => hull([...slices[i], ...s]));
/** Shapes that are one body: a night edge round the whole, none inside. */
export const solid = (parts, c) => [...parts.map((p) => path(p, c, { stroke: 'bg', sw: EDGE * 2, under: true })), ...parts.map((p) => path(p, c, { stroke: c, sw: 0.4 }))]; // the thin stroke closes the hairline between neighbors

/** The point u of the way from a to b. */
export const between = (a, b, u) => a.map((v, k) => v + (b[k] - v) * u);
/** A limb's outlines from its thickness: rows of [how far along, radius], rounded between the rows. */
export const tube = (cam, a, b, rows) => joined(smooth(rows, 2).map(([u, r]) => ball(cam, between(a, b, u), r)));
