/** Squats and lunges for the 3D lifter: words and shapes they share. Angles in degrees, metres on the floor, k 0 standing and 1 at the bottom. */
import { way, swung, limb, flat, onBall, legTo } from './kit.js';
import { turn, mix, clamp, smooth, rad, deg } from '../maths.js';
import { facing, planted, sign } from '../rig.js';

/** A line drawn smoothly through [k, value] points: slopes shared between neighbours, never past the points at a peak. Values may be numbers or lists. */
export function through(points) {
  const ks = points.map((p) => p[0]), many = Array.isArray(points[0][1]), V = points.map((p) => (many ? p[1] : [p[1]])), n = ks.length;
  const cut = (i, a) => (V[i + 1][a] - V[i][a]) / (ks[i + 1] - ks[i]);
  const slope = V.map((v, i) => v.map((_, a) => { if (i === 0) return cut(0, a); if (i === n - 1) return cut(n - 2, a); const [p, q] = [cut(i - 1, a), cut(i, a)]; return p * q <= 0 ? 0 : (2 * p * q) / (p + q); }));
  return (k) => {
    const x = clamp(k, ks[0], ks[n - 1]); let i = 0; while (i < n - 2 && x > ks[i + 1]) i++;
    const h = ks[i + 1] - ks[i], t = (x - ks[i]) / h, t2 = t * t, t3 = t2 * t;
    const out = V[i].map((v, a) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * slope[i][a] + (3 * t2 - 2 * t3) * V[i + 1][a] + (t3 - t2) * h * slope[i + 1][a]);
    return many ? out : out[0];
  };
}
/** 0 at both ends of the way, 1 in the middle. */
export const hump = (k) => 4 * clamp(k) * (1 - clamp(k));
/** Easing onto straight legs: a knee turns fastest just before it is straight, so the last bit up is taken slower, or it snaps shut. */
export const gently = (k, over = 0.09) => (k * k * (1 + over)) / (k + over);
/** How far the joints have bent when the hips have come k of the way down: they fold fast near the top and slower near level, as a leg's height goes with the cosine. */
export const folded = (k, from = 14, to = 88) => { const [a, b] = [Math.cos(rad(from)), Math.cos(rad(to))]; return (deg(Math.acos(mix(a, b, clamp(k)))) - from) / (to - from); };
/** The trunk from its lean: the low back stays long, the head comes only part of the way so the eyes stay ahead. turn: his hips to the left; breath: 1 a full chest, which lifts it two and a half degrees; the head goes part of the way with it. push: the ribs give a degree to the weight as he drives. */
export const trunk = (lean, { low = 2, high = -1, look = 0.55, turn = 0, tip = 0, breath = 1, push = 0 }                                                                                                           = {}) => ({ pelvis: facing(-(lean + low), { twist: turn, roll: tip }), chest: facing(-(lean + high + 2.5 * (1 - breath) + push), { twist: turn * 0.25 }), head: facing(-(lean * look + 2 * (1 - breath) - 1.5 * push)) });

/**
 * The lower back gives as he sits down, however straight he tries to hold it: the pelvis tips less than the chest, so the trunk curves a little.
 * Experienced lifters gave 18 degrees between the second and the lowest lumbar level at 70% of their best (range 9 to 28, PMC11368446); ours
 * stays near the low end so it never looks rounded. Answers trunk()'s low and high: degrees the pelvis and the chest lean past the trunk's own line.
 */
export const rounding = (f, bend = 11) => ({ low: mix(1, -0.55 * bend, smooth(0.15, 1, f)), high: mix(-1.5, 0.45 * bend - 1.5, smooth(0.15, 1, f)) });
/** A dumbbell hanging in a long arm beside the hip, palm in. swing: degrees forward of straight down; dip: how far its front end hangs lower. */
export const hangs = (s, { swing = 0, wide = 10, soft = 7, toe = 3, dip = 3 }                                                                               = {}) => limb(swung(s, swing - soft * 0.55, wide + 1), swung(s, swing + soft * 0.45, wide - 3), { handle: way(s, -Math.cos(rad(toe)), Math.sin(rad(dip)), Math.sin(rad(toe))) });

/** Shoulders riding on the breath and the weight: they sink as it goes out, and the weights pull them down a touch as he drives. */
export const riding = (breath, { back = 2, up = -1, push = 0 }                                             = {}) => ({ back: back - 1.5 * (1 - breath), up: up - 3 * (1 - breath) - 2 * push });
/** Two dumbbells and shoes that bend at the ball. */
export const TWO_BELLS = [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }, { kind: 'toes' }];
/** The back leg: up on its ball, knee hanging down and forward. x is where the ball stands. */
export const backLeg = (s, x, out, lift, height = 0) => ({ ...onBall(s, x, out, lift, { toes: 3, height }), pole: [-1, -0.6, sign(s) * 0.06] });
/** Share of the way at u of a move that starts and stops softly, as a swinging foot does. */
export const glide = (u) => { const x = clamp(u); return x * x * x * (10 - 15 * x + 6 * x * x); };
/** The front leg: flat foot, knee over the toes. */
export const frontLeg = (s, x, out) => legTo(s, flat(s, x, out, 6), { apart: 0.02 });
/** The top of a shoe over the ankle's height, at three places along it, metres ahead of the ankle joint: its instep, its toe box, its tip. */
const LACES = [[0.02, 0.026], [0.144, -0.018], [0.183, -0.029]];
/** A foot lying laces down on something `top` high, its toe box at x: `down` degrees its toes point below level behind him. Only its lowest place touches. */
export function onLaces(s, x, out, down, top) {
  const foot = planted(s, 2, 180 - down), at = (p) => turn(foot, [0, p[1], p[0]]), low = Math.min(...LACES.map((p) => at(p)[1]));
  return { ankle: [x - at(LACES[1])[0], top - low, sign(s) * out], foot, pole: [-1, -0.6, sign(s) * 0.06] };
}
