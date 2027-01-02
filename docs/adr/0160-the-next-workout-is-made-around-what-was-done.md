# 0160 The next workout is made around the lifts that were done

- Status: proposed (the owner, Jan 1: "I'm just trying to make sure workouts adjust to the lifts we have completed"). He sees it before it goes live
- Date: 2027-01-01
- Changes 0109: "under half its sets it still comes round again whole" holds only where something was sore, on plans without a calendar, and after Monday

## Context
On the four-day week a workout stopped before half its sets came back whole, finished lifts and all. Late in a week that second go also pushed another workout out.

## Decision
- **It comes back with only what was missed** (`carry.ts`). Lifts that were finished stay finished.
- **If coming back would push another workout out of the week, it counts** (`withJoined`, `week-plan.ts`), and up to two missed lifts trade places with lifts of the next workout for the
  same half of the body: the trade that closes most of what the week still lacks by muscle, never longer than planned, the first lift always stays.
- It is said on the first screen in one line, and one press turns it round ("Picks up where Friday ended. Do it all?", "2 lifts from Friday came over. Undo?"). No setting.
  It never counts or names what wasn't done (0109): it says where the list comes from.
- Something sore in that workout: nothing of it moves, and no `left` is written, so nothing says why. The day comes back whole, as before.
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
