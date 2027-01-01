# 0143 A press that is held has one home, and says what it does

- Status: accepted
- Date: 2026-12-31

## Context
The owner wants our own library of parts, sorted by what a person does, with each part's public face saying what it does, for people, tests and AI alike. "Hold" comes first: time is part of the press, and no bought library has
a part for it. The ride had two, written apart (`start-stop.js`, `hold-repeat.js`). Each knew what the other didn't: asked the same nine rules, the one that ends a ride broke three (a page that goes behind another, a button
that is turned off, a mouse's right button), the one that repeats five (those first two, a second finger whose first one's lift stopped it, a busy page, a screen reader's press counted twice).

## Decision
- **`src/kit/hold/`**: `press.js` is the one shared press; `end.js` acts once, when full; `repeat.js` steps at once and then faster. Each is imported from its own file. No file gathers them, and no catalog.
- **What it does is a value it can't be used without.** To end: what is over (`ends`) and the button's word for it. To repeat: what turns (`turns`), which gives the two words, and what shows it (`shows`). Name, direction, how long
  it fills, and what a screen reader hears are written from those, never beside them. On the page: `data-hold`, `data-by`, `aria-controls`, `aria-description`.
- **A screen keeps its arrangement and its words, and no listener**: `src/ride-bar.js` is what is left of the ride bar.
- **Two checks hold it.** `test/kit/one-home.test.js` refuses any other place that hears a finger go down until it is named there with what it is for, and any new taker of the bare press, which says nothing of what it does.
  `tools/e2e/holds.mjs` presses and holds each button that says it is one (`data-hold`) in a real browser, and compares what happened with what is written on it. Pause isn't one: `ride-bar.mjs` holds it.
- **Nothing moves in look, or in feel for a finger.** The slack stays as it was: 40 px for the one that ends a ride, none for the one that repeats, because what runs on has to stop when the finger moves away. Two thumbs drumming on a
  step still count each. What is new: Space held on a step repeats like a finger, a page busy for over 0.1 s hears a lift before the next step, and a screen reader hears what Finish ends.

- **Lifting's plus and minus repeat too**, slower (`READ`), because the number is read as it runs. Those screens draw the button anew at each step, so the press goes on with the one in its place (`again`), and ends at the kit's last weight,
  at a question, and when nothing stands there any more. A question is never answered by a finger that is still down.

## Options weighed
- Finding hand-timed presses by following the code from listener to timer: it misses a timer in another file, and needs a reader of our code. Naming the eleven places that hear a finger go down is shorter and has no such gap; it costs a line
  for a new drag.
- An element of our own (`<hold-button>`) round the button: the ride's buttons are in its page's HTML and styled by their place in it, so it would have moved the look. Open for a screen that writes its buttons as text.
- A list of parts as data for a gallery: nothing on a page would read it. The file's head says it instead.

## Consequences
- A lie that both checks can't see: a hold that also does something nobody wrote on it. The walk only finds a wrong time when it is far off; the edges, to the millisecond, are `hold.test.js`'s.
- `one-home` doesn't see a hold by key alone, one timed by a style sheet, or one built into a place that is already named, unless its clock stands in the same statement.
- The next behavior starts from here: rules as one test asked of every kind, values in, a walk that compares.
- Delete the list in `one-home` when drags have a part of their own.
