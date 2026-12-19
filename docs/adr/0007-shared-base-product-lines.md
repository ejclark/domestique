# 0007 Shared base plus product lines

- Status: proposed (pending the owner)
- Date: 2026-12-19

## Context
The owner's goals reach past the ride: build muscle, lean out, keep it fun,
with lifting at home and meal planning as overlapping needs. He left product
boundaries to us and expects several product lines.

## Decision (proposed)
One shared base: data (Garmin via intervals.icu, ADR 0004), goals, settings,
one voice and brand, and the test and ship kit. Four lines on top, each owning
its screens and tests: Ride coach, Recovery (readiness, feeds the rest),
Strength (home equipment, between-sets coach), Fuel (meals, budget, list,
delivery; every order needs the owner's yes). Sequence: Ride coach and
Recovery, then Strength, then Fuel. New lines start as their own page while
in explore (`strength.html`, not linked from the ride app, which stays
demo-safe).

## Options weighed
- Ride coach only: misses goals the owner named.
- Separate apps and repos per line: duplicates data, brand and ship kit.
- One app with no line boundaries: ownership and tests blur as it grows.

## Consequences
Data code must stay line-neutral; a line never reads another line's screens.
Whether lines ship as one app or several, and how channels and streams map
to lines, waits on the owner.
