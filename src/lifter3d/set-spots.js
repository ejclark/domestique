/**
 * Where on him a set's one cue is (../strength/set-cues.js), in the set's own view: the camera holds still in a set, so every spot is one that shows from there.
 * at(s): the point the light comes to; line(s): what it draws there, a short line of points on the thing the words name. s: him as he is in the picture now. Metres.
 */
import { add, mul } from './maths.js';
import { sign } from './rig.js';
import { facingOf } from './spots.js';

const j = (s, d, name) => s.joints[d][name];
/** On the floor beside a shoe, this far ahead of the ankle. */
const sole = (s, d, ahead) => { const p = add(j(s, d, 'ankle'), mul(facingOf(s).ahead, ahead)); return [p[0], 0.008, p[2] + sign(d) * 0.05]; };

/** The squat is seen from the front of his left: that foot and knee are the near ones. His thighs open a little, so only the far one looks level from there; the near one points at the camera. */
export const SET_SPOTS = {
  'bodyweight-squat': {
    heel: { at: (s) => { const [x, , z] = sole(s, 'L', -0.06); return [x, 0.035, z]; }, line: (s) => [sole(s, 'L', -0.09), sole(s, 'L', 0.2)] },
    knee: { at: (s) => j(s, 'L', 'knee'), line: (s) => [j(s, 'L', 'knee'), sole(s, 'L', 0.18)] },
    thigh: { at: (s) => j(s, 'R', 'knee'), line: (s) => [j(s, 'R', 'knee'), j(s, 'R', 'hip')] },
  },
};
