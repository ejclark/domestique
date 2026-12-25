/**
 * The one-arm row from the front, held at the top: what its side view hides.
 * The shoulders stay level (no twist), and the elbow goes back close to the
 * ribs, not out wide. The same joints as the side view's Top card, given their
 * place across the body, seen from in front of the lifter's head (solid.js).
 */
import { brush, press, path } from './ink-brush.js';
import { smooth } from './anatomy.js';
import { add, arrow, rad } from './figure.js';
import { camera, hull, ring, ball, joined, solid, tube, between } from './solid.js';

const HALF = 18; // middle of the body to a shoulder
const BENCH = { mid: -15, half: 14, top: 140, x0: 6, x1: 172 };

/**
 * Primitives in a 200-wide picture from the shoulders to the bench, the lifter's working side on the left. j: the Top card's
 * joints, or any other moment's (near = the working arm). lift: how high it is seen from; more: extra marks, over the back; twist: degrees the chest turns open about the supporting shoulder,
 * which is the mistake; from: the Start card's joints, to show which end of the pull this is: the arm hanging long as a ghost, and the way up; line: the color of the line across the shoulders, null for none.
 */
export function rowFront(j, { twist = 0, line = 'cyan', lift = 14, more = null, from = null } = {}) {
  const cam = camera({ lift, round: 180, aim: [110, 112, 0], far: 210, zoom: 1.12, mid: [100, 92] });
  const at = (p, z) => [p[0], p[1], z];
  const long = Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]);
  const t = [(j.shoulder[0] - j.hip[0]) / long, (j.shoulder[1] - j.hip[1]) / long];
  const n = [t[1], -t[0]];
  // trunk from the hips to the collar: [how far along, half width, half thickness]
  const up = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
  const slices = [[-0.1, 11, 8], [0.05, 13, 9.5], [0.35, 12.5, 9], [0.65, 15.5, 10.5], [0.88, 18, 10.5], [1.02, 16.5, 8.5], [1.1, 9, 6]].map(([u, w, h]) => {
    const a = rad(twist * Math.min(Math.max(u, 0), 1));
    const [c, d] = [Math.cos(a), Math.sin(a)];
    return ring(cam, at(up([j.hip[0] + t[0] * long * u, j.hip[1] + t[1] * long * u], HALF * d), 0), [n[0] * w * d, n[1] * w * d, w * c], [n[0] * h * c, n[1] * h * c, -h * d]);
  });
  const [c, d] = [Math.cos(rad(twist)), Math.sin(rad(twist))];
  const S = (o) => at(up(j.shoulder, HALF * d * (1 + o)), HALF * (c * (1 + o) - 1)); // turns about the shoulder that holds him up
  const E = at(up(j.near.elbow, 2 * HALF * d), HALF * (2 * c - 1) + 3 + 10 * d);
  const W = at(up(j.near.wrist, 2 * HALF * d), HALF * (2 * c - 1) + 2 + 8 * d);
  const arm = (a, b, c) => solid([...tube(cam, a, b, [[-0.05, 5.8], [0.15, 6.4], [0.5, 5.6], [1, 4.2]]), ...tube(cam, b, c, [[0, 4.2], [0.25, 4.8], [0.6, 3.8], [0.95, 2.9]])], 'body');
  const box = (x0, x1, z0, z1, top, low, c, more) => path(hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [top, low].map((y) => cam.at([x, y, z]))))), c, more);
  const low = from && at(from.near.wrist, HALF + 1); // where the weight hung
  const ghost = low ? [...tube(cam, S(1), low, [[0, 5], [0.5, 4.6], [1, 3.4]])] : [];
  const plate = (x) => [path(hull([...ring(cam, [x - 3.5, W[1], W[2]], [0, 0, 8.6], [0, 8.6, 0]), ...ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 8.6], [0, 8.6, 0])]), 'kit', { stroke: 'bg', sw: 2, under: true }), path(ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 6.6], [0, 6.6, 0]), 'panel'), path(ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 2.6], [0, 2.6, 0]), 'kit')];
  const elbowF = between(S(-1), at(j.far.wrist, -HALF), 0.5);
  const head = at(up(j.head, HALF * d * 0.9), 0);
  const cap = [-7, -4, 0, 4, 7].map((x) => { const r = Math.sqrt(1 - (x / 9.4) ** 2); return ring(cam, [head[0] + t[0] * x, head[1] + t[1] * x, 0], [0, 0, 7.2 * r], [n[0] * 8 * r, n[1] * 8 * r, 0]); });
  const [A, B] = [cam.at(S(1)), cam.at(S(-1))];
  const [ux, uy] = [(B[0] - A[0]) / Math.hypot(B[0] - A[0], B[1] - A[1]), (B[1] - A[1]) / Math.hypot(B[0] - A[0], B[1] - A[1])];
  const over = Math.max(...slices[4].map((p) => (p[0] - A[0]) * uy - (p[1] - A[1]) * ux)) - 1; // just clear of the back
  const edge = ([x, y], k) => [x + uy * over + ux * k, y - ux * over + uy * k];
  return [
    ...solid(tube(cam, at([j.hip[0], j.hip[1]], 9), at(j.near.knee, 13), [[0, 8], [1, 5.6]]), 'far'),
    box(BENCH.x0, BENCH.x1 - 20, BENCH.mid - BENCH.half, BENCH.mid + BENCH.half, BENCH.top, BENCH.top + 8, 'kit', { stroke: 'bg', sw: 2, under: true }),
    path(hull([[BENCH.x0, -1], [BENCH.x0, 1], [BENCH.x1 - 22, -1], [BENCH.x1 - 22, 1]].map(([x, o]) => cam.at([x, BENCH.top, BENCH.mid + o * (BENCH.half - 1.5)]))), 'panel'),
    ...(low ? [path(ghost, 'ghost'), path(ring(cam, low, [0, 0, 8.6], [0, 8.6, 0]), 'ghost'), path(ring(cam, low, [0, 0, 5.6], [0, 5.6, 0]), 'panel'), path(ring(cam, low, [0, 0, 2.4], [0, 2.4, 0]), 'ghost')] : []),
    ...arm(S(1), E, W),
    ...plate(W[0] - 10), path(ball(cam, W, 5), 'body', { stroke: 'bg', sw: 2, under: true }), ...plate(W[0] + 10),
    ...(low ? arrow(add(cam.at(low), [-15, 2]), add(cam.at([low[0], W[1], low[2]]), [-15, 2]), { w: 4 }) : []),
    ...solid(joined(slices), 'body'),
    ...arm(S(-1), elbowF, at(j.far.wrist, -HALF)),
    path(ball(cam, at([j.far.wrist[0] + 2, j.far.wrist[1] + 2], -HALF), 5), 'body', { stroke: 'bg', sw: 2, under: true }),
    ...(more ? more({ cam, on: (u, h) => at(up([j.hip[0] + t[0] * long * u, j.hip[1] + t[1] * long * u], HALF * Math.sin(rad(twist * u)) + h), 0) }) : []),
    ...(line ? [{ k: 'line', pts: [edge(A, -15), edge(B, 15)], w: 3.4, c: line }] : []), // the shoulders, level when he does it right
    ...solid(joined(cap), 'body'),
    path(brush(smooth([-1, -0.5, 0, 0.5, 1].map((s) => cam.at([head[0] + t[0] * 2.5 + n[0] * 7.8 * Math.sqrt(1 - s * s * 0.98), head[1] + t[1] * 2.5 + n[1] * 7.8 * Math.sqrt(1 - s * s * 0.98), 7 * s])), 4), () => 3), 'mood'),
  ];
}
