# 0104 Your progress is held to being fair, both ways

- Status: accepted, in draft
- Date: 2026-12-26
- Structural: when the lifting app may say up, stalled, on track or not; a share from made-up seasons that `npm test` holds
- Changes: 0076 (its rules for a lift, the arm and "on track"), 0086 ("no number from a season is a gate": this one is)

## Context
The page compared a lift's weight first and its reps only at the same weight, and one stalled lift of ten made the whole page say "Not on
track". In 1,000 made-up seasons 62 in 100 lifters were told a lift had stalled that had got 8% stronger, and 58 in 100 heard "Not on track"
with the workouts done and every main lift 5% stronger. The other way round, 96 in 100 who stopped coming after two weeks were still "on track" a week later.

## Decision
- **A lift is weight and reps together** (`lift-trend.js`): the average of a workout's three best sets, each load x (1 + reps / 30), with a guess of what
  a leg lift carries of the lifter. Up: the last two workouts 3% over the first. Stalled: four workouts with no better one and the last two no higher
  than the two before those four, unless the lifter only stopped where the plan said stop. In between it says "about the same".
- **All the lifts together decide the page**, from the fifth time of each: no gain in the last four turns it. A single stall is said in its row.
- **On track needs somebody there**: a workout is missed when its week has no day left for it, and seven days without one is "On hold".
- **The arm**: no verdict before week eight after its first reading, then two readings in a row past 0.3 in, bigger or smaller. The chest is never judged.
- **How it is going leads** (`weeks-done.js`): the verdict with how far off, a box for every workout, what to do next; that is the first screen. An earlier draft led with
  the lifts beaten; the owner, Dec 26: "I don't have orientation by the time you're feeding me a bunch of data." Off track it names the pace ("3 workouts short at this
  pace"), never the misses to spare: six of six viewers read "you can miss 2 more" as a second answer.
- **`test/season/fair.test.js` holds both mistakes**: 500 kept seasons read in about a second. Four rules broken on purpose turn it red.

## What the page can honestly say
| | Known | Not yet |
|---|---|---|
| Week 2 | workouts done; lifts beaten against last time | whether lifts climb, a stall, the arm |
| Week 6 | whether the lifts climb together; a stall, some of the time | the arm. 25 in 100 who never got stronger still hear "On track" |
| Week 10 | the same, surer; the arm, if two readings are past the tape's error | a chest that grew: no source says how much is a lot |

## Numbers, of 100 (1,000 mixed, 300 of each other kind)
| | Before | After | Every number of the body wrong at once (400) |
|---|---|---|---|
| Stronger, told "stalled" | 62 | 9 | 73 to 22 |
| Stronger, all done, told "Not on track" | 58 | 2 | 70 to 8 |
| Goal reached, stronger, told "Not all the way" | 29 | 1 | 45 to 5 |
| Stopped coming after two weeks, told "on track" | 96 | 0 | 92 to 0 |
| Stopped gaining after week 4, told "Not on track" in week 9 | 95 | 99 | 95 to 100 |
| Never got stronger, told "Not on track" in week 9 | 97 | 78 | 98 to 80 |

The last row is the price, and somebody who stops gaining is told two or three weeks later than before. The old page was right about both because it said
"stalled" to nearly everybody.

## Options weighed
- One row of 30 boxes instead of days by weeks: the owner turned it down, it only grows sideways. Bare week numbers: he read them as days of the week.
- Only the wording ("too soon to tell" for longer): both mistakes stay, later.
- Two stalled lifts of ten turn the page, as the first plan had it: 5 in 100 wrong against 2, and slower to see somebody standing still.
- More caution for each stall: fewer wrong ones, and fewer real ones seen. It stopped where the two traded evenly.

## Consequences
- The rules are our own and tuned on made-up bodies. After two real months, hold them against real rows.
- The finish page's climb (0099) still weighs leg lifts by the dumbbell alone; the two pages can differ there.
- A change of the plan or of how weights move needs `node tools/season/fair.mjs --write`, or the kept seasons describe an older plan.
