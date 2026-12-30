/**
 * What a press looks like when the elbows are right and when they drift out: the same lift, the same body, only the angle between
 * ribs and upper arm changes. For the rest lesson ("where you should be, and where to stay away from"); the set never drifts.
 * The angles that are fine are the technique sheets' (a test holds these to them). Halfway to a right angle is the picture to
 * remember, so the lesson shows the low end of the range, near 45. Too wide is said as "harder on your shoulder", never as an injury:
 * coaches and a shoulder clinic warn about it, but a joint model of ten lifters found grip width and shoulder blades mattered more (the sheet's `honest`).
 */
import { SIDES } from './rig.js';
import { mix } from './maths.js';

export const FINE = { min: 45, max: 70 }, WIDE = 90;
/** The two arms of a lift's press apart from the angle: how far behind the back, how the palms turn, how the trunk leans. good, wide: what the arm is asked for an angle a little inside the fine range, and a right angle (the drawn arm lands within a degree). */
export const ELBOWS = { 'incline-press': { dip: 7, turn: 12, lean: 60, good: 46, wide: 90 }, 'db-bench': { dip: 18, turn: 10, apart: 0.022, good: 54, wide: 90 } };

/** A lift that can drift: { lift, set(0..1, blades) }, blades: how his shoulder blades stand, when that is what is shown (rounds.js). pressing: family-presses.js, given in so that nothing here loads the lifts. */
export function drifting(id, lift, pressing) {
  const how = ELBOWS[id]; if (!how || !lift) return null; let out = 0, blades = null;
  return { set: (d, b = null) => { out = d; blades = b; }, lift: { ...lift, pose: (k, now) => ({ ...lift.pose(k, now), ...(blades && { blades }), arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, { ...how, open: mix(how.good, how.wide, out) })])) }) } };
}
