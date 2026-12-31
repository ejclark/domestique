/**
 * The gentle moves of a rest and the warm-up (../../strength/between.js says when): each is a pose like a lift's, in a file of its own here, and what is told about it below.
 * A stretch goes the way a lift is taught (../../lift-lesson.js): he eases into it well, the one mistake shows, then well again while the camera closes in and the muscle
 * that is pulled lights up (glow.js) and he holds it with them. The second time in a workout there is no mistake: he holds from the start.
 * No page here and no three.js: moveAt() is numbers, so a test can ask it.
 *
 *   view, close: where the camera stands, { round, up } (swing.js); near(joints): the points that fill the picture close by
 *   glow: where the muscle lies on him at rest (glow.js), side: the leg or side it is on
 *   rocks: seconds of one there-and-back, for a move that isn't held; swings: the same for one of the warm-up, that goes on from its first moment with nothing to teach
 */
import { clamp, mix, smooth } from '../maths.js';

const around = (p, x, y) => [[p[0] - x, p[1] - y, p[2]], [p[0] + x, p[1] + y, p[2]], [p[0] - x, p[1] + y, p[2]], [p[0] + x, p[1] - y, p[2]]];
export const MOVES = {
  'hip-hold': { view: { round: 24, up: 5 }, close: { round: 34, up: 3 }, near: (j) => around(j.L.hip, 0.24, 0.3), glow: { path: [[0.112, 1.0, 0.1], [0.122, 0.92, 0.106], [0.132, 0.82, 0.126], [0.13, 0.7, 0.128]], wide: 0.05 }, side: 'L' },
  'ankle-rock': { view: { round: 168, up: 5 }, close: { round: 212, up: 5 }, near: (j) => around([(j.R.ankle[0] + j.R.knee[0]) / 2, 0.24, j.R.ankle[2]], 0.24, 0.24), glow: { path: [[0.16, 0.44, -0.055], [0.168, 0.34, -0.052], [0.178, 0.22, -0.034], [0.188, 0.11, -0.03]], wide: 0.042 }, side: 'R', rocks: 4.4 },
  'bench-reach': { view: { round: 20, up: 8 }, close: { round: 14, up: 16 }, near: (j) => around([(j.L.shoulder[0] + j.hips[0]) / 2 - 0.04, (j.L.shoulder[1] + j.hips[1]) / 2, j.L.shoulder[2]], 0.3, 0.2), glow: { path: [[0.19, 1.27, -0.036], [0.172, 1.2, -0.044], [0.14, 1.12, -0.052], [0.095, 1.04, -0.062]], wide: 0.066 }, side: 'L' },
  'arm-swing': { view: { round: 62, up: 6 }, swings: 2.6 },
};
export const isMove = (id) => Object.hasOwn(MOVES, id);
/** Seconds: easing in, the mistake and back, the camera's way in, and the light's. */
export const PACE = { in: 4, wrong: 3, close: 1.6, light: 1.2 };

/** From one end to the other and back, softly: 0 at u 0 and 1, 1 in the middle. */
const sway = (u) => 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
/**
 * What he does `t` seconds into a move. @param {string} id @param {number} t @param {{taught?: boolean, sec?: number}} o taught: they have seen its mistake today; sec: how long it lasts
 * @returns {{part: 'in'|'wrong'|'hold', k: number, drift: number, near: number, lit: number, breath: number}} k: how far into the pose; drift: into the mistake; near: how far the camera has closed in; lit: the muscle; all 0..1
 */
export function moveAt(id, t, { taught = false, sec = 20 } = {}) {
  if (MOVES[id].swings) return { part: 'hold', k: sway(t / MOVES[id].swings), drift: 0, near: 0, lit: 0, breath: 0.5 + 0.5 * Math.cos((2 * Math.PI * t) / 5) };
  const { rocks } = MOVES[id], from = taught ? PACE.in : PACE.in + PACE.wrong, x = clamp(t, 0, sec), part = x < PACE.in ? 'in' : x < from ? 'wrong' : 'hold', breath = 0.5 + 0.5 * Math.cos((2 * Math.PI * x) / 5);
  const drift = taught ? 0 : smooth(PACE.in, PACE.in + 0.9, x) * (1 - smooth(from - 0.7, from + 0.2, x));
  const near = smooth(from, from + PACE.close, x), lit = smooth(from + PACE.close * 0.5, from + PACE.close * 0.5 + PACE.light, x) * (rocks ? mix(0.45, 1, sway((x - from) / rocks + 0.5)) : 1);
  const k = rocks ? (x < PACE.in ? smooth(0, PACE.in, x) : x < from ? 1 : 1 - 0.85 * sway((x - from) / rocks)) : smooth(0, PACE.in, x);
  return { part, k, drift, near, lit, breath };
}
/** The move's own pose, loaded when it is asked for. */
export const loadMove = (id) => ({ 'hip-hold': () => import('./hip-hold.js'), 'ankle-rock': () => import('./ankle-rock.js'), 'bench-reach': () => import('./bench-reach.js'), 'arm-swing': () => import('./arm-swing.js') })[id]().then((m) => m.default);
