# 0079 The lifter is drawn in ink, on the same joints, behind one switch

- Status: accepted, in draft; a real phone's drawing time is still owed
- Date: 2026-12-24
- Structural: who draws the body, and how a look is changed

## Context
The owner asked for more character in the lifting figure and more detail in the body, was torn on realism, and left the choice to the
evidence. A still of the flat figure also hid things a lifter needs: how the hand holds the weight, which way it is moving, and,
from the side, where the feet and knees go. The joints, paths and weights had just been fixed (ADR 0073), so a look must not touch them.

## Options
- **Ink on the solved joints** (chosen): one curl, blind readers, 14 questions: today's figure 7, ink 13, ink with the hand close-up 14.
- **A realistic body**: 12, and no reader could tell up from down. It carries skin, hair and clothes choices for everyone and dims the lit muscle.
- **Today's figure with a better body and hands**: 7. Calm, and no clearer.
- **Pictures or video**: a download, and a second set of joints that can disagree with the first.

## Decision
- **`look.js`** holds the switch, `LOOK`: `'ink'` or `'flat'`. `figure.js` keeps the look being worn (`wear`, `worn`) and asks it to draw the
  body, the muscles and the weights. Cards, sets and the way in all follow, because they draw through the same calls.
- **A look only paints.** `anatomy.js` puts outlines round the solved joints. A test holds every joint inside its part and every weight where the plain look hangs it.
- **What moves means something, or stays still.** The headband's ends follow the head and are gone at rest. The stroke behind the weight is
  dropped (Dec 25): it crossed the face and showed where the weight had been, not where it should go.
- **Lines to hold instead** (`guides.js`): dots where a part should stay or arrive, a solid line where it is now, cyan until the two meet, then lime.
  One at a time, in a lesson or a rest, never during a set. Every one is read from the joints. Four lifts have none, and a test names them.
  The mark at the height to reach, and the dot on the part that must reach it, turn lime when it does.
- **Before the set only:** the hand big (`grips.js` says which grip), and for squats and hinges a still from the front (`ink-stance.js`).
- **A lift is looked at from where its hard part shows.** A press opens its elbows toward the viewer, and a side view has nowhere to put
  "out": the bench read as tucked, weights over the stomach, and the owner saw it where no check had. `figure.js` now solves that arm in
  depth, `solid.js` is a small camera with round shapes, and `angled.js` draws the bench from the feet, a little above, from the same joints.
  Tried and dropped the same night: a straight-from-above panel beside the side view (two pictures to join up in your head).
- **One body, no parts** (Dec 25). Each near limb is one outline, hip to toe and shoulder to hand (`solid()`); a knee or elbow is told by its shape
  and a crease, never by a ring. The owner had read the rings as prosthetics.
- **Three colors say three things.** The deep blood tone (`work`) is a muscle working, whole and in its own shape (`ink-muscle.js`), there from the first frame and stronger with its
  load. Red is a joint at risk, in a lesson only. Lime is a mark reached. The headband and shorts share a quiet gray-blue.
- **Red and green mean form only; the working muscle gets its own hue** (the owner, Dec 25). `muscle-hue.js` is one switch: one hue laid
  see-through on the body, a trace at rest and deeper with the load. It is `#640d27`, the tone of blood under skin: of six hues at one depth a fresh
  reader took it for real muscle first, violet for a bruise, blue for cold; he looked and chose it, then asked for it deeper. Wrong is another
  red: bright, hard-edged, a line or a joint and never a filled muscle, three times as light, so it is told apart with no eye for color. Helpers show fainter, by the shared table of what
  each lift works (`muscle-parts/`). While an angle is on the picture the muscle's color steps back, so each color says one thing at a time.
- **The press angle is a zone, not a number**: green from 45 to 70 degrees off the ribs, red at 90, read from the bench press sheet and drawn where the
  arm comes down to. It appears as the arm arrives: seen flat, an arm on its way up would cross the red. The camera rises while it shows.
- **The load comes from the pose, not a clock** (`load.js`): the weight's lever about the joint against the longest in the rep, a quarter less
  while lowering. Solid as mechanics; for a barbell, Elliott 1989 watched the lever shrink all the way up. Lowering dimmer rests on one small dumbbell study.
  No source we found measures a dumbbell press by joint angle. Where the lever says nothing (bands, hip lifts, triceps in a press) it stays steady.
- **One hand, a few poses** (`ink-hands.js`): twelve points that blend from open to closed, in line with the forearm, so nothing swaps mid-lift.
  `tools/strength/hands.mjs` fails a bent wrist or a hand that jumps. An upright dumbbell is held by the handle, hand over hand: a wide
  adjustable head has no room for two palms under it.
- **A press moves in the side view, and the camera comes round only to teach** (`turnedView`, film.js). Turned toward the feet all the time, a fresh
  reader took the elbows as hanging far below the bench; the side view shows the depth and hides the angle. So the lesson holds still at the bottom,
  swings round, shows the angle, and is back at the side before the weights move.
- **A lift ends with him getting up** (`getup.js`), from its own pose to standing, no cut, for the start of a rest.
- **The feet camera stands low** (36°), so up is up the screen; from higher up a press read as going toward the head.

## Consequences
- A new lift needs one line in `grips.js`, or a test fails. A new look is one file with the same hooks.
- A frame is about 30 kB of drawing against 5 (20 when timed; not timed again since the one-outline limbs). In a real browser slowed four times it takes 5.8 ms (95% under 7.9) against 2.5, of the
  33 ms there are, and no frame was late (GitHub's machine, Dec 25 03:34 UTC). `node tools/strength/draw-speed.mjs` times it again.
- Readers were models, one a round: a filter, not proof. A squat's direction still leans on the headband alone, and a reader missed it on the way up.
- Tests that read the plain figure's own shapes put the plain look on first.
