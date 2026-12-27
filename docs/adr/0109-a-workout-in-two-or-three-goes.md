# 0109. A workout in two or three goes, inside 24 hours

Status: accepted to build, in draft (Dec 27, 2026)

## Context
A session of 30 to 60 minutes is often hard to fit in, so a workout has to survive being put down and picked up again within a day (the owner's rule, Dec 27). The
page closed a workout for good at "End workout", and Start then offered a whole new one. Splitting a day's sets over the day costs about nothing in muscle in the
one study that tested it (`sources.js` `split-day`); breaks of an hour weren't tested.

## Decision
- **What is left stays open for 24 hours from the first set** (the owner's rule), then is no longer offered. Nothing says how much was left behind.
- **Each go is saved as a workout of its own** with `partOf`, the first go's time. What is left is worked out from the saved sets (`visits.js`), so there is no state to
  keep in step, and a workout saved by an older version opens the same way. The first plan joined the goes into one saved workout; a critic showed that a second
  device then overwrites a whole go, since the copy online keeps the newest of an id and never merges.
- **Whatever counts reads the goes as one, on the day it began** (`store.sessions`, `whole()`); whatever looks a workout up by its time reads `store.data.sessions`.
  Whatever reads the sets themselves (last time, a lift's progress) reads the rows through `wholeRows()`, which leaves out what isn't counted before it joins.
- **A lift the plan's next workout trains today or tomorrow comes back with it** instead of being done twice in a day. Inside the four-day week this never happens.
- **A day with its own workout opens on that one**, with the rest as a row; otherwise the page opens on what is left. "Not now" makes it that row.
- **After something hurt, nothing more of that workout is offered** on that device; the mark stays with the other body answers and never leaves it.
- **A day begun and put down is never asked "what got in the way?"** Under half its sets it still comes round again whole.

## Consequences
- In made-up weeks through the real planner a messy week reached 92% of its planned sets, from 71%; two lifts before work and the rest at night 100%, from 87%.
  "Before" takes stopping as ending. Letting a day go that was under half done would have cost 5 to 11 points, so that rule stays.
- Two goes are two rows under Your progress and two answers to "how hard was it". The watch gives reps to one go only.
- A page from before this counts the second go as a workout of its own.
  It also drops `partOf` from a list or a copy it sends: the row a newer page holds keeps it (`lift-rows.js`, `sync.js`).

## Revisit when
He opens the page and doesn't see how to go on, or the rest is put aside more often than it is done.
