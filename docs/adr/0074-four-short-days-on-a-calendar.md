# 0074 Four short days on a calendar that slides, and phones on the old three days move to it

- Status: accepted (the owner said yes to four days from Monday, Dec 28, and to shipping stories under this epic once checks pass)
- Date: 2026-12-24
- Structural: a split can keep to weekdays, the saved lifting value gains fields, and an existing setting changes once by itself

## Context
Eric wants more muscle, chest and arms leading, in about 35 minutes a day, four days a week. The four-day split in the app ran 5 to 8
lifts a day, and the program only knew "the one after the last": a missed Monday was invisible. He asked for a coach that finds out what
happened and adapts: sometimes the week shifts, sometimes you march on. His phone has three days saved, and he should not have to hunt for
a setting on Monday morning.

## Options
- **The missed day**: slide the whole rest of the week in order (chosen); drop the missed one into the next open day (puts two upper
  days side by side); keep the plain sequence (never says a day was missed).
- **The setting**: move phones that saved three days, with a note and one tap back (chosen); ask first (a question before the first
  lift); leave it to Plan settings.
- **New phones**: stay on three full-body days, the easier start for someone new.

## Decision
- `week-plan.js` holds every rule about days: each workout falls on the later of its weekday and the day after the one before; one a day;
  never two upper or two lower days running; an upper day no later than Saturday; Monday starts over. The easy day takes the day it is done on.
- One question after a missed day, answered in a tap or not at all; Start stays first. "I did it anyway" marks it done on its own day.
  The same reason twice in 28 days gets an answer about the cause. Reasons, replies and the 28 days are our own rules, in one table.
- **It starts lighter** (`build-up.js`): week 1 has one set fewer on every lift and two fewer on arm lifts, week 2 one fewer on arm lifts
  and from the day's third lift on, never under 2; week 3 is the whole plan. The week is counted from workouts done (half of a week's makes
  it count), so a changed setting can't restart it and two weeks away does. Our own rule, not a sourced one. On unless the lifter says
  otherwise in Plan settings; `EASED` turns it off for everyone.
- A plan begins the day it is picked (changed Dec 31, below). A weight an easy day kept light carries over as a guess and says why; a lift
  not done yet starts from its nearest real one (`LIKE` in `program.js`). One arm lift goes up in a day (`buddy-plan.js`).
- The saved value gains `planAt`, `was`, `misses`, `pickAt` and `ease`; a set gains `go`, `wait` and `ready`; nothing is renamed or removed, so an older page still reads it.
- Time estimates count a set done one side at a time as 60 s, and 10 s more between two lifts that turn the same dumbbells' dials.
  Every split's minutes read 1 to 7 longer, and the short day drops a fourth set before it drops a lift.

## Consequences
- The Today page follows the lifting plan's days on this split; the usual week only gives the time.
- Two- and three-day weeks keep no calendar. Adding one is a line in `SPLITS`.
- The 30 to 34 minutes were walked on a turned clock with 3 s a rep, not with a person. Real weeks will say:
  `tools/strength/change-times.mjs` reads what each change of lift took from a saved workout.
- `tools/rehearse/new-week.mjs` walks the first week from the live version's data; run it after a change to days, calendar or saving.
- `tools/rehearse/hear.mjs` writes down one whole workout, every screen and spoken line with its time, with a lifter who does ordinary things wrong. Before a lifting release, one fresh reader lives through it and each find is checked against the walk.
- Changed Dec 26: the days are named for what they train (Bench and rows, Thighs and calves, Incline and curls, Hips and core), because
  "Upper 1" told nobody what to get out; the ids stay, so saved workouts still fit. Tuesday's first lift is the two-dumbbell squat. The start
  Each lift has one backup for today only, by "swap" (`swap.js`), so a grip that doesn't suit never costs a lift its sets. Small lifts rest a
  minute (our own number, for the clock). The overhead triceps extension uses only the short fixed dumbbells: the adjustable one is long enough
  to reach the pad and the head, so it tops out at 8 lb and adds reps. The start
  screen's seven cells begin with today, on the phone as on the laptop; a missed day is told in its own note, not in the strip.
- **Changed Dec 31: one answer to "what is today".** A plan picked from Wednesday on used to start the Monday after. Changed in a week
  with workouts of it already done, the page said only days off, under a big Start for one of those. Now a plan begins the day it is
  picked and joins the week where it is (`beginOf`): what was done of it that week counts, the days that are left get their workouts, nothing is caught up.
  Somebody who hasn't lifted for two weeks still begins on the Monday, and a free day opens on the easy one. A "next Monday" saved before reads as today, so
  no phone needs a change of settings; until that Monday a day skipped in such a week is let go without a word. A day of lifting ends at 3 at night (`liftDay`) in the
  week, the first screen, the Today page and Your progress. The blocks of five weeks count from the Monday of the plan's first week.
- **A workout looked at is no state.** It was saved (`pick`), went to his other devices, lasted all day, and the Today page wrote it into its link, so an
  address from the evening before could bring it back. Now it lives in the open page alone (main.js `lookedAt`), says whose it is, and the big button leads back to
  today; its own is the quiet one under it and never says just "Start". Links are `?look=u4b`; `?day=` is no longer heard. `programView` gives every screen the same
  `seven` days and one count of what is done (the plan before this one's workouts too, never an extra); `test/acceptance/lift-today.test.js` plays made-up fortnights and stops a release where two places disagree.
- The seven days stand on top of the laptop's first screen, with how the week stands ("2 of 4 done this week"); a rest day says why.
- Reversal: drop `on` and `by` from `SPLITS[4]` for the calendar; the note's "Back to 3 days" for the setting.
