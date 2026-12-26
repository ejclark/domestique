# 0086 A change of lifting rules meets a whole season of made-up lifters

- Status: accepted, in draft
- Date: 2026-12-24
- Changed by: 0100 (one share from kept seasons is a gate: what Your progress tells people)

## Context
Every lifting rule had tests, and every test looked at one workout. What goes wrong in this plan goes wrong over weeks: a
weight that stops going up, a swap in week five, a missed fortnight. Nobody can wait until the end of February to find out,
and asking a model to play a lifter for nine weeks costs too much to do after every change.

## Decision
`tools/season/` walks made-up lifters through the app's own files, day by day, on a made-up clock, with no model in the loop.
One command runs a thousand seasons in about two minutes. Every number of the made-up body names its source or says it is a
guess. Every check says whether it needs only what the app was told, or leans on the made-up body.

It may say "this rule of ours breaks". It may never say anyone gets stronger, or safer. A change to how weights move, how a day
is built or how weeks are counted is run through it before and after, and the two lists are read side by side.

## Options weighed
- A model plays the lifter: good for words and moods, far too slow and dear for thousands of seasons.
- Copy the rules into the simulator: faster, and wrong from the first change on.
- Drive the real page for every season: true to the last button, minutes a season. Kept for one test of two weeks, which must
  leave the same weights saved as the simulator does.

## Consequences
- The page's wiring of a set (`answer`, `end`, `markDone` in `main.js`) is followed in `season.js`; when it changes, the
  two-week test fails and says so.
- No number from a season is a gate. A share that moves is a reason to look, because some lean on guesses (`--shake` shows which).
- Food, form, pain and voice are left out.
