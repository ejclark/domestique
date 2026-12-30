# 0013 Lift technique pictures: one engine, one file per lift, picture first

- Status: accepted
- Date: 2026-12-19
- Since Dec 28: no page shows these drawings any more. The 3D lifter stands wherever one was (`src/strength/how-pics.js`, `stills.js`), a step with no picture has its words alone, and
  `test/strength/no-drawing.test.js` keeps it so. The drawings stay as what a lift's steps, words and timing are measured by.

## Context
The owner, new to lifting, said text alone doesn't teach him how to move and
asked for visuals of proper technique. Two variants competed (judging round,
Dec 19): numbered picture cards with bold tempo arrows and an amber "Don't"
card won on glanceability for beginners; a strength-coach judge preferred the
other variant's accuracy. Every beginner missed the same things: how to get
set up, how deep, the way up, and cues that apply to the card they sit on.
About 40 lifts exist in `library.js`, and several builders should be able to
draw them at once without colliding.

## Decision
- A shared engine: `src/strength/figure.js` (parametric body with two-link
  IK, bench, dumbbell, EZ bar, band, arrows, measures, depth lines) and
  `src/strength/card.js` (the card row 0 Set up, 1 Start, 2 Bottom, 3 Up,
  Don't; cues; captions; SVG). Both are pure: primitives in, SVG or PNG out.
- One data file per lift, `src/strength/moves/<lift-id>.js`, plus one line
  in `moves/index.js`. Adding a lift touches nothing shared but that line.
  Format: `docs/strength-moves.md`.
- `strength.html` shows the picture first and the text second: today's list
  as picture cards, a technique sheet per lift, a looping demo above Done.
  Lifts without a file show a "picture coming" card, never a broken image.
- Tests are geometric and deterministic (no browser): limb lengths, hands
  and feet on their marks, feet on the floor or bench, lift-specific checks
  (bar over mid-foot, knee bend fixed, forearm upright), plus format, cue
  count and placement, caption fit and color jobs.
- The page's SVG and the review PNGs (`tools/strength/frames.mjs`, PIL) draw
  the same primitive list, so a reviewed picture is the shipped picture.

## Consequences
- Drawing a lift is posing a figure in numbers; a builder must render and
  look at the PNGs (tests can't judge readability).
- Hand-placed cue labels can still crowd a card; tests catch overlap with
  other labels and the head, not with every limb.
- No source covers form; cues are standard coaching cues and say so.
- The variant pages (`tech-a.html`, `tech-b.html`) are not deployed.
