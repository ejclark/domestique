# 0160 The next workout is made around the lifts that were done

- Status: proposed (the owner, Jan 1: "I'm just trying to make sure workouts adjust to the lifts we have completed"). He sees it before it goes live
- Date: 2027-01-01
- Changes 0109: "under half its sets it still comes round again whole" holds only where something was sore, where he takes it back, on plans without a calendar, and after Monday

## Context
On the four-day week a workout stopped before half its sets came back whole, finished lifts and all. Late in a week that second go also pushed another workout out.

## Decision
- **It comes back with only what was missed** (`carry.ts`). Lifts that were finished stay finished.
- **If coming back would push another workout out of the week, it counts** (`withJoined`, `week-plan.ts`), and up to two missed lifts trade places with lifts of the next workout for the
  same half of the body: the trade that closes most of what the week still lacks by muscle, never longer than planned, the first lift always stays.
- **Where a lift that came over goes is decided by its muscles** (the owner, Jan 2: "Shouldn't the muscle groups being worked have a larger material effect on sequencing?"). First it was put last. Now each one
  goes where the fewest lifts are tired before their turn: no neighbour for the same muscle, no small lift for a muscle ahead of a big one for it (a muscle that only helps counts half, as in the week's sets). Of two such places a big lift takes the earlier. The plan's
  own lifts keep their order, the first stays first, and the length holds.
- It is said on the first screen in one line, and one press turns it round ("Picks up where Friday ended. Do it all?", "2 lifts from Friday came over. Undo?"). No setting.
  It never counts or names what wasn't done (0109): it says where the list comes from.
- **What was missed is worked out, not saved**: the plan's sets less the sets saved for that day this week, over every time it was begun. A lift he swapped is done by the sets of the one in
  its place. So a workout saved by an older version, or on another device, reads the same.
- **Something hurt in any go of that workout, told before it, during it or on the finish page: none of its lifts move.** Early in the week the day comes back whole, as before; with no day left for it,
  it counts and the next workout is as written. It is kept as what taking it back by hand keeps (`asWritten`, a list of workouts by their time), so nothing says which of the two it was. Two devices'
  lists are put together: one that doesn't know of it can't bring a sore lift back.
- Progress counts sets really done: a workout that counts only because the week has no day left is none for the weeks built up (`buildWeek`). The finish page says what becomes of the rest.
- Shorter workouts: a lift comes over only if the shorter length would keep it.
- More than half done stays as it was: the day is done. The week starts over on Monday. Plans of two and three days stay as they were.

## Measured
Made-up weeks through the app's own calendar, days and minutes: 60 lifters, nine weeks, eight kinds of week. Share of the week's planned sets reached, by muscle:

| | one in four cut short | cut and missed | lifts from Wednesday | sets done twice, a week |
|---|---|---|---|---|
| as it was | 96% | 87% | 85% | 2.4 to 3.7 |
| this | 95% | 86% | 85% | 0 |
| always trade into the next workout, same length | 89% | 80% | 81% | 0.7 to 1.0 |
| the same, and ten minutes longer for lifts missed past half | 96% | 86% | 84% | 0.6 |

- So it isn't more training. It is the same training without doing finished lifts again, and the same muscle two days running falls from 4.4 to 2.5 times in nine weeks.
- Two- and three-day plans: every way tried came out within 2 points of the day coming back whole, so nothing changes there.

## What others do
Coaches say to put what matters first, not to cram two days into one, and to let the last thing of the week go (Stronger by Science, Barbell Logic). Apps do the missed day next, or end it (RP, Fitbod,
MyFitCoach). None of them says what to do with half a workout, and no study compared ways. Weekly sets count more than the day they fall on (`dose-response`), and that is all this rests on.

## The weak spot
Somebody who always runs out of time past half loses the same last lifts every week: at 25 minutes a workout, 61% of the sets and a quarter of the calves', before and after this. Ten more
minutes bought 5 points there. Revisit when his own records show the same lift missed in two weeks running.
