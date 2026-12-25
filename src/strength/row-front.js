/**
 * The one-arm row from the front, held at the top: what its side view hides.
 * The shoulders stay level (no twist), and the elbow goes back close to the
 * ribs, not out wide. The same joints as the side view's Top card, given their
 * place across the body, seen from in front of the lifter's head (solid.js).
 */
import { brush, press, path } from './ink-brush.js';
import { smooth } from './anatomy.js';
import { camera, hull, ring, ball, joined, solid, tube, between } from './solid.js';

const HALF = 18; // middle of the body to a shoulder
const BENCH = { mid: -15, half: 14, top: 140, x0: 6, x1: 172 };

/** Primitives in a 200-wide picture from the shoulders to the bench, the lifter's working side on the left. j: the Top card's joints (near = the working arm). */
export function rowFront(j) {
  const cam = camera({ lift: 14, round: 180, aim: [110, 112, 0], far: 210, zoom: 1.12, mid: [100, 92] });
  const at = (p, z) => [p[0], p[1], z];
  const long = Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]);
  const t = [(j.shoulder[0] - j.hip[0]) / long, (j.shoulder[1] - j.hip[1]) / long];
  const n = [t[1], -t[0]];
  // trunk from the hips to the collar: [how far along, half width, half thickness]
  const slices = [[-0.1, 11, 8], [0.05, 13, 9.5], [0.35, 12.5, 9], [0.65, 15.5, 10.5], [0.88, 18, 10.5], [1.02, 16.5, 8.5], [1.1, 9, 6]].map(([u, w, h]) => ring(cam, at([j.hip[0] + t[0] * long * u, j.hip[1] + t[1] * long * u], 0), [0, 0, w], [n[0] * h, n[1] * h, 0]));
  const S = (o) => at(j.shoulder, o * HALF);
  const E = at(j.near.elbow, HALF + 3);
  const W = at(j.near.wrist, HALF + 2);
  const arm = (a, b, c) => solid([...tube(cam, a, b, [[-0.05, 5.8], [0.15, 6.4], [0.5, 5.6], [1, 4.2]]), ...tube(cam, b, c, [[0, 4.2], [0.25, 4.8], [0.6, 3.8], [0.95, 2.9]])], 'body');
  const box = (x0, x1, z0, z1, top, low, c, more) => path(hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [top, low].map((y) => cam.at([x, y, z]))))), c, more);
  const plate = (x) => [path(hull([...ring(cam, [x - 3.5, W[1], W[2]], [0, 0, 8.6], [0, 8.6, 0]), ...ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 8.6], [0, 8.6, 0])]), 'kit', { stroke: 'bg', sw: 2, under: true }), path(ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 6.6], [0, 6.6, 0]), 'panel'), path(ring(cam, [x + 3.5, W[1], W[2]], [0, 0, 2.6], [0, 2.6, 0]), 'kit')];
  const elbowF = between(S(-1), at(j.far.wrist, -HALF), 0.5);
  const head = [j.head[0], j.head[1], 0];
  const cap = [-7, -4, 0, 4, 7].map((x) => { const r = Math.sqrt(1 - (x / 9.4) ** 2); return ring(cam, [head[0] + t[0] * x, head[1] + t[1] * x, 0], [0, 0, 7.2 * r], [n[0] * 8 * r, n[1] * 8 * r, 0]); });
  const top = Math.min(...slices[4].map((p) => p[1]));
  const y = top + 1;
  const [xa, xb] = [cam.at(S(1))[0], cam.at(S(-1))[0]];
  return [
    { k: 'line', pts: [[xa - 15, y], [xb + 15, y]], w: 3.4, c: 'cyan' }, // the shoulders, level
    ...solid(tube(cam, at([j.hip[0], j.hip[1]], 9), at(j.near.knee, 13), [[0, 8], [1, 5.6]]), 'far'),
    box(BENCH.x0, BENCH.x1 - 20, BENCH.mid - BENCH.half, BENCH.mid + BENCH.half, BENCH.top, BENCH.top + 8, 'kit', { stroke: 'bg', sw: 2, under: true }),
    path(hull([[BENCH.x0, -1], [BENCH.x0, 1], [BENCH.x1 - 22, -1], [BENCH.x1 - 22, 1]].map(([x, o]) => cam.at([x, BENCH.top, BENCH.mid + o * (BENCH.half - 1.5)]))), 'panel'),
    ...arm(S(1), E, W),
    ...plate(W[0] - 10), path(ball(cam, W, 5), 'body', { stroke: 'bg', sw: 2, under: true }), ...plate(W[0] + 10),
    ...solid(joined(slices), 'body'),
    ...arm(S(-1), elbowF, at(j.far.wrist, -HALF)),
    path(ball(cam, at([j.far.wrist[0] + 2, j.far.wrist[1] + 2], -HALF), 5), 'body', { stroke: 'bg', sw: 2, under: true }),
    ...solid(joined(cap), 'body'),
    path(brush(smooth([-1, -0.5, 0, 0.5, 1].map((s) => cam.at([head[0] + t[0] * 2.5 + n[0] * 7.8 * Math.sqrt(1 - s * s * 0.98), head[1] + t[1] * 2.5 + n[1] * 7.8 * Math.sqrt(1 - s * s * 0.98), 7 * s])), 4), () => 4), 'mood'),
  ];
}
