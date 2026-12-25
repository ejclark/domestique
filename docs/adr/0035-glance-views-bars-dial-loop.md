# 0035 Glance views: Bars, Dial and Loop replace Sky and Track

- Status: accepted; Dial's drawing superseded by 0050; Bars removed by 0068, with its sketch test
- Date: 2026-12-21
- Supersedes: 0033 (sky Focus); amends 0034 (Track becomes Loop)

## Context
Eric didn't understand the sun-over-the-band design ("feels weird"), and said the drawings oversold the build. A fresh
sketch round drawn with the app's real chrome reserved was checked for first-glance comprehension: plain bars (E2) and a
dial (F3) scored 7 of 7; Eric liked both, and the elongated loop of E1 ("horse track ... makes me think 'lap'"). He asked
for the next step on every view and for the picture, not text like "push 8 W harder", to carry the instruction.

## Decision
- One model, `src/glance.js` (glanceModel), drawn three ways in `src/glance-draw.js`: Bars (Focus layout default),
  Dial and Loop (lenses of the same layout). Each shows time left, the coached number against its target, and what's next.
- The scale zooms on each step's target (about 2.7 px per watt on the bar), so an 8 W gap is visible.
- Instruction words are an option (`ride-coach:glance-words`, off by default); the voice says them.
- The drawing keeps one element tree second to second and is updated in place (`src/svg-morph.js`), so CSS transitions
  move the bars, needle and dot (rebuilding with innerHTML had left nothing to animate).
- Every art-first build is checked side by side against its sketch and with a 2-second comprehension check (lesson 93).

## Consequences
- Sky and Track code are removed. First-glance check on the live drawings: Bars 7/7/6, Dial 6/6/4-5, Loop 5/5/5.
- Next: laps (Undo after a tap, auto-lap by distance, 5 mi default) and segments drawn on the loop.

## Update, Dec 21: the sketch is the view (Bars first)
Eric rated the rebuilt views "Mixed: the sketches are still better across the board". Bars is now drawn from sketch E2's
own coordinates (src/glance-sketch.js, viewBox = the sketch canvas cropped to y 80 to 705), with live values bound in,
in the sketch's font (Inter, added to the one Google Fonts request) and edge to edge on a phone. The sketches are kept in
test/fixtures/sketches/, and test/acceptance/sketch-bars.test.js checks every sketch shape and number is drawn at the
same place and size. A blind judge picked out the sketch only by a comma (active, 3 of 5 sure) and guessed on rest
(1 of 5). Words stay off by default; Settings now has the switch. Dial and Loop follow once Eric weighs in on the words.
Fidelity gate (Dec 21, Eric: "end results must be high fidelity"): tools/fidelity/run.mjs draws each live view at its
sketch's moment and scores it against the sketch (structural similarity and share of pixels off), both as a drawing and
on a Pixel 6 screen mid-ride (placement and scale count). test/fidelity.test.js runs it in npm test wherever Chrome is
(CI), so a drift fails the deploy. Bars: 0.999 drawing, 0.994 on the phone, top at 80 px, 412 x 625, like the sketch.

Zone label (Dec 21, Eric: "Add the zone"): Bars names the zone of the number it shows (F-75: every held-out rider worked
it out by hand). It sits on its own patch beside the number, or plain under it where a patch would cover the target box
or the arrow head. It was drawn into sketches E2-active and E2-rest in the same change, so the gate still checks it.
