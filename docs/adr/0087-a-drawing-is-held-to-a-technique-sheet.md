# 0087 A lift drawing is measured against a sourced technique sheet, or it doesn't ship

- Status: proposed
- Date: 2026-12-24
- Structural: a new test method and a new data folder; every new lift needs a sheet

## Context
Eric looked at the bench press and saw two faults: elbows tucked, and dumbbells held a way he doesn't hold them. Every test had passed.
The realism rules (0073) ask whether a body could move that way, not whether it should; 44 of 47 lifts named no source for their form;
and a panel said "elbows 45°" beside an arm drawn at 19. A copied fault can hurt a joint, or put the work on another muscle.

## Decision
- **A sheet per lift** (`src/strength/technique-sheets/`): ranges for each moment of the rep, what each one protects (a joint, or the
  work on the muscle), what backs it and how good that proof is. A joint check needs two independent sources or says why not. A number
  no source gives is marked ours.
- **A ruler** (`test/strength/technique-measure.js`) reads the drawing in three directions. Limbs have one length, so one drawn shorter
  points at the viewer: that gives the elbow's real angle from a flat picture. Handles are read from the drawn shape, not its settings.
- **The gate** (`technique-truth.test.js`, in `npm test`): a drawing off its sheet fails, a lift with no sheet fails, a Don't card that
  doesn't show its fault fails, a small view that states an angle the big one doesn't draw fails.
- **Two lists that only shrink**: `WAITING` (no sheet yet) and `technique-debt.json` (known wrong, not redrawn). A settled line left in
  fails too; `node tools/strength/technique.mjs --prune` clears it.
- **Questions as data** (`ask/`): "what if I do it differently?", one change at a time, each with the muscles that gain or lose, the part
  that takes more strain, the kind of proof, and what it became: a check, a view, words or nothing. The test follows that pointer.

- **The bench is held to its real setting** (`benches.js`, `benchMisses`): Eric said on Dec 25 that a bench with
  its leg attachment on is never flat. The maker's page and photos agree: one 15 degree slope, high end at the lever, no backrest. We had drawn the curl flat and
  the extension against an upright pad, which that bench can't do. One table now says how back pad and seat stand for every bench
  lift; the gate reads the drawn pads' slope, which end the knees are at, and the notches in the set-up words.
- **The copy test, beside it** (`test/strength/copy/`, `tools/strength/copy.mjs`; Eric's idea, Dec 24): a drawing can measure right and
  still teach another lift. A fresh reader, told nothing, sees only the pictures, says how he would do it, and answers a few questions
  from the sheet, each with "saw" or "guessed", and names what the pictures leave open. A point is taught only if he saw it. One reader
  a lift, two more when the first is unsure, and only when the drawing changed. Answers are kept (`readings.json`).
- **What a lift works, by head or part** (`src/strength/muscle-parts/`, `tools/strength/muscles.mjs`; Eric's idea, Dec 25): one table for
  the drawings, the 3D body and the words. Each part has a level (main, helps, braces), one source, and a number only where that source
  gives one. "Unknown" is an answer: no study of ours tells the biceps' inner head apart. The tests hold it to each sheet's muscles, and
  to more and less, never on and off: every part of a lift's main muscle is listed (the back, a group of muscles, is the exception).

## Options
- **A person or a fresh reader judges each picture**: readers passed these drawings four times; a side view hides the angle from them too.
- **A 3D body**: would make wrong angles harder to draw, still needs the ranges, and rebuilds every lift.
- **More words beside the picture**: that was the fault, not the fix.

## Evidence
On the Dec 24 drawings the first five lifts missed 23 checks, both of Eric's bench faults among them. The same five lifts posed right
(`technique-right.js`) pass every check, so the sheets can be met; planted faults on each are caught by name.

The copy test, first run: the bench from the feet reads right on elbow depth 3 times of 3, and not one reader saw it ("closer to the feet
or closer to the floor"), as Eric said of the same picture. From the side all 3 saw it. Our first rule counted a right guess and let the
feet view pass. Of Saturday's five only the curl passes: the presses hide how far out the elbows go, the row whether the chest turns, the
squat where the toes point.

## Consequences
- The copy test is a to-do in `npm test`, not a red light, until the drawings on its list are redrawn. Its readers are models, not
  people; Eric's own eye is the check on it.
- The proof is honest and thin: no trial shows that a given elbow angle, depth or finish hurts fewer people. Most ranges are coaching.
- The ruler can't see a wrist, a shoulder blade, a twist or knees caving in. Those need a second view first; each sheet names it.
- General technique, not medical advice.
