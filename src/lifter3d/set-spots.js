/**
 * Where on him a set's one cue is (../strength/set-cues.js), in the set's own view: the camera holds still in a set, so every spot is one that shows from there.
 * at(s): the point the light comes to; line(s): what it draws there, a short line of points on the thing the words name. s: him as he is in the picture now. Metres.
 */
import { add, mul, rad } from './maths.js';
import { sign } from './rig.js';
import { facingOf } from './spots.js';

const j = (s, d, name) => s.joints[d][name];
/** How far his toes are turned out in the squats, degrees (lifts/bodyweight-squat.js TOES). */
const OUT = 16;
/** On the floor by a shoe, this far along it from under the ankle and this far to its outside; 0: under the middle of it. */
const sole = (s, d, along, aside = 0) => {
  const { ahead, left } = facingOf(s), out = mul(left, sign(d) * Math.sign(left[2])), [c, n] = [Math.cos(rad(OUT)), Math.sin(rad(OUT))];
  const p = add(j(s, d, 'ankle'), add(mul(add(mul(ahead, c), mul(out, n)), along), mul(add(mul(ahead, -n), mul(out, c)), aside)));
  return [p[0], 0.004, p[2]];
};
/** The set's view goes round him this far from his front (spots.js). A mark that lies level in the picture runs across it on the floor, a little nearer than the shoe, so it is under it and not on it. */
const VIEW = 38;
const under = (s, p, [from, to], nearer) => {
  const { ahead, left } = facingOf(s), [c, n] = [Math.cos(rad(VIEW)), Math.sin(rad(VIEW))], across = add(mul(ahead, -c), mul(left, n)), front = add(mul(ahead, n), mul(left, c));
  return [from, to].map((m) => add(p, add(mul(across, m), mul(front, nearer))));
};

/**
 * The squat is seen from the front of his left. Heels: the far foot, which shows from the side, so the mark lies flat right under its heel; the near one points at the camera, and
 * there it looked like a stick lying beside the shoe. Knees: the near one, down to the top of the toes of the same foot, with the toes left in sight. Thighs: they open a little, so
 * only the far one looks level from there. Its line stops short of his hip, which is behind the near knee: all the way, it read as going from knee to knee;
 * and the ring closes on the middle of it, since on the knee it said knee. bar: a plain bar, without the two dots of a measure: on the floor by a shoe they made a tiny dumbbell.
 */
export const SET_SPOTS = {
  'bodyweight-squat': {
    heel: { bar: true, at: (s) => add(sole(s, 'R', -0.05, -0.03), [0, 0.035, 0]), line: (s) => under(s, sole(s, 'R', -0.04, -0.05), [-0.1, 0.004], 0.03) },
    knee: { at: (s) => j(s, 'L', 'knee'), line: (s) => [j(s, 'L', 'knee'), add(sole(s, 'L', 0.185), [0, 0.056, 0])] },
    thigh: { at: (s) => add(mul(j(s, 'R', 'knee'), 0.71), mul(j(s, 'R', 'hip'), 0.29)), line: (s) => [j(s, 'R', 'knee'), add(mul(j(s, 'R', 'knee'), 0.42), mul(j(s, 'R', 'hip'), 0.58))] },
  },
};
