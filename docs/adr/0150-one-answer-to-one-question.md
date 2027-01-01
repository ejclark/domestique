# 0150 A question the rider asks has one place that answers it

- Status: accepted
- Date: 2026-12-31

## Context
A survey ran the app's own code on made-up days and found pages that answer one question twice: Today said "Easy ride or rest" over five
hard intervals, a ride's file gave another FTP than the same ride kept in the app, the body map's minutes weren't the workout's, and a
count over seven days was called "this week". Each was right by its own sum.

## Decision
| The rider asks | The one answer | What went |
|---|---|---|
| What should I ride today? | `ridePick` (`src/ride-pick.ts`): the workout picked last, unless `dayCall` (`src/readiness.ts`) says easier. Easy: the recovery spin. Moderate: one steady tempo block. The picked one is a press away, and a pick made today stands all day | Four files that read the picked workout by themselves |
| What is my FTP? | The value on intervals.icu (Garmin, ADR 0004), then `ftpFrom` (`src/baseline.ts`): 95% of the best 20 minutes or the best hour, the higher | The sum in `baselines.ts` that never saw the hour |
| How long will it take? | `planSec` and `planMin` (`src/strength/pace.ts`) | `estimateSec` and its timings in `planner.ts` |
| How is my week? | "This week" is the plan's, from Monday. A count back from now says "last 7 days" | The mixed words |

- **Nothing saved is rewritten.** The picked workout stays picked, and comes back on a day that allows it. An FTP in use stays until the rider changes it.
- **A short lifting day keeps its lifts.** It was fitted to 25 minutes by the low sum, and took 24 to 31 by the workout's clock. The limit is now 30 by that clock, and a minute over still counts.
- **A second answer stops the release**: one small judge for each row in `test/lessons/` (ADR 0119), over the whole app. The ride's answer is also pressed
  on both pages by the release's walk `tools/e2e/easier-day.mts`.

## Options weighed
- Writing the easier ride over the picked one: simpler to read back, and it loses what the rider chose.
- Only an easy call moves the ride, a moderate one doesn't: the recovery page's own words for moderate are "steady, no hard intervals", so a hard ride under it is the same contradiction.
- A question before each hard ride on a low day: one more thing to answer, on a day that asks for less.

## Consequences
- The judges stop a second sum written like the old ones, not two screens that ask the right function for different days.
- When to ease off mid-ride still has two limits: which one is the rider's to choose.
- The ride page learns last night's sleep when it has read intervals.icu, a moment after it opens. The ride on the screen stays (`holdPick`),
  and another one that the new nights call for is offered under it, one press away: a choice never changes under somebody's finger.
