/**
 * What the side view of a one-leg lift hides, seen from in front of the lifter
 * and held at the bottom. A split stance: the feet on two tracks about hip
 * width, the front knee over its toes. A one-leg deadlift: hips and shoulders
 * level, not rolled open. The same joints as the side view's Bottom card, given
 * their place across the body (solid.ts), so the two views can't disagree.
 *
 * x runs toward you, z out to the lifter's own sides: near (+) is the left of
 * this picture. ink-stance.ts shows them, before the set only.
 */
import { joints } from './figure.js';
import { brush, press, path, solid } from './ink-brush.js';
import { smooth } from './anatomy.js';
import { camera, hull, ring, ball, joined, tube, between } from './solid.js';
import splitSquat from './moves/split-squat.js';
import reverseLunge from './moves/reverse-lunge.js';
import raised from './moves/rfe-split-squat.js';
import oneLeg from './moves/sl-rdl.js';
import calfRaise from './moves/calf-raise.js';
import { calfFront } from './calf-plate.js';

const HALF = 17; // middle of the body to a shoulder
const TRACK = 9; // middle of the body to a foot, a knee, a hip joint: feet hip width apart
const FLOOR = 182;
const at = (p, z) => [p[0], p[1], z];
const edge = { stroke: 'bg', sw: 2, under: true };

/** You stand in front of his standing foot, eyes a little above his hips: the same spot for each of them. */
const stand = (j) => camera({ lift: 12, round: 180, aim: [j.near.ankle[0] - 36, 126, 0], far: 230, zoom: 1.05, mid: [100, 100] });

/** Trunk, neck and head with the headband, on the side view's joints. bow: the crown shows (a back near level). */
function body(cam, j) {
  const long = Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]);
  const t = [(j.shoulder[0] - j.hip[0]) / long, (j.shoulder[1] - j.hip[1]) / long];
  const n = [-t[1], t[0]]; // the way the chest faces
  const on = (u) => at([j.hip[0] + t[0] * long * u, j.hip[1] + t[1] * long * u], 0);
  const slice = ([u, w, h]) => ring(cam, on(u), [0, 0, w], [n[0] * h, n[1] * h, 0]);
  const trunk = [[0.12, 14, 9.5], [0.36, 12.6, 9], [0.65, 15.4, 10.5], [0.88, 17.6, 10.5], [1.02, 16, 8.5], [1.12, 8, 6]].map(slice);
  const hips = [[-0.16, 11, 8], [-0.04, 14.6, 9.5], [0.14, 14.2, 9.6]].map(slice);
  const h = [(j.head[0] - j.shoulder[0]) / 15, (j.head[1] - j.shoulder[1]) / 15];
  const f = [-h[1], h[0]];
  const skull = [-8, -5, 0, 5, 8, 9.8].map((x) => { const r = Math.sqrt(1 - (x / 10.4) ** 2); return ring(cam, [j.head[0] + h[0] * x, j.head[1] + h[1] * x, 0], [0, 0, 7.4 * r], [f[0] * 8.2 * r, f[1] * 8.2 * r, 0]); });
  const band = [-1, -0.5, 0, 0.5, 1].map((s) => { const out = 8.2 * Math.sqrt(1 - s * s * 0.98); return cam.at([j.head[0] + h[0] * 3 + f[0] * out, j.head[1] + h[1] * 3 + f[1] * out, 7.4 * s]); });
  return {
    trunk: solid(joined(trunk), 'body'), hips: solid(joined(hips), 'far'),
    chest: path(brush(smooth([-11, 0, 11].map((z) => { const p = on(0.68); const o = 10 - Math.abs(z) * 0.12; return cam.at([p[0] + n[0] * o, p[1] + n[1] * o + (z ? -1.5 : 0), z]); }), 5), press(1.8, 0.5)), 'bg'),
    head: [...solid(tube(cam, at(j.shoulder, 0), at(j.head, 0), [[0, 5.4], [0.6, 4.8]]), 'body'), ...solid(joined(skull), 'body'), path(brush(smooth(band, 4), () => 4), 'mood')],
  };
}

/** Thigh, shin and shoe. z: how far out the hip, the knee and the foot are. */
function leg(cam, hip, s, [a, b, c]) {
  const [H, K, A] = [at(hip, a), at(s.knee, b), at(s.ankle, c)];
  const shoe = tube(cam, at(s.heel, c), at(s.toe, c * 1.12), [[0, 4.4], [0.5, 5.4], [1, 5.6]]);
  return {
    thigh: [...tube(cam, H, K, [[0, 8.4], [0.35, 8.2], [0.8, 6.2], [1, 5.8]])],
    shin: [...tube(cam, K, A, [[0, 5.6], [0.3, 6], [0.7, 4], [1, 3.4]])],
    shorts: tube(cam, H, between(H, K, 0.5), [[0, 9], [0.7, 8.8], [1, 8.2]]),
    shoe,
  };
}

/** An arm hanging long. */
const arm = (cam, S, W) => { const E = between(S, W, 28 / 55); return solid([...tube(cam, S, E, [[-0.05, 5.6], [0.15, 6.2], [0.5, 5.4], [1, 4.2]]), ...tube(cam, E, W, [[0, 4.2], [0.25, 4.7], [0.6, 3.8], [0.95, 2.9]])], 'body'); };
const fist = (cam, W) => path(ball(cam, W, 5), 'body', edge);
/** One end of a dumbbell whose handle points at you. */
const plate = (cam, p) => [path(ring(cam, p, [0, 0, 8.6], [0, 8.6, 0]), 'kit', edge), path(ring(cam, p, [0, 0, 6.4], [0, 6.4, 0]), 'panel'), path(ring(cam, p, [0, 0, 2.6], [0, 2.6, 0]), 'kit')];

/** The bottom of a split squat, lunge or raised split squat from the front. bench: the pad the back foot is on, { x0, x1, y }. */
export function splitFront(j, { bench = null }                  = {}) {
  const cam = stand(j);
  const front = leg(cam, j.hip, j.near, [TRACK, TRACK + 1.5, TRACK + 1.5]);
  const back = leg(cam, j.hip, j.far, [-TRACK, -TRACK - 1, -TRACK - 1]);
  const B = body(cam, j);
  const hand = (o) => at(j.near.wrist, o * (HALF + 5));
  const arms = [1, -1].flatMap((o) => [...plate(cam, [j.near.wrist[0] - 14, j.near.wrist[1] + 3, o * (HALF + 5)]).slice(0, 2), ...arm(cam, at(j.shoulder, o * HALF), hand(o)), fist(cam, hand(o)), ...plate(cam, [j.near.wrist[0] + 14, j.near.wrist[1] + 3, o * (HALF + 5)])]);
  const track = (z) => ({ k: 'line', pts: [cam.at([44, FLOOR, z]), cam.at([j.near.toe[0] + 8, FLOOR, z])], w: 2.2, c: 'cyan', dash: [5, 3] });
  const box = (z0, z1, x0, x1, top, low, c, more) => path(hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [top, low].map((y) => cam.at([x, y, z]))))), c, more);
  const pad = bench ? [box(-TRACK - 20, -TRACK + 12, bench.x0, bench.x1, bench.y, bench.y + 8, 'kit', edge), ...[-TRACK - 16, -TRACK + 8].map((z) => box(z - 2, z + 2, bench.x1 - 14, bench.x1 - 10, bench.y + 8, FLOOR, 'kit', edge))] : [];
  return [
    track(TRACK + 1.5), track(-TRACK - 1.5), ...pad,
    ...solid([...back.shin, ...back.shoe], 'far'), ...solid(back.thigh, 'far'),
    ...B.trunk, ...B.hips, B.chest, ...arms, ...B.head,
    ...solid(front.shoe, 'body'), ...solid(front.shin, 'body'), ...solid(front.thigh, 'body'), ...solid(front.shorts, 'far'),
    path(ball(cam, at(j.near.knee, TRACK + 1.5), 5.6), 'body', edge),
    { k: 'line', pts: [cam.at([j.near.knee[0] + 6, j.near.knee[1], TRACK + 1.5]), cam.at([j.near.toe[0] + 5, j.near.toe[1] - 3, TRACK + 1.5])], w: 3.6, c: 'cyan' },
  ];
}

/** The bottom of the one-leg deadlift from the front: he stands on the near leg, the weight in the other hand. */
export function hingeFront(j) {
  const cam = stand(j);
  const stands = leg(cam, j.hip, j.near, [TRACK, TRACK - 1, TRACK - 2]);
  const kick = leg(cam, j.hip, j.far, [-TRACK, -TRACK, -TRACK + 1]);
  const B = body(cam, j);
  const W = at(j.far.wrist, -HALF + 7);
  const rest = at(j.near.wrist, TRACK + 9);
  const [a, b] = [cam.at(at(j.shoulder, HALF + 2)), cam.at(at(j.shoulder, -HALF - 2))];
  const end = (z) => box3(cam, [W[0], W[1], W[2] + z]);
  return [
    { k: 'line', pts: [cam.at([60, FLOOR, 34]), cam.at([60, FLOOR, -34])], w: 1.4, c: 'rule' },
    ...solid([...kick.shoe, ...kick.shin, ...kick.thigh], 'far'),
    ...solid(stands.shoe, 'body'), ...solid([...stands.shin, ...stands.thigh], 'body'), ...solid(stands.shorts, 'far'), ...B.hips, ...B.trunk,
    ...arm(cam, at(j.shoulder, HALF), rest), fist(cam, rest),
    path(hull([-9, 9].flatMap((z) => ring(cam, [W[0], W[1], W[2] + z], [2.4, 0, 0], [0, 2.4, 0]))), 'kit', edge), end(-12), end(12),
    ...arm(cam, at(j.shoulder, -HALF), W), fist(cam, W),
    { k: 'line', pts: [[a[0] - 13, a[1] - 9], [b[0] + 13, b[1] - 9]], w: 3.4, c: 'cyan' }, ...B.head,
  ];
}
/** A dumbbell's end seen from the side: a block. */
const box3 = (cam, [x, y, z]) => path(hull([-3.6, 3.6].flatMap((d) => ring(cam, [x, y, z + d], [8.2, 0, 0], [0, 8.2, 0]))), 'kit', edge);

/** For ink-stance.ts STANCES: a picture of its own, the part of it that shows, and its words when the teaching's start line says none. */
const split = (move, more ) => ({ draw: () => splitFront(joints(move.cards.bottom.pose), more), top: 22, low: 190, spot: [128, 14], w: 66, h: 84 }); // top right: the room every one of them leaves, with the hand close-up on the left
export const FRONT_VIEWS = {
  'split-squat': split(splitSquat),
  'reverse-lunge': split(reverseLunge),
  'rfe-split-squat': split(raised, { bench: raised.supports[0] }),
  'rfe-1half': split(raised, { bench: raised.supports[0] }),
  'sl-rdl': { draw: () => hingeFront(joints(oneLeg.cards.bottom.pose)), top: 34, low: 190, words: 'Hips level' },
  'calf-raise': { draw: () => calfFront(joints(calfRaise.cards.top.pose)), top: 40, low: 176, words: 'Ankle straight', spot: [6, 12], w: 58, h: 55 },
};
