# 0132 A few plain questions, asked of every moment, before any paid reader

- Status: accepted
- Date: 2026-12-31
- Structural: test method (`tools/critic/questions.mjs`), workflow (job `questions` in `deploy.yml`), ownership of what a lift may ask of shared code
- Extends: 0083 and 0094 (the readers), 0119 (a lesson goes over the whole app), 0129 (the walk in the release check)

## Context
The owner wants tokens spent once, on scripts that stay, and not again at every release, with nothing let through that a reader would have stopped. And he wants few, sharp questions
over many narrow ones, and the template tested once instead of every lift. Our checks were the other way round: each knew the fault it was written for, on the screen where it was found.

## Decision
- **Eight questions a person could ask at any moment** are asked by a script of every moment of a walk: can everything be read and pressed; do I know what to do now, how much and how to go
  on; do voice and screen say the same; does what was announced come; is everything I say or press answered; is there time to take it in; is all I did kept; does what can't be undone look like the way on.
- **They name no lift, workout or screen.** A no still says where: the second, the state and the words.
- **The walk they get goes further than the readers' one.** `tools/critic/errands.mjs` is somebody who doesn't do as planned, on a phone; no reader is paid for it.
- **They run in the release check on a machine of their own**, on the workouts that show every kind of lift (`tools/critic/kinds.mjs` picks them from the plans) and on a ride. Only what is
  wrong in two walks counts. And they run before the readers' prompts are handed out, so nobody is paid to say what a script can.
- **That one kind stands for all its lifts holds only while shared code knows no lift by name.** `test/strength/no-lift-by-name.test.js` holds today's count per file, and it may only go down.
- **A fault somebody finds** goes to the question it belongs to first. A narrow check is written only where no question can see it.

## Options weighed
- A script for each fault: what we did. It finds that fault again and none of its neighbors.
- Cheaper readers only (0094): the price falls, and is still paid at every release.
- Pictures compared with the last release: says that something changed, not whether it is worse. The walk already does that.

## Consequences
- See `docs/critics.md`, "Plain questions first", for what was planted, what each question caught and what still needs a reader.
- A question that is wrong about a good page stops a release. The guard: today's pages, walked many times over, pass; what is let through stands in `ALLOWED` with its reason.
- Delete a question that has caught nothing in a year of releases, or that a test further down covers whole.

**Dec 31, look-only changes keep their reader.** Thirteen faults that change no word: the free checks stopped 8, and 10 once three holes were mended (docs/critics.md). What is left is in drawings, and the size of a change doesn't tell a fault from none.
