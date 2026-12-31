# 0138 A piece of gear brings its own lifts, and a lift with no weight climbs by reps

- Status: accepted
- Date: 2026-12-31

## Context
The program was written for one set of gear, and every lift in it got harder the same way: more reps up to the top of a range, then the next weight.
A pull-up bar breaks both. It is a piece most people don't have, so a plan with pull-ups in it would be wrong for everybody without one; and a pull-up
has no weight to raise, while the lifter's own weight is a number this app never asks for.

## Decision
1. **A piece of gear joins a day** (`JOINS` in `src/strength/program.js`): one line says which piece, which day, what goes in first, which lift steps
   aside for it, and which one gets fewer sets. Without the piece the day is laid out exactly as before, item for item. The next piece of gear is
   another line. There is no turning of gear by weeks, and none is planned here.
2. **`climbs: 'reps'`** on a lift: when every set lands with about two left, each set gets one rep more next time; a set that falls short gets one
   more than its fewest. Four sets of three is the start, ten the top. After that the way down gets slower, then a fifth set. Hanging weight from a belt is a later step.
3. **Out of reps, not out of the lift**: a set under the lowest reps turns the sets after it into three slow lowerings, up on a chair. That is a mark on
   a set (`lower`), not a lift of its own, so it has no history and no weight to keep.
4. **Pull-ups come first on both upper days, chin-ups are their swap.** Palms away at shoulder width is the way that is kinder to the shoulder
   (`pull-up-grip`). On the incline day they take the place of the supported rows; on the bench day the rows stay and the hammer curls lose two sets.
5. The bar is off until somebody ticks it or says they have one, and both ways end in one check: pull on it hard with the feet down before hanging from it.

## What it costs, by the season replay (`tools/season`, made-up lifters, weeks four to eight)
| | Without the bar | With it |
|---|---|---|
| Back, hard sets done a week | 8 | 12 |
| Biceps, direct sets | 8 | 6, and eight sets of pull-ups that also work them |
| Bench day, the middle lifter | 45 min | 49 min |
| Incline day | 45 min | 45 min |

With all four sets of hammer curls the bench day took 53 minutes and one lifter in ten had a week of 22 sets on the biceps.

## Consequences
- A lift that climbs by reps says "no weight" wherever a weight would stand, and never offers a heavier one.
- Its warm-up is itself with the feet on a chair; the bench press keeps its own warm-ups, now before the pair.
- The numbers that are ours and not a study's: three slow lowerings a set, two reps left as the mark for one more, four sets of three as the start.
