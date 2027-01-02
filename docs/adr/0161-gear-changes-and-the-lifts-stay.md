# 0161 Gear is one record, a change is shown before it counts, and the lifts stay

- Status: accepted
- Date: 2026-12-31

## Context
The gear was ten tick boxes built around one home set. A tick changed the plan at once, with no word of what it did and no way back. A dumbbell lift
needed adjustable dumbbells, so a rack of fixed pairs meant push-ups; a saved weight was never held against the gear, so the plan could ask for
22.5 lb nobody had; and a lift that stood in for another started from a guess every time it came up. Of three other apps read on Dec 31, none
says before a change what it does to a plan under way, and one makes a new workout at every change.

## Decision
1. **One record** (`kit`), with the weights in it (`dbWeights`, `fixed`, `plates`, `bandSet`, `ezBar`). `kit.ts` names the pieces for the screen, the voice and
   the cards that teach the parts. A tap, a typed line and a spoken one all become the same `Change`.
2. **The lift stays wherever a weight they have does its work** (`fitLoad`): theirs, or the nearest one below down to 60% of it, with the reps that make up for it, 20
   at most. Never a heavier one to make it fit. Only then a stand-in: its own list, then any lift for the same muscle, none twice in a day. Nothing left: the lift is left out and named.
3. **A stand-in has numbers of its own**, as every lift does, and climbs with them.
4. **Shown first**: which lifts go, what comes in, why, and how many stay, worked out by laying the week out twice (`gear-change.ts`). It counts on a press or a yes.
   A change that moves no lift needs no yes by voice.
5. **Just today, or until I change it** is asked unless they said so (a bench lent out for a week is the second: "from now on" read as sold, a fresh reader, Dec 31). Today's exception (`away`) is kept beside the gear and is over by itself the next day; a weight
   used because theirs was away changes nothing about their number (`asIs`), and what comes next time is worked out with the gear of every day (`main.ts` end, Jan 2): a
   day with dumbbells up to 30 doesn't hold a lift at 30.
6. **One way back**: the gear before the last change is kept until the next.
7. **No places yet** (a hotel, a gym). "Just today" covers them; a list with a name is `away` with one, when somebody needs the same one twice.

## What it does to a season (a replay, 14 made-up lifters, nine weeks)
| | Before | Now |
|---|---|---|
| Bench gone from week 4: lifts started from a guess | 32 | 4 |
| Bench gone from week 4: main lifts at the end, against no change | -3.8% | -2.3% |
| Pairs in tens from week 4: weights asked for that aren't there | 45 | 0 |
| The same, main lifts at the end | +0.3%, with weights they don't have | -0.7% |

It shows that the rules hold, not that anybody gets stronger. The 60% and the 20 reps are ours, not a study's.

## Consequences
- New gear with a lift of its own is still a line in `JOINS` (ADR 0138). A piece no lift uses gets a straight answer.
- The bands are medium and heavy only, and the drawings are of one maker's dumbbells and bench.
- What is kept for one more field: `sets-fit.ts`, or it stays on the phone.
