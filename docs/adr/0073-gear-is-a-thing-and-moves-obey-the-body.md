# 0073 In the lift animations gear is a thing, and every frame obeys rules of the body

- Status: accepted
- Date: 2026-12-24
- Structural: how the moving lift pictures are built, and how they are tested

## Context
Eric watched the lift animations and named weights that change shape, things that teleport, and elbows that bend both ways. The
elbows had been fixed and tested (joints.test.js); the rest had no test, and he should not have to find the next one. The engine
blended two drawings line by line: it knew lines, not dumbbells, so a pad became a bar, a panel flew beside the hand, and a rack
vanished halfway. Rules written for what a real body and real gear can't do found faults in 31 of 46 lifts, many he hadn't named:
feet drawn backward on every bench lift, curls whose elbows swung out and back, feet dragged along the floor.

## Options
- **Mark gear as things, and move bodies from their joints** (chosen): fixes the causes once, for every lift.
- **Patch each lift's key pictures**: 46 files, and the next lift brings the fault back.
- **More key pictures between the steps**: smoother, still lines turning into other lines.
- **A physics or 3D engine**: a dependency and a new look, for flat pictures that need neither.

## Decision
- **`rig.js`**: a shared drawing helper marks what it draws as one piece of gear. **`getin.js`** keeps each piece for the whole loop:
  held (it goes with that hand) or at rest (it waits for the hand). Panels, words and arrows stay on the still cards.
- **`tween.js`**: a limb on a still shoulder or hip swings from its joints; a foot that changes place steps.
- **`figure.js`**: an ankle has limits, as knees and elbows do, so a foot can't be drawn backward.
- **`test/strength/realism.js`** checks what the page draws, every 1% of every clip, on every push. Each rule has a planted fault it must catch.
- A fresh reader is the second look: shown frames only, asked whether a real person with real gear could move like that, with clips
  from the old engine mixed in to show the reader can tell.

- **`test/strength/lift-rules.js`** (added Dec 24, after four fresh readers saw all 46 reps) asks the next question: does the rep read
  as this lift? The weight is in the hand, hangs from a long arm, passes through nobody; what a lift keeps still stays still. 23 of 46
  lifts broke one though every realism rule passed. Their fixes sit in the shared engine where they could: `tween.js` (a lunge's foot
  lands first, a rising heel turns on its toes, long arms stay long, a press goes up past the face), `dumbbell()`'s `yaw` (a palms-up
  curl shows the end of the dumbbell, so it no longer looks like a hammer curl), `onLegs()` (a hinge's weight rests against the legs).

- **`leadin.js`** (added Dec 25): the way in starts where a person does, standing with empty hands. `fromStart(move)` returns a move with the
  missing steps in front, as data (`leads/*.js`, one file a family) with a line of words a step; the lift, its cards and its short loop don't
  change. `test/strength/lead-rules.js` adds what getting set needs: the hand (or both) on the handle before a weight moves, the body's
  weight over its feet until something carries it, a flat back at the pick-up, a bar round the knees, and an end that is the rep's first
  frame. Eight blind reads in three rounds, two readers a clip: none of six short loops could be copied from standing; of the 32 new
  ones both readers could copy 28, one of two could copy 3 (both hip thrusts, the floor press), and neither the bar floor press without
  a hard moment: that bar must come over bent knees, which is true of the lift, not the picture. Readers caught 24 of 28 planted faults.

## Consequences
- A new lift gets the rules for free, and fails the push if it breaks one. One rule needs a line from you: `STILL` in `lift-rules.js` names
  the joint a lift keeps still.
- `hold()` may return `over`: gear drawn in front of the near fist (a raise seen from the front).
- Gear drawn by hand inside a move file, not by a helper, isn't carried until it is wrapped in `gear()`.
- The rules see geometry, not whether a lift looks natural; that stays with the reader and Eric.
- Readers earn their trust: every set mixes in planted faults and known good clips (16 of 16 plants caught by the readers of Dec 24, no
  good clip called wrong), and a find counts once someone has looked at the frames. Two new readers then checked the fixed reps: 10 of 10
  plants caught, and two leftovers found and fixed (a back sunk into the bench edge in both hip thrusts, now a rule; a leg machine's
  arm the same color as the leg, so its plate seemed to float).
