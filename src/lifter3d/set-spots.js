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
/** On the floor at the outside edge of a shoe, this far along it from under the ankle; aside 0: under the middle of it. */
const sole = (s, d, along, aside = 0.045) => {
  const { ahead, left } = facingOf(s), out = mul(left, sign(d) * Math.sign(left[2])), [c, n] = [Math.cos(rad(OUT)), Math.sin(rad(OUT))];
  const p = add(j(s, d, 'ankle'), add(mul(add(mul(ahead, c), mul(out, n)), along), mul(add(mul(ahead, -n), mul(out, c)), aside)));
  return [p[0], 0.008, p[2]];
};

/** The squat is seen from the front of his left: that foot and knee are the near ones. His thighs open a little, so only the far one looks level from there; the near one points at the camera. The line stops short of his hip, which is behind the near knee: all the way, it read as going from knee to knee. */
export const SET_SPOTS = {
  'bodyweight-squat': {
    heel: { at: (s) => sole(s, 'L', -0.07), line: (s) => [sole(s, 'L', -0.07), sole(s, 'L', 0.19)] },
    knee: { at: (s) => j(s, 'L', 'knee'), line: (s) => [j(s, 'L', 'knee'), add(sole(s, 'L', 0.215, 0), [0, 0.02, 0])] },
    thigh: { at: (s) => j(s, 'R', 'knee'), line: (s) => [j(s, 'R', 'knee'), add(mul(j(s, 'R', 'knee'), 0.42), mul(j(s, 'R', 'hip'), 0.58))] },
  },
};
