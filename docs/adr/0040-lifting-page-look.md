# 0040 The lifting page looks like the ride views, and a workout is one screen

- Status: accepted (the owner saw before and after pictures, then said to put it live)
- Date: 2026-12-22
- Structural: the live lifting screen's template, and the deploy camera's list of screens

## Context
The owner on the lifting page, Dec 22: functional and a good start, but not good to look at. Looked at as a critic on
his phone's size: Done was the biggest thing on the set screen, reps and weight were words in one sentence, four lines of text
had about the same size, the rest screen put a gauge in a box in a box, and the start screen nested three frames around
each picture. The ride views had just moved to hairlines, one big number a cell and quiet marks (docs/loop.md).

## Options
- **The ride views' language, plus one mark of its own** (chosen): the same rules on both pages, so nothing new to learn.
- **A poster look** (huge type, texture everywhere): more character, but the owner found a magazine-like page slow to scan.
- **New colours on the old layout**: cheap, and leaves what was wrong.

## Decision
- **One screen that never scrolls during a workout**, buddy on or off, at 412 x 813. The moving lift gives up height first.
- **One number a cell.** Reps and load are big numbers; units and "each side" are small. The pieces read in a row are the
  same sentence as before (`words.js targetParts`), so the voice, the text riders and a screen reader get the same words.
- **Marks:** a mark a working set, grouped by pair (`live-ui.js setMarks`): light = this set, cyan = next. Five marks for
  the reps to leave, the aim outlined in cyan, in place of a paragraph read from the floor; the sentence stays under them.
- **The rest screen asks with the same five marks but never marks the aim there**: it would lead the answer, and the
  answer decides the next weight.
- **Chalk** is the page's own mark: one rough stroke in the strength colour under a title (brand rubric: a mood is for titles
  only), and on the rest clock the line that wears away. A picture of time left, not decoration.
- **The rest's buttons sit where Done was**, for the thumb. So a second tap of a double tap within 0.6 s counts for none of them.
- After a warm-up or an answered check-in, the room shows the next lift's two pictures.
- The program, the coaching words and the lift drawings are unchanged; only the pictures' own frames are left off.

## Consequences
- Done is 104 px high, not 40% of the screen: still over twice the 48 px the audit asks. Untested with sweaty hands.
- The rules on the start screen fold away once a workout is saved.
- `tools/deploy-shots/lift.mjs` photographs eleven moments of a workout, so a change to this page now comes with pictures.
