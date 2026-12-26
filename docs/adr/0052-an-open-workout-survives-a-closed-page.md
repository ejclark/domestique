# 0052 A closed page loses no part of a workout: lifts wait to be resumed, rides go back to their interval

- Status: accepted (Eric, Dec 22: "Yeah, ship it all")
- Date: 2026-12-22
- Structural: what the phone keeps of a workout under way (`domestique:strength:open`, `place` and `step` in the ride log),
  and whole sessions rehearsed in the deploy gate
- Extends: ADR 0046 (one open ride at a time)

## Context
Eric, Dec 22: "get the workouts to the point that we could actually do a pilot run". One whole lift and one whole ride were
rehearsed on main b763aa4, at Pixel 6 size, by voice, start to saved. Both run. Closing the page midway, which Android does by
itself when memory runs short, broke both:

| Closed midway | What was left |
|---|---|
| Lift, after 10 of 22 sets | nothing: no sets, no word of it |
| Ride, in interval 2 of 3 | the readings, but Resume came back as a steady ride with no targets, no strap or pedals, and nothing on the ride screen to connect them |

## Decision
- **The lift under way is written down as it changes** (`src/strength/open-lift.js`): each event, and every 2 seconds. The page
  opens on it with Resume, Done and New workout, the ride's own three (ADR 0046). Time away isn't workout time. Resume comes
  back to a rest that waits for "ready". There is no Undo here, so New workout asks for a second tap.
- **The ride log keeps the workout's place** (`src/ride-place.js`): the plan, the step and how far into it, and on each reading
  the step it was ridden in. Resume rebuilds the finished intervals from the readings and says where the ride stands.
- **A sensor the ride had and the page has lost is a button on the ride screen.** Chrome lets a page pick a sensor only inside
  a tap, and gives known ones back only behind a flag, so Resume can't do it alone.
- **Both whole sessions run in the gate** (`tools/e2e/pilot.mjs`), in a made-up world with a clock turned by hand
  (`tools/rehearse/`), the page killed midway without warning. They take about 20 s beside the other scenarios.
- **Later (Dec 25), the lifting page's own words:** Carry on, End workout and Delete it, the same as on Paused, each saying what becomes
  of the sets; deleting asks over the whole screen, with keeping as the button to press (`still-ui.js`).

## Options weighed
- Work the step out from the riding time: wrong once a step was stretched or cut short.
- Resume the lift by itself, without asking: a workout left yesterday would start talking.

## Consequences
- Laps from before the page closed are still lost, and a waiting ride kept with Done has no workout name.
- A plan rewritten between closing and Resume goes on as a free ride.
