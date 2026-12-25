# 0012 The start screen asks one question first, then shows the setup on one screen

- Status: accepted (the first question stands, with Set up my bike first since Dec 23, ADR 0057; the setup screen's order is 0055's)
- Date: 2026-12-19

## Context
Round 6 and 7 riders called the start screen a wall (F-23, Nielsen severity 3,
ease 4): two practice buttons, a three-step stepper, preflight, five workout
cards, a zones glossary, a starting-guess paragraph, the start button and the
folds. They asked for one clear first question (try it now, or set up my bike)
with the rest after. The owner rides most days, so his next ride should be one
or two taps. The stepper also hid the Start button until step 3, so "Start
without power" met the rider with the sensor rows out of sight (F-41).

## Decision
- `body[data-entry]`, set by `src/start-steps.js` `entryOf`, picks one of three
  start screens; `start.css` shows and orders the parts:
  - `choose` (first visit): "What would you like to do?" with Show me a ride
    (first, the demo path) and Set up my bike, then the Simulate row.
  - `setup` (after Set up my bike or Simulate, or once the rider set FTP or max
    heart rate): practice row, sensor rows, workout cards, then Start, top to
    bottom, on one screen.
  - `ride` (a strap or pedals were paired on this phone): the picked workout and
    Start first, sensors, cards and the practice row under them.
- The answer is kept in `localStorage` `domestique:entry`; a paired device
  (`ride-coach:device:*`) wins over it.
- The stepper (`#steps`, `stepOf`, Next: pick a workout) is gone; picking a card
  no longer jumps away, so the picked card stays in view, marked.
- The start-screen body is a flex column so `order` can put Start first for a
  returning rider without moving `#start` out of `main` (it is also the ride's
  Stop button).
- `tools/ux-eval/screens.mjs` `startScreen` renders the screen for the entry
  (new rider with nothing on: choose; a sensor on: setup; the owner: ride), so
  blind riders read what the page shows.

## Options weighed
- Variant B, one screen with Start on top for everyone: a first-time rider's
  first sight was "Start without sensors", and no question was asked.
- Variant C, a checklist with one "next thing" button: clear for setup, but the
  demo path shrank to a corner link and the next-thing button did nothing when
  tapped for asleep pedals.
- Keep the stepper behind the question: two navigation systems, and Start stays
  hidden from the sensor rows.

## Consequences
- A first-visit rider sees no FTP, cards or sensor rows until they choose; a
  task that asks about those with nothing connected now renders the question
  screen. Held-out tasks of that shape need a check.
- The body's flex column stops vertical margins collapsing on the start screen;
  spacing there is set per part.
- Clearing site data brings the question back; that is the intended reset.
