/**
 * How the bench stands for each lift that uses one: the slope of the back pad and of the seat, in degrees up from
 * level (under 0: the free end hangs lower). Only settings a bench has (gear-draw.js notches). One table, so a lift's
 * words, its drawing and the bench card can be held to the same numbers (technique-truth.js benchMisses).
 *
 * With a leg attachment on, the bench is never flat and has no backrest: the attachment holds the far end of the back
 * pad up, the seat drops to match, and back pad and seat make one slope with its high end at the lever (knees: 'high').
 */
const FLAT = { back: 0, seat: 0 };
const LEVER = { back: 15, seat: -15, knees: 'high' };

export const BENCHES = {
  'db-bench': FLAT,
  'close-press': FLAT,
  row: FLAT,
  kickback: FLAT,
  'skull-crusher': FLAT,
  'rfe-split-squat': FLAT,
  'rfe-1half': FLAT,
  'preacher-curl': FLAT,
  'incline-press': { back: 30, seat: 10 },
  'cs-row': { back: 45, seat: 0 },
  'rear-delt-fly': { back: 45, seat: 0 },
  'incline-curl': { back: 60, seat: 10 }, // the seat is ours: the same notch that keeps the hips from sliding on the incline press
  triceps: { back: 75, seat: 10 },
  'seated-ohp': { back: 85, seat: 10 },
  'leg-extension': LEVER,
  'leg-curl': LEVER,
};
