# 0050 One shared gauge in every ride view, and riders have a view of their own

- Status: accepted; Bars, its one exception among finished views, removed by 0068
- Date: 2026-12-22
- Structural: a new ride view that comes and goes with a group ride; Dial moves from the glance views (0035) to the cluster views (0037)

## Context
Eric, Dec 22, comparing his phone with the pictures he had been shown: they look "a lot different". The gauge he likes is
the Power view's, with "a long, elongated triangular shape. To give it more granular definition"; Dial had a stick needle
and one target arc. The table of riders filled the lower third of every one-screen view on a group ride; multiple riders
"I feel like that's its own view to have separate".

The same day he widened it: gauges have "the same exact shape, and the mechanics should be identical", with only the numbers
and zones differing; "deviations, I feel like, should be something that we can justify", the lab aside; and themes would be
"a clean boundary and a clean way to deviate".

## Options
- **One gauge drawing for every view** (chosen): `gaugeFan` in `src/cluster-draw.js`, given a number's zones and anchor.
- Copy the needle and zones into Dial's own drawing: quicker, and the two drift apart, which is the complaint.
- Riders only off Dial, still under Bars, Loop, Power trial and Lab: leaves the table in four places and the drawings small.

## Decision
- **The rule:** a one-screen ride view uses the shared fan (`gaugeFan`) or the shared strip (`zoneStrip`), and its charter says
  which (`gauge`), or says why it draws its own (`ownGauge`). Lab experiments are exempt. `test/acceptance/dial-riders.test.js`
  fails on a second drawing in `src/` and on a view that names neither.
- Heart rate drops its flat strip for the fan, the same as Power with five zones, and the same row of numbers under it.
- **Look apart from shape:** the gauge's colours, line weights and needle are `--gauge-*` values in one block of `cluster.css`; the
  drawing carries none. A later theme sets that block again. It may not change what a colour means. No themes are built.
- Dial is a cluster view: `src/dial-draw.js`, the coached number alone on the shared gauge, seven power zones or five heart
  rate zones, with Dial's own big clock, next-step card and two small numbers. Its scale is the whole range of zones and no
  longer zooms on the step, so the gap is said in words ("Push +8 W") and the edges asked for are named on the rail.
- Riders (`src/riders-draw.js`) comes right after Dial: a row each, share of own FTP first, on power-zone strips that line up.
  It is in the list only on a group ride, and is never the view a later ride opens on.
- The riders table is gone from every other view, Lab included. The frozen task bank keeps its text (`tools/ux-eval/group-panel.mjs`).

## Consequences
- Dial now follows the rider's target nudge, works on a ride with no plan (it was empty there) and keeps Pause and Stop
  clear when Chrome's address bar shows (its part of F-86). Loop and Bars drew the step's own band until later that day (below).
- Change the gauge once and Power, Heart rate and Dial change. The layout check walks Dial and Riders too.
- Still drawn on their own, with the reason in their charters: Bars (his signed-off sketch) and Power trial (a trial). The
  Adjust sheet's half-circle is a control you turn, not a reading, and the parts gallery's arc is not on a ride view.
- On a group ride the others are one swipe away, not on screen beside your own number: to weigh after a real group ride.

## Later the same day: Loop joins, Bars stays
Eric, on Loop: a watts bar "without the heart or the power zones" beside views that have them; "we could just leverage the
same component there". It was debt this record had allowed: Loop kept its own bar as a trial, and nothing asked about it again.
- Loop's track now holds the shared strip twice (`stripCell`, on `zoneStrip`): the coached number first, the other under it.
  What each view is asked for comes from one place (`numbersOf`), so a target the rider moved shows on Loop and Bars too.
- Bars keeps its zoomed bar. Measured across the plans on a 364 px strip, the target would shrink from about 75 px to 49 on
  VO2, 21 on sweet spot and 14 on recovery. A big target at a glance is what Bars is for, and Overview already has the strip.
