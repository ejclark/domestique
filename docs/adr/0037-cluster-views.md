# 0037 Cluster views: Overview, Power and Heart rate beside Bars

- Status: accepted
- Date: 2026-12-22
- Structural: three new ride views, a new data module and a new test method (layout check)

## Context
Eric (Dec 21-22) asked to start from one metric and cluster one kind of information, then compose views from the
clusters, with focus as one screen and no scrolling. He found the prototype's three views "super solid" for a first
pilot and, on Dec 22, said yes to putting them in the app as extra views: "a good foundation to build from ... I would
like to see these views kind of integrated". Bars stays the default; no view is removed.

## Options
- **Extra lenses of the one-screen layout** (chosen): ids `overview`, `pwr`, `heart`, right after Bars; the trial Power
  view keeps its id and becomes "Power trial", so nothing is taken away.
- Replace the trial Power view with the cluster Power: one fewer view, but removes a view he didn't ask to drop.
- A separate page: no live sensors or controls.

## Decision
- `src/clusters.js` is the data (a Ride record fed once a second of ride time); `src/cluster-draw.js` draws; colour is
  only in `cluster.css`. `src/cluster-views.js` feeds the record from the app's live readings, takes the zone to chase
  from the workout step (coaching number always, the other only when the step sets it; none on a free ride), and sizes
  the view to the room above the mic bar, target bar and controls.
- One source: the number, its lit zone and every marker use the same smoothed watts (the app's 3 s power).
- `tools/layout/check.mjs` (in `npm test` when Chrome is found): no clipped, overlapping or crossed text at Pixel 6 size
  with Chrome's bars, in the prototype and in the app with today's controls.

## Consequences
- Ten views now; the switcher shows one name between arrows (ADR 0034), so the count costs little on screen.
- When the coach strip lands (72 px), the views shrink to fit by themselves; the layout check catches it if not.
- Still to do: open clusters scale down in Power and Heart rate when room is short (small labels), Lab's backlog later.
