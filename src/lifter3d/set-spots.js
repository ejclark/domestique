/**
 * Where on him a set's one cue is (../strength/set-cues.js), in the set's own view: the camera holds still in a set, so every spot is on the side that faces it.
 * at(s): the point the light comes to; line(s): what it draws there, a short line of points on the thing the words name. s: him as he is in the picture now. Metres.
 */
import { add, mul } from './maths.js';
import { sign } from './rig.js';
import { facingOf } from './spots.js';

/** The side the set's view sees whole. */
const NEAR = 'L';
const j = (s, name) => s.joints[NEAR][name];
/** On the floor beside the near shoe, this far ahead of the ankle. */
const sole = (s, ahead) => { const p = add(j(s, 'ankle'), mul(facingOf(s).ahead, ahead)); return [p[0], 0.008, p[2] + sign(NEAR) * 0.05]; };

export const SET_SPOTS = {
  'bodyweight-squat': {
    heel: { at: (s) => { const [x, , z] = sole(s, -0.06); return [x, 0.035, z]; }, line: (s) => [sole(s, -0.09), sole(s, 0.2)] },
    knee: { at: (s) => j(s, 'knee'), line: (s) => [j(s, 'knee'), sole(s, 0.18)] },
    thigh: { at: (s) => j(s, 'knee'), line: (s) => [j(s, 'knee'), j(s, 'hip')] },
  },
};
