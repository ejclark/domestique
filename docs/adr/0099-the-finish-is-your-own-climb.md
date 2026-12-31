# 0099. The finish is your own climb, and asks how hard it was

**Status:** proposed (draft, Dec 25) · **Stream:** W-strength (#6)

## Why
The end of a lift gave counts and lists. Eric wanted a finale: progress week over week, more picture and less text, wide because "time
is usually on the x-axis". He likes "the trend in the graph showing climbing". Dots under it he guessed were "workouts or time"; "+1 rep"
on every lift looked "just made up"; he expected the weights to go up.

## What
- **One comparison: day one to today.** Each saved workout is a step. Its height is how much more he lifts than on his first one: weight
  x (1 + reps / 30) for each lift's best set, held against that lift's own first, averaged. "Lifting about 32% more", never "stronger":
  early weights also rise by finding the right one.
- **One scale for two months.** A judge felt cheated when it changed between visits.
- **Under it, what went up most**: three lifts at most, one for each part of the body, day one's weight → today's, the added plates in the
  climb's color. On a first day, only where he starts.
- **Weeks away are a gap at the same height.** Nothing shrinks. A second bad day in a row does lower the line.
- **The body is a small extra**: one lifter, the start screen's own (`day-body/`), on the last step. ~~A grey shape of him over day one; `growth.js` hands each
  muscle's 0 to 1 to the 3D lifter.~~ Both taken out Dec 31: a before and an after of his body would say it is the user's, and he is there to show form (ADR 0096).
  The climb and the numbers say how far it went.
- **"How hard was it, 1 to 10?"** replaces "Energy right now?". By voice or tap, on this device only, in a list of its own. The energy
  answers stay and are never drawn on the same chart.
- **The answer is only kept.** Nothing about the next workout follows from it yet; making it shorter after two very hard ones is a question for
  Eric first.

## Instead of
- **Total weight moved.** Lifts with no pounds don't count in it, and it grows with every set, better or not.
- **Records on a dated line.** 33 in nine weeks for a made-up lifter: too many to mean anything.
- **A line ahead of today.** Nothing is drawn that he hasn't lifted; the days to come are empty places.

## Limits
- Readers were simulated: end of February 6 of 7 for ease and 7 of 10 for coming back, the first week 5 and 5. Eric hasn't picked between
  this and three other ways to show progress.
- After about 200 workouts the steps get thin. That is a year away.
- A browser that keeps no sets has no climb to show, and gets the question and the lists alone.
