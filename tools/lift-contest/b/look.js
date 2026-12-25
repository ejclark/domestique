/**
 * How a lift is drawn and timed, in three layers: true for EVERY lift, for a FAMILY, for one LIFT. look(ex) merges them.
 * A third lift needs nothing here unless it truly differs.
 */
import { LIFT as WORDS } from '../content.js';

const EVERY = {
  stance: 4.5, // seconds each stance of a new lift is held in the walk-through: four stances, 18 s
  wordReps: 1, // reps of a new lift's first set that show every cue; the rep after shows (and says) one; then none
  size: 1, // the figure, against the height of the stage
  still: 1, // the same for the small stances in a row
};
const FAMILY = {
  standing: { still: 1.14 }, // a narrow picture: the stances can be drawn larger
  bench: { size: 1.14 }, // lying down: a lower, wider picture
};
const LIFT = {};

export const look = (ex) => ({ ...EVERY, ...(ex ? FAMILY[WORDS[ex].family] : null), ...(ex ? LIFT[ex] : null) });
