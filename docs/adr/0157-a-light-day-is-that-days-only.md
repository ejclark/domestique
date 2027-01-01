# 0157 A light day is that day's only, and their say wins on the spot

- Status: accepted (the owner, Jan 1: "Build it", on a demo of it; "we want to enable the user to do what they want when they want, but want to maintain an elegant design, managing complexity")
- Date: 2027-01-01
- Changes 0086: of its rules, "their call stands" now holds for the day, and for good only when they say so or do it again

## Context
What was lifted last is where next time starts. So one day at less, for a bad night or for trying a movement slowly, became the weight, and getting back was up to the
lifter's memory. On the real rules one such day lowered seven of seven upper-body lifts.

## Decision
- Lighter than their own weight, with the reps there, is that day's only: next time starts at the weight they had (`onlyToday`, `progression.ts`).
- They overrule it at once. The next time, lighter again is theirs, by voice, by tap or with the minus on the list. "Stay at 30" or "30 from now on" does it on the first day too.
- The coach says each of these once: "35 again next time" when it is lowered, why it is back before the first set of the next time, "your weight from now on" when they stay.
- No setting, no question, no button. What was pressed or said before can't tell a bad day from a change of mind, so the first time it is taken for a bad day, and said.
- Set lighter on the list before Start: `day` beside the saved weight, which stays what it was. A page that doesn't know `day` still has the right weight.
- Not a light day: short of the reps at the lighter weight too, a set stopped (stuck or hurting), a guess, a harder version begun lighter, a plan's own easy day, and a raise
  turned down for the weight before it: that one was never theirs yet.
- **What was lowered for something that hurts never comes back by this rule**, told before the workout or halfway. The mark for it stays on the device, as the others do.

## Measured
- 60 made-up lifters, nine weeks each, with one workout in ten a step lighter all through, on the rules before and after: of ~700 lifts taken lighter, the next time began
  under the old weight in 42%, now 19% (what is left: raises turned down, and lighter twice). Sets short of the plan 13.1% and 13.4%. No fault of `tools/season` became more common.
- With no light day in it, a season comes out the same as before in every number.

## Options weighed
- A question at the finish ("Was that for today?"): one more thing to answer after every light day.
- A reason asked for (tired, hurt, learning): they'd have to tell the app about their body to get their weight back.
- A light week that ends by itself: left out. A date in the app nobody asked for, and one light day at a time does the same.

## Consequences
- Someone who really got weaker meets the old weight once before it comes down.
- How often the weight that came back is turned down can be counted from the saved lifts, with nothing logged for it: `tools/strength/light-days.mts`.
- **To take it back:** let `onlyToday` return false.
