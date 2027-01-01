# 0146 What opens and shuts comes from the kit, and a fold from the browser

- Status: accepted
- Date: 2026-12-31

## Context
Third behavior of our own library, after Hold (ADR 0143) and Press (ADR 0145). Outside Lifting we had 42 folds, all the browser's own `<details>`, and eight things that opened and shut by code of their own: two dialogs, two that only
looked like one, and four panels shown by a button. Three screens each put their folds back in their own way when they were drawn anew. Each of them had some of the rules and none had all. Adjust, the one used mid-ride, had no Escape, didn't take
the place in or give it back, and left the ride behind it in reach of a key. Our own evals had said so since December 23 (C-2, C-3 at 0%), and nothing stopped a release for it.

## Decision
- **The browser first.** A fold is `<details>`; there is no part for it. Over the page is a `<dialog>` opened with `showModal()`: the place goes in and back, what is behind is out of reach, Escape and the phone's Back shut it, all without code of ours. Adjust
  became one, and so did the first and last screen of the practice ride. Its slide is now only its sheet's.
- **`src/kit/open/open.ts`** holds what the browser leaves over, as three functions imported by name: `box()` (why it went, a tap beside it, what stops with it, where the place goes when the opener is gone), `panel()` (a button that shows something among the
  rest: the button's word, Escape for the newest, the place back from inside), `redraw()` (a screen drawn anew keeps its folds and the place). Its head says which to take.
- **Nothing outside does it by hand**: `test/lessons/kit/open.ts` refuses a dialog of one's own, an Escape of one's own, `aria-expanded` or a mark written by hand, hidden turned round, and a sheet over the whole page; it names the part and says where to write why none fits.
- **The release opens and shuts them**: `tools/e2e/opens.mts`, by key and by finger, with `opens-plants.mts` beside it.
- `watchDialog` (close-reasons.ts) went into `box()`. The evals C-2 and C-3 went: a real browser asks for both.

## Options weighed
- The browser's `popover` for the panels: it lifts them over everything, and these stand among the rest, under the pause sign or in place of the ride's drawing.
- `closedby="any"` for the tap beside a box: no iPhone has it yet, and it can't tell a tap beside from Escape, which the log of reasons keeps apart.
- A part round `<details>`: it would add nothing to it but a name.

## Consequences
- Lifting is left out (`LATER` in the test): 12 boxes of its own and 3 panels, on a page another job is releasing.
- Only Adjust shuts at a tap beside it, as before. Quick feedback and the sheet for two riders don't: marks and a code are at stake.
- In a browser without `overlay` transitions (Safari today) Adjust slides in and goes at once.
- Still passes: a full-screen layer made by width and height of 100%, a mark of its own under another word than "open", `popover`.
- Back from the practice ride's question leaves the page, as it did; on its last screen Back shows the ride behind it.
- `redraw()` is for a screen that changes now and then. What is drawn every second leaves its fold alone instead (`put`, src/trace.ts): a screen reader would start over each time.
- The phone's own Back on a dialog isn't pressed by any check of ours; it is the browser's promise.
