# 0081 The coach names a big step before it is taken, and the lifter decides

- Status: accepted to build, not live
- Date: 2026-12-25

## Context
On a good day a lifter takes more than the plan, in weight or in hard sets, and nothing said so until the summary. A weight has
five ways in (by voice before and after a set, the buttons, "I used 40", typed before Start), each with its own rule or none.
And a workout began without asking whether anything hurts.

## Decision
- **One rule behind every way in** (`limits.js`, pure; `limits-live.js` in a workout): a step past what is known and not earned by
  the last set, a second raise for the arms, an area's biggest day in a month by half, an area past its plan within six days, or one
  after two sets with nothing left (1 to 2 left is on target). Our own rule for anyone starting or coming back, not a sourced one. It promises nothing about injury.
- **Measured only from the lifter's own numbers** (`cameFrom`): what they have lifted, or told us (`told`, ADR 0082). Never from our starting guess:
  while that is all there is, their word is the start and nothing is said, whatever its size. A set of a guessed lift counts once it says how
  hard it was; with 4 or more left it shows only that the guess was light.
- **A last set ended with 1 left is the plan working** and never holds a raise. Two sets with nothing left for one part, a hard earlier set or a missed
  range do. Over a made-up season (`tools/season`, 200 lifters, last set open) that hold costs little: the middle lifter 48% heavier with it, 51% without.
- **Warn, then their call.** The weight stays until they answer; no answer keeps it. `THEIR_CALL` in `limits.js` is the one switch:
  false holds the weight and offers no "anyway".
- **Two easy sets at the end** (calves or core, nothing to set up) are the only sets the app ever adds: offered once a workout, after
  the weight is settled.
- **"Anything hurting, not just tired?"** after Start, one tap for no. A part that hurts to move is out for the day, one that hurts under
  weight goes lighter with no raises, two workouts running it rests and they are told to have it looked at. The next day's numbers
  come from the plan, not from the lighter day.
- **That answer stays on the phone** (`liftBody`): not in the lift's row, the copy online, the report, or anything sent to Claude, and it
  can be deleted where it shows. `test/strength/hurt-private.test.js` plants a leak in each to prove it would see one. Spoken answers
  still pass through the browser's speech recognition, like every spoken word; taps do not.

## Options weighed
- Hold the weight: a lifter in a great mood picks it up anyway and tells the app less. One word away if wanted.
- "That part is trained again Thursday" beside a warning: tried with a second reader, no gain, and rest screens are short. Out.
- The offer inside every warning: tried; a fresh reader heard it six times and stopped listening at the second.
- An area "behind this week" as the offer: needs a bench or dials changed at the end of a workout.

## Consequences
- Two fresh readers played a lifter in a great mood. Neither took the smaller weight or, by choice, the easy sets; both went round it with "anyway"
  or by lifting first and correcting the weight after. It makes the step a decision; it does not prevent it. Real workouts will tell.
- A lift's row gains `limits`: what was asked and what was answered. Never why something hurts.
- `node tools/rehearse/limits.mjs --shots dir` walks it in Chrome, upright, on its side and on a laptop.
