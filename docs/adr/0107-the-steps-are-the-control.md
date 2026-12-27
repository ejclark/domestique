# 0107 A lift's steps are the way to see it again; the how-to page is gone from a workout

- Status: accepted
- Date: 2026-12-27
- Structural: one page less in a workout, and one place for "how do I do this"

## Context
"How to do it" opened a page of stills over the workout, while the rest beside it already walked through the same steps. Eric, Dec 26: "Isn't the tell me more already
provided now with the video demo walking you through the process?" and "having the ability to see and target the individual steps would be adequate to advance the video as
needed ... or what to avoid could be enough".

## Decision
- **Each line of the list is a button**, and has a name to say ("step two", "what should I avoid", "show me that again"). `src/strength/part-film.js` goes to that part,
  plays it, and carries on from there. The rest's clock is never touched, and "ready" starts the set as before.
- **In a set it never stops the set.** "Show me again", or the same button, plays the lift slowly twice in a small picture beside the lifter, from the moment the weights are
  up; the count and the clock go on (`src/strength/peek-ui.js`). A camera word turns that picture while it is there. With no 3D the set stands still and waits, as before.
- **After the steps stands the one mistake to avoid**, in red with a cross, never in the technique's own light.
- **What the page said and the steps don't** stands under the line it belongs to, once that line is asked for: `src/strength/teaching/under.js`, 44 letters at most.
  Bench settings, tempo, grip and how the weight gets down already had a place.
- **Every lift has it.** With no 3D rounds: his 3D lesson for that step; with no 3D at all: the flat figure.

## Options
- **A button that plays it all again**: one more thing on the screen, and the step he wants is last.
- **Keep the page behind "tell me more"**: the same lesson in two places, and the clock runs behind it.

## Consequences
- The page is still there from the program's list, outside a workout.
- On a phone on its side there is no room for the list: "How to do it" stays, and says the steps one at a time.
- A new lift needs its four lines in `under.js` and a mistake of 22 letters at most, or `test/acceptance/tap-a-step.test.js` fails.
