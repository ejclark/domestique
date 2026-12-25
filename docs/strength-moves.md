# Lift technique pictures: the move file

One lift = one file, `src/strength/moves/<lift-id>.js` (the id from
`src/strength/library.js`), plus one line in `src/strength/moves/index.js`
(alphabetical; on a rebase conflict keep both lines). Nothing else changes:
`figure.js` draws (body, bench, dumbbell, EZ bar, band, arrows, measures),
`card.js` lays out the cards, the page picks the move up by id. Lifts with no
file show a "picture coming" card. ADR: `docs/adr/0013-technique-pictures.md`.

Cards, left to right: **0 Set up, 1 Start, 2 Bottom, 3 Up, Don't**. A rep that
begins low (rows, curls, raises, hip thrusts, face pulls) sets `starts: 'bottom'`:
**0 Set up, 1 Start (low pose), 2 Top (`up` tempo + `depthAt`), 3 Down (`down`
tempo, needs a `down` caption)**; its cards are `start`, `top`, `down`. Any card
may set `verb` (Up/Down word: `'pull'`, `'arms out'`) and `title`. Each is a
200 x 200 picture (floor at y 182, figure faces +x unless `face: -1`) over a
caption band. Colors: lime = working muscle, cyan = plan (arrow, tempo,
depth), amber = the mistake only. Cues: 2-3 per card, only what applies to
that card, a few words, each on a body part (`PARTS` in figure.js).

```js
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
const start = { hip: [106, 106], lean: 4, head: -4,          // pose: hip, torso lean (deg)
  legs: { near: leg([140, 177], 0, -1), far: leg([64, 135], 182, -1) }, // ankle, foot angle, knee side
  arms: { near: arm([112, 112], -1), far: arm([109, 111], -1) } };     // wrist, elbow side
export default {
  id: 'rfe-split-squat', short: 'Split squat',   // name comes from library.js
  muscles: ['quads', 'glutes'],                    // lime; must be in the library's muscles/also
  tempo: { down: 2, up: 1 },                       // seconds; arrows and the loop use it
  grip: 'One dumbbell in each hand, palms facing in.', // what the hands hold and which way the palms face; must match hold(). Optional beside it: bench, way (how the weights get up), sides, fixedKit: technique.js
  setup: 'Stand a long stride ... laces on the bench.', // 0 Set up caption
  depth: 'back knee just above the floor',         // 2 Bottom caption: "How deep: ..."
  up: 'push the floor away through the front heel and stand tall.', // 3 Up caption
  finish: '...', perSide: '...',                   // optional sheet words; finish also captions cards.finish
  mistake: { fault: 'Front heel lifts', fix: 'heel down, longer stride', parts: ['heel'] },
  supports: [{ x0: 6, x1: 70, y: 140 }],           // surfaces a foot may stand on besides the floor
  sources: [],                                     // ids in sources.js; [] = standard coaching cues
  bail: 'press',  // no spotter: 'press'|'skull'|'overhead'|'hinge' adds "Stuck? ..." (far card), load rule (Don't)
  tooHeavy: 'elbows flare or the dumbbells wobble: go 2.5 lb lighter.', // optional: this lift's own sign of too much weight, in place of the shared load rule
  kit: (j, card) => bench({ x0: 6, x1: 70, y: 140 }),          // drawn behind the body
  hold: (j, card) => ({ near: dumbbell(j.near.wrist), far: dumbbell(j.far.wrist, { faint: true }) }), // over: gear in front of the fist
  cards: {
    setup: { pose: start, cues: [{ word: 'Laces on\nthe bench', part: 'foot', side: 'far', at: [8, 100] }],
      behind: (j) => [], extra: (j) => [] },       // optional extra marks behind / in front
    // or set-up steps: frames: [{ pose: seated, say: 'Sit, dumbbells on thighs', hold: upright },
    //   { pose: lying, say: 'Lie back, knees drive them up' }]  one FULL-SIZE card a step, left to right:
    //   ids 'setup-1', 'setup-2', ..., the last is 'setup' (it keeps the card's own cues/extra);
    //   titles "Set up 1", "Set up 2" (or the card's title + n: "Get in 1").
    //   r8: step 1 carries the move's setup words (prep: notches, shake-test, cradles), its say if it
    //   fits, the start line and Reps/Plates; later steps show only their say (<= 5 lines; step 1 <= 2).
    //   A frame is a card: pose, say, view, arrows, cues, extra, and its own hold/kit.
    start: { pose: start, say: 'Lower over 2 s.', cues: [...],
      arrows: [{ a: [36, 52], b: [36, 96], label: 'down\n2 s', at: [46, 70] }] }, // must say down tempo
    bottom: { pose: bottomPose, depthAt: { x0: 64, x1: 104, y: 177 }, cues: [...] },
    up: { pose: blend(start, bottomPose, 0.45), ghost: 'bottom', cues: [...],
      arrows: [{ a: [36, 104], b: [36, 56], label: 'up\n1 s', at: [46, 76] }] },   // must say up tempo
    finish: { pose: dbsOnThighs, cues: [...] },    // optional 4 Finish: the safe way out after the last rep
    mistake: { pose: wrongPose },                  // title = fault, caption = "Fix: ..."
  },
};
```

The way in, moving (`getin.js`): a tap on a Set up step loops step 1 ->
each step -> Start (1.5 s a step; Finish: backwards); a one-card Set up loops
with `ghost: 'start'`; never with a front-view step. `setup.loop: false` turns
it off; a step only about gear says `still: true`. Poses blend as a body moves
(`tween.js`). Gear drawn by a shared helper is a
marked thing (`rig.js`): it is held or it rests, for the whole loop. A new kind
of gear wraps its lines in `gear(prims, { kind, at })` (ADR 0073; checked by realism.js, lift-rules.js). The way in from standing: `leadin.js` (steps in `leads/`, checked by lead-rules.js; ADR 0080).

Views (`src/strength/figure-views.js`): a card with `view: 'front'` reads its
pose from the front (hip = mid-pelvis, lean = bend toward you, `near` = the
picture's right side; arm `bend: 0` = straight at you) for arms out to the
sides or in front, or a bent torso; rep cards share one view. `inset: { above:
45, wrong: 90, at: [x, y] }` adds a 72 x 84 view from above (elbow angle, the
wrong one dim, amber on Don't). Move `scale: 0.8` shrinks the figure toward the
floor so overhead arms clear the title; poses, arrows stay in pose units, cue
`at` in card units.

Cue `at` is the label's top-left text position; it must stay inside the
picture, below the title bar (y 32+), clear of other labels and the head.

## Check it: the coach's words live in `src/strength/teaching/` (ADR 0078), its technique sheet in `technique-sheets/` (ADR 0087); a new lift needs both
```sh
node --test test/strength/technique.test.js   # format, cues, geometry, colors
node tools/strength/technique.mjs --read <lift-id>   # its angles; without --read: where it misses its sheet
node tools/strength/muscles.mjs <lift-id>            # what it works, by head or part; a new lift needs a line in src/strength/muscle-parts/lifts.js
node tools/strength/frames.mjs /tmp/<you> --only <lift-id> --thumb --morph
```
Look at every PNG before pushing. The tests also pin: limbs keep length, hands and feet reach marks, feet on the floor or a support, captions fit 5 lines.
