/** Dumbbell bench press: the scene's own motion (../poses.js), told as a lift like the rest, so the same rulers, judges and camera serve it. */
import { FOOT_END } from './family-ways.js';
import { lying, PRESS } from '../poses.js';
import { BEAT } from '../rep.js';
import { facing, lyingOn, levered, footing, mix } from './family-presses.js';

/** His seat rests on the pad too, not only his upper back: hips and ribs lie 3 degrees flatter to the pad than the scene's own pose, which left the seat 1.5 cm in the air. */
const seated = (breath) => ({ pelvis: facing(83), chest: facing(92 - 1.2 * breath) });

export default {
  id: 'db-bench', starts: 'top', still: ['feet', 'hips'], beat: BEAT,
  bench: { incline: 0, seat: 0 }, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['chest'],
  rest: lyingOn(), once: true,
  work: (s) => levered(s),
  cameraWrong: { front: FOOT_END }, // where wide elbows show
  wrong: 'His elbows go straight out to the sides, a T.',
  pose: (k, { breath = 1, wrong = 0 }) => ({ ...lying(k, { ...PRESS, open: mix(50, 88, wrong), dip: mix(PRESS.dip, 8, wrong) }, { breath }), ...seated(breath), legs: footing(-0.33, 0.25) }),
  camera: { three: [-0.74, 0.62, 0.62] },
  sourced: ['The numbers of the bench press sheet (src/strength/technique-sheets/db-bench.js).'], ours: ['See PRESS in ../poses.js; the elbow opens 50 from the ribs here, the middle of what the sheet allows; the feet stand 6 cm wider here, because the calves went into the seat pad.'],
};
