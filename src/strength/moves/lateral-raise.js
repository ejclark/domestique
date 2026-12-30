/**
 * Dumbbell lateral raise, standing, drawn from the front (figure-views.js:
 * the arms move out to the sides, which a side view can't show). Set up is
 * where the light dumbbells sit (beside your feet), then two steps:
 * squat down to them, knees bent and back flat (side view, figure-g4.js; fix list
 * r7), then stand tall with soft knees (front view); the Finish card sets
 * them back the same way
 * (fix list r4: a way in and a way out, drawn). The rep starts at the
 * bottom, dumbbells at the sides of the thighs (no weight number in the
 * words: the start line under the Set up picture owns it). The arms rise a
 * little in front of straight out (about 20 degrees forward, the scapular
 * plane), shown in an inset from above, and stop with the elbows at
 * shoulder height, a touch higher than the hands (r4: "lead with the
 * elbows" drawn, not only said). Move file format: docs/strength-moves.md.
 * Cues are standard coaching cues, not trial results (no source in
 * sources.js covers form).
 */
import { leg, arm, dumbbell } from '../figure.js';
import { dbEnd, planeInset, shrug } from '../figure-arms.js';
import { dbFloorPick } from '../figure-g4.js';

const legs = { near: leg([113, 175.5], 20, -1), far: leg([87, 175.5], 160, 1) };
// bend 0 (figure-views.js): the arm drawn straight from shoulder to hand, shortened as it points a
// little toward you. Start uses it, so the looping rep (which keeps Start's bend) never folds the
// elbows mid-way; the still Top and Down cards show the soft bend.
const stand = (near, far, b = 1) => ({ hip: [100, 100], lean: 0, head: 0, legs, arms: { near: arm(near, -b), far: arm(far, b) } });
const mirror = (p) => [200 - p[0], p[1]];
const both = (p, b = 1) => stand(p, mirror(p), b);

// the hand on its arc about the shoulder (shoulders at y 52): deg from hanging straight down
const R = 53; // a touch short of the full 55: elbows soft
const at = (deg) => [115 + R * Math.sin((deg * Math.PI) / 180), 52 + R * Math.cos((deg * Math.PI) / 180)];
const sides = both(at(10), 0); // dumbbells at the sides of the thighs; a slight elbow bend doesn't show from the front
const HANDS = [166.6, 54];
const AHEAD = Math.round((Math.acos(Math.hypot(HANDS[0] - 115, HANDS[1] - 52) / 55) * 180) / Math.PI); // what shortens the arm from the front is how far forward it points
const top = both(HANDS, 0); // arms level, hands about 20° in front (bend 0 draws them shortened), a little below the elbows (r4)
const pick = dbFloorPick(); // r7: off the floor beside your feet, squatting, as its own step
const F = 'front';
// light dumbbells are small: a small plate face from the front, so the elbow reads above the hand.
// The front plate is nearer you than the fist that holds the handle, so the full cards draw it again
// on top of the hand (plates), and so does the looping rep (hold's over).
const small = (p) => dbEnd(p, { size: 0.85 });
const plates = (j) => [...small(j.near.wrist), ...small(j.far.wrist)];

export default {
  id: 'lateral-raise',
  short: 'Lateral raise',
  starts: 'bottom',
  muscles: ['shoulders'], // side delts, drawn both sides from the front
  tempo: { down: 2, up: 1 },
  depth: 'raise until your elbows reach shoulder height, hands just below them, a little in front of you',
  up: 'both arms out and a little forward, elbows leading, thumbs level or slightly up.',
  // r5: the fix is the body cue; the Too heavy line names the lighter pair from the 5 lb first-session start
  mistake: { fault: 'Shrugging up high', fix: 'shoulders down, stop at shoulder height', parts: ['shoulder'] },
  ahead: AHEAD, // the small view from above (planeInset) is drawn from this
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => (j.view === 'front'
    ? { near: [], far: [], over: plates(j) }
    : { near: dumbbell(j.near.wrist, { scale: 0.7 }), far: dumbbell(j.far.wrist, { scale: 0.7, faint: true }) }),
  cards: {
    setup: {
      view: F,
      // two steps: squat down to the floor, knees bent, back flat (side); then stand tall (front)
      frames: [
        {
          pose: pick,
          say: 'Squat down, back flat, pick them up',
        },
        { view: F, pose: sides, say: 'Stand tall, knees soft, dumbbells at your thighs', extra: plates }, // full size: the plates over the hands, as on Start
      ],
    },
    start: {
      view: F,
      pose: sides,
      extra: plates,
    },
    top: {
      view: F,
      pose: top,
      depthAt: { x0: 20, x1: 180, y: 50 },
      extra: (j) => [...plates(j), ...planeInset(126, 106, AHEAD)],
    },
    down: {
      view: F,
      pose: both(at(50)),
      ghost: 'top',
      extra: plates,
    },
    finish: {
      title: 'Set them down',
      pose: pick,
    },
    mistake: {
      // hands past shoulder height, shoulders hunched up toward the ears
      view: F,
      pose: both([160, 40]),
      extra: (j) => [
        ...plates(j),
        ...shrug(j, [-1, 1], { len: 13 }), // r5: short, clear of the title
        { k: 'line', pts: [[24, 54], [176, 54]], w: 2, c: 'cyan', dash: [5, 3] },
        { k: 'text', at: [176, 70], s: 'stop here', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
  },
};
