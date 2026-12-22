# 0045 A body map picks what to lift, and nudges against the plan

- Status: accepted (the owner tried the sketch, saw pictures of the build, and said "ship it")
- Date: 2026-12-22
- Structural: saved strength sessions keep each lift's id and sets, and a workout can come from outside the program

## Context
The owner, Dec 22: "select the muscle group ... to kind of target an area that I want to work"; he had been "focusing more
on the upper body and the arms", so it should "nudge me towards the groups that I'm not hitting". He tried a tappable
sketch, kept its text buttons, asked for taps on the body itself, and said "We can favor simplicity first".

## Options
- **Compare sets done with the plan's share of the week** (chosen). On the 3-day plan the back gets 9 sets and the legs
  about 43, so an even week says nothing and a skipped row does.
- **Nudge the area with the fewest sets** (the sketch's rule): would nearly always say back or chest.
- **Colour areas by how tired they are**: nothing the app keeps measures that, and we have no source for a rule.
- **Several areas at once**: his idea too, saved for after he has used one at a time.

## Decision
- Five areas (`src/strength/areas.js`), sets saved in the last 7 days, a helper muscle at half as in `weeklySets`. The nudge
  is an area at 60% or less of the best-served area's share, and never one worked today or yesterday. 60% is ours, not sourced.
- One lift or two from the program's own lifts, weights and gear. The session has no day id, so "next up" doesn't move.
- Two lifts for the same muscle run as straight sets even with supersets on (`groups` in `planner.js`): the program never
  pairs them, a picked area can. A short week is measured against its short days.
- Sessions keep `ex` and `done` for each lift. Older ones are read by name and "3 × ...". A day marked done without the
  coach saves its planned sets, labelled planned; one marked before this counts as that day's own.
- Extra lifts done while the day's watch reps are still on their way don't ask for the watch, so those reps aren't replaced.
- Cyan is the picked area or the nudge; everything else is one grey that brightens. An area not worked is unlit, not red.
- The core has no lift in the app, so a tap there says so.

## Consequences
- Lifts done away from the page are missing until he marks the day done, so the map can call an area low when it isn't.
- On 3 whole-body days a followed plan gives no nudge. That is the right answer, and it makes the map quiet.
- Rides don't count toward legs yet.
- Reversal: delete `body.css`, `areas.js`, `body-map.js`, `body-ui.js`, their two lines in `main.js`, the row and the sheet; the extra saved fields are harmless.
