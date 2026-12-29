# 0118 A pause needs no reason

- Status: accepted (the owner, Dec 29, 2026: the goal is to move through a workout by voice; being able to pause is part of that, why is not)
- Date: 2026-12-29
- Structural: takes a whole part out of the lifting coach, and says what may not come back
- Replaces: the parts of 0038 and 0100 about pain, a faint and a stuck weight, and 0116's "a call for help is never a note"

## Context
From its first day the coach listened for trouble and had an answer for each kind of it. Nobody had asked for that. Each miss brought more words, more questions and more states, until it was
the largest part of what the coach listened for, and it held sets back and asked questions over things nobody had said to it.

## Decision
- **The coach moves the workout and nothing else**: ready, pause, carry on, back, weight, reps, and the rest of the short list.
- **The first set of a lift, and any with new weights, waits for "ready".** The next set of the same lift at the same weight starts when its rest is over, unless they pause.
- **Pause stops everything, at any point, for as long as they like.** "Stop" is the same word. "Carry on" or "ready" goes on from the same place, with the time the rest had.
- **It never asks why, and never guesses.** It has no list of things that may have gone wrong, no state for them, no lines about them and no words it waits for afterwards.
- **What stays**: the question at Start whose answer changes the day's lifts (0081), the way out of a press written on its technique card, and that what sounds like it is about somebody's body
  stays on the device (`stays.js`): not in a note, and not with a question to Claude.

## What that costs
A lifter who says what is wrong instead of "pause" isn't paused. In a rest that waits for "ready" nothing moves either way; in the others the next set
begins on time.
With the microphone off or broken, the buttons do the same.

## Before anything of the kind is added
It needs an ask from somebody who lifts, in words, for the thing the coach should do. A situation we can imagine is no ask. If the answer to it is "stop for a while", pause already does it.

## Check
`test/acceptance/pause-is-just-pause.test.js`: every moment, both sizes, both words, and lines that must do nothing.
