# 0109. A workout in two or three goes, until the day is over

Status: accepted to build, in draft (Dec 27, 2026)

## Context
A session of 30 to 60 minutes is often hard to fit in, so a workout has to survive being put down and picked up again within a day (the owner's rule, Dec 27). The
page closed a workout for good at "End workout", and Start then offered a whole new one. Splitting a day's sets over the day costs about nothing in muscle in the
one study that tested it (`sources.js` `split-day`); breaks of an hour weren't tested.

## Decision
- **What is left stays open until the end of the day** (the owner's rule, "a simple rule of thumb"; it replaced 24 hours the same night), then is no longer offered. The day
  ends at 3 AM by the phone's clock; begun from 6 PM on, it has the next day too (`closesAt`, our numbers). Said in days, "Open today" or "Open through tomorrow", never by the clock.
- **Each go is saved as a workout of its own** with `partOf`, the first go's time. What is left is worked out from the saved sets (`visits.js`), so there is no state to
  keep in step, and a workout saved by an older version opens the same way. The first plan joined the goes into one saved workout; a critic showed that a second
  device then overwrites a whole go, since the copy online keeps the newest of an id and never merges.
- **Whatever counts reads the goes as one, on the day it began** (`store.sessions`, `whole()`); whatever looks a workout up by its time reads `store.data.sessions`.
  Whatever reads the sets themselves (last time, a lift's progress) reads the rows through `wholeRows()`, which leaves out what isn't counted before it joins.
- **A lift the plan's next workout trains today or tomorrow moves to it** instead of being done twice in a day. It leaves today's pictures for one line under them: "3 for now, 3 moved
  to Monday". Among them, faded, it read as undone. Inside the four-day week this never happens.
- **Opening Lifting lands on what is left**, by the front door, a bookmark or a refresh; an address that names a day goes there. Changed on Dec 31 (ADR 0074, "open it, see today's
  workout, start it"): what is left of last night's leads the next day only while that day has no workout or the same one again. With another one due, that one leads and the rest is a row under it (`leadsToday`). "Later" makes
  it a row above Start until the page is opened again, writes nothing and starts nothing. "End this workout", small, closes it for good after one question.
- **After something hurt, nothing more of that workout is offered** on that device; the mark stays with the other body answers and never leaves it.
- **A day begun and put down is never asked "what got in the way?"** Under half its sets it still comes round again whole.
- The end counts the whole workout: sets, time, marks and what beat last time over every visit so far, with "3 visits" small beside when it was done (Dec 27: it read "7 sets in 18 minutes" beside eight ticked lifts). How hard it was is asked for each visit.

## Consequences
- In made-up weeks through the real planner a messy week reached 92% of its planned sets, from 71%; two lifts before work and the rest at night 100%, from 87%,
  both with the first rule of 24 hours. "Before" takes stopping as ending. Letting a day go that was under half done would have cost 5 to 11 points, so that rule stays.
- Two goes are two rows under Your progress and two answers to "how hard was it". The watch gives reps to one go only.
- A page from before this counts the second go as a workout of its own.
  It also drops `partOf` from a list or a copy it sends: the row a newer page holds keeps it (`lift-rows.js`, `sync.js`).

## Revisit when
He opens the page and doesn't see how to go on, or the rest is put aside more often than it is done.
