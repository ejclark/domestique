# 0053 The ride screen: one button, a road, a row of hardware

- Status: proposed (built and pictured; the owner has not said yes to it live)
- Date: 2026-12-22
- Structural: the ride page's template (foot and top row) and how a pause ends; amends 0037

## Context
Eric, Dec 22, on pictures of the joined Pause and Stop bar: one button that splits after a tap; "over a third of the
screen is eaten up with all these buttons, especially the mic off"; changing the effort on the fly is "a very useful
mechanic"; the sensors as icons, one a piece; and this interval and the next are two blocks of text "geographically
separated", which he wants as one piece tied to "the metrics that the interval is tracking or the range". Of a pause he
said a forgotten Resume should cost nothing.

## Decision
- **Foot:** one Pause (`ride-bar.css`). A tap splits it into Resume and hold to finish. The coach's strip (0037) is there
  only when the phone holds a Claude key; without one its 72 px go to the numbers and the mic's icon on top is crossed out.
- **Effort:** the step's target with -2 and +2 opens over the drawing, right above Pause, from a tap on the number, and
  tucks away after 5 s (`effort-pop.js`). A small ± stands in sight on every view and the bar shows itself once as a
  ride starts, because a control nobody can see is found less often.
- **Top row:** `gear.js`, one icon per piece of hardware. Off is crossed out, dropped is amber with a mark. One list and
  one drawing, for a hardware page to reuse. That page is not built.
- **Road** (`road.js`), on Overview only for now: time along, the coached number's scale up. The step is a block at its own
  target range, the next step a block behind it at its own, and the live number a marker between them. It replaces the
  clock with its bar and the "next" card there. No past values: a graph over time is for after the ride.
- **Overview's numbers:** watts and cadence side by side, heart rate at the foot. Speed is left out until it nears the
  best the rider has held on a wheel sensor (`speed-moment.js`). A number no sensor gives takes no room.
- **Pause ends by itself** (`auto-resume.js`): ten seconds of pedaling at 40 W or more, or by cadence with no power, never by
  speed or heart rate. Paused with the legs still turning, they must stop first, or 30 s go by. Seconds ridden since the
  pedaling began are then counted everywhere. A paused interval keeps its time left.

## Options not taken
- A plain strip for the steps with the live number only on a gauge: two places to look at for one question. The marker read
  well at phone size, so no second version was drawn.
- The effort's buttons always in sight: 84 px on every view for something used a few times a ride.
- Ending a pause at the first turn of the pedals: a foot knocked on them does that at every light.

## Consequences
- Bars, Loop, Dial and the rest keep their own step drawings; any of them can take the road later.
- The thresholds (10 s, 30 s, 40 W, 5 s, 93% of best) are design choices, untested on a real ride.
- Speed can't be asked for by voice yet; it is on the Power, Heart rate and Data views.
