# 0025 Each ride view answers one question, written as a charter

- Status: accepted
- Date: 2026-12-20

## Context
The Dec 20 UI audit found the ride views drifting: Focus and Lab showed the
same readings card, Workout drew the plan twice (strip and interval chart)
and mixed the workout's arc with raw totals, and nothing served a rest. The
owner asked for "a more explicit purpose defined for each view", that "one
view should revolve around the workout" and that "one view should be raw
data" (Dec 19, 10:34-10:42 PM CST), and noted it could lead to custom views.

## Decision
`src/view-charters.js` gives each view one rider question, its moment, the
act it leads to, what it shows and what leaves. Views: Focus (this second),
Rest (Focus becomes it in a workout's rest; not a pill), Workout (the
workout's arc), Data (every number, raw), Lab (experiments).
`view-charters.css` shows each view's own sections. Workout and Data share
the scrolling layout (`body[data-view="all"]`) and differ by
`body[data-lens]`, so the existing sheets' layout rules serve both without
being rewritten. `test/acceptance/charters.test.js` checks every view and
pill has a charter. A new or custom view starts with its charter; the parts
library (ADR 0011) already gives each piece a rider question, so a custom
view is a question plus the parts that answer it.

## Consequences
- Four pills instead of three; swipes run Focus, Workout, Data, Lab.
- Cuts follow the charters and are re-tested with blind riders, since cutting
  can bury answers (LESSONS).
- Lab's switches still sit in the Lab view; its charter lets a later change
  move them to Settings and keep only readouts there.
