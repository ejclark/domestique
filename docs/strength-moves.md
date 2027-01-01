# Lift technique pictures: the move file

One lift = one file, `src/strength/moves/<lift-id>.js` (the id from
`src/strength/library.js`), plus its import and its name in `src/strength/technique.js`
(alphabetical; on a rebase conflict keep both lines). Nothing else changes:
`figure.js` draws (body, bench, dumbbell, EZ bar, band, measures), `card.js`
puts a pose in its picture. A move file holds poses and gear, no coaching: what a
lift says is in `src/strength/teaching/`, one line a cue, and its how-to page is
picked by `how-show.js` (ADR 0114). ADR: `docs/adr/0013-technique-pictures.md`.

Its poses ("cards"): `setup`, `start`, `bottom`, `up`, `mistake`. A rep that
begins low (rows, curls, raises, hip thrusts, face pulls) sets `starts: 'bottom'`
and has `start` (low), `top`, `down` instead. A card may set `verb` (Up/Down word:
`'pull'`, `'arms out'`) and `title`. Each is a 200 x 200 picture (floor at y 182,
figure faces +x unless `face: -1`). Colors: cyan = plan (how far), amber = the
mistake only; no color on a working muscle.

```js
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
const start = { hip: [106, 106], lean: 4, head: -4,          // pose: hip, torso lean (deg)
  legs: { near: leg([140, 177], 0, -1), far: leg([64, 135], 182, -1) }, // ankle, foot angle, knee side
  arms: { near: arm([112, 112], -1), far: arm([109, 111], -1) } };     // wrist, elbow side
export default {
  id: 'rfe-split-squat', short: 'Split squat',   // name comes from library.js
  muscles: ['quads', 'glutes'],                    // lime; must be in the library's muscles/also
  tempo: { down: 2, up: 1 },                       // seconds; the loop uses it
  grip: 'One dumbbell in each hand, palms facing in.', // what the hands hold and which way the palms face; must match hold(). Optional beside it: bench, way (how the weights get up), sides, fixedKit: technique.js
  depth: 'back knee just above the floor',         // how deep
  up: 'push the floor away through the front heel and stand tall.',
  mistake: { fault: 'Front heel lifts', fix: 'heel down, longer stride', parts: ['heel'] },
  supports: [{ x0: 6, x1: 70, y: 140 }],           // surfaces a foot may stand on besides the floor
  sources: [],                                     // ids in sources.js; [] = standard coaching cues
  bail: 'press',  // it can trap you with no spotter: 'press'|'bar'|'skull'|'overhead'|'hinge'; its teaching must then say the way out (down)
  kit: (j, card) => bench({ x0: 6, x1: 70, y: 140 }),          // drawn behind the body
  hold: (j, card) => ({ near: dumbbell(j.near.wrist), far: dumbbell(j.far.wrist, { faint: true }) }), // over: gear in front of the fist
  cards: {
    setup: { pose: start, behind: (j) => [], extra: (j) => [] }, // optional marks behind / in front
    // or set-up steps: frames: [{ pose: seated, say: 'Sit, dumbbells on thighs', hold: upright },
    //   { pose: lying, say: 'Lie back, knees drive them up' }]: ids 'setup-1', 'setup-2', ..., the last is 'setup';
    //   titles "Set up 1", "Set up 2" (or the card's title + n: "Get in 1"). A frame is a card with its own hold/kit.
    start: { pose: start },
    bottom: { pose: bottomPose, depthAt: { x0: 64, x1: 104, y: 177 } },
    up: { pose: blend(start, bottomPose, 0.45), ghost: 'bottom' },
    finish: { pose: dbsOnThighs },                 // optional: the way out after the last rep
    mistake: { pose: wrongPose },                  // title = fault
  },
};
```

The way in, moving (`getin.js`): step 1 -> each step -> Start (1.5 s a step; the
way out is it backwards); a one-card Set up moves with `ghost: 'start'`; never with a front-view step. `setup.loop: false` turns
it off; a step only about gear says `still: true`. Poses blend as a body moves
(`tween.js`). Gear drawn by a shared helper is a
marked thing (`rig.js`): it is held or it rests, for the whole loop. A new kind
of gear wraps its lines in `gear(prims, { kind, at })` (ADR 0073; checked by realism.js, lift-rules.js). The way in from standing: `leadin.js` (steps in `leads/`, checked by lead-rules.js; ADR 0080).

Views (`src/strength/figure-views.js`): a card with `view: 'front'` reads its
pose from the front (hip = mid-pelvis, lean = bend toward you, `near` = the
picture's right side; arm `bend: 0` = straight at you) for arms out to the
sides or in front, or a bent torso; rep cards share one view. Move `scale: 0.8`
shrinks the figure toward the floor so overhead arms stay in the picture; poses
stay in pose units.

## Check it: the coach's words live in `src/strength/teaching/` (ADR 0078), its technique sheet in `technique-sheets/` (ADR 0087); a new lift needs both
```sh
node --test test/strength/technique.test.js   # format, geometry, colors
node tools/strength/technique.mjs --read <lift-id>   # its angles; without --read: where it misses its sheet
node tools/strength/frames.mjs /tmp/<you> --only <lift-id> --morph
```
Look at every PNG before pushing. The tests also pin: limbs keep length, hands and feet reach marks, feet on the floor or a support.
