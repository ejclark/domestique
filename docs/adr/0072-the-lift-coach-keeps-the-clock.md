# 0072 The lift coach keeps the clock, and a day counts at half its sets

- Status: accepted
- Date: 2026-12-24
- Structural: when a lift counts as done, what may change a weight mid-workout, and the coach's tone of voice

## Context
Eric asked for a coach that keeps a lifter on task, start to finish: getting to the gym, a short session with few lifts done well,
knowing when to rest and when to go, and being kept to a clock. A walk of the page from the front door to the last set, at
phone size, before anything was built, found that it ran a workout but let a person drift: Start was below the first screen, a set nobody
ended waited for ever in silence, the rest never said why it was that long, a lift could be left only by voice, and one set and
Finish used up the day.

## Options
- **Give the workout screen the missing calls, and add one short day** (chosen): same page, same store, no new source.
- **A separate quick-session page**: a second workout screen to keep right, and a choice before Start.
- **Let Claude pace it**: a dead signal would stop the clock (ADR 0038 already ruled that out).

## Decision
- **The phone keeps the clock**: minutes left, the reason for the rest, a visible and audible GO, and up to three calls on a set
  left open. All of it works with no key, no microphone and no signal.
- **An easy day** is offered after 14 days without a lift. It is never next by itself, so the program's order stands.
- **A day counts at half its planned sets.** Fewer keeps every number and leaves the day next. Lifts saved before this carry no planned
  count and stay counted. That is about the day, not about the break: since Dec 27, 2026 three sets, one lift, are enough to have lifted (`longAway`),
  or a workout put down in the evening brought the easy day, with the same lifts, the morning after.
- **Next set's weight by tap** goes through the same rule as by voice (`buddy-plan.js`): down always, up only where the program allows.
  The reps beside it are an estimate (reps-at-weight), and say "about".
- **The push is direct and upbeat, and stops when something hurts.** (Dropped Dec 24, 2026, in the first dry run: "it's just extra, and it gets in the way". A line is now a fact or an instruction, or silence.) Safety lines stay plain. Skipping a lift is never argued with.

## Consequences
- The coach's lines are ours, in one file (was `drill.js`, now `buddy-words.js`), so the tone can be turned down in one place.
- Rest lengths are still the plan's. Learning them from the lifter's own sets waits for a few saved lifts.
- How loud the GO is from a bench, and whether three calls nag, only a real workout can say.
