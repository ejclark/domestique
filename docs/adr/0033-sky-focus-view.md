# 0033 Focus draws as a sky (sketch D3)

- Status: accepted
- Date: 2026-12-21

## Context
Eric picked sketch D3, "sun over the band", from the 12-sketch round (ADR 0032). The power-only deprivation test ranked what a
glance needs: time left, then the target or the instruction; what's next leads in rests. The anchor test found the big number
should be the coached metric (power for intervals, heart rate for zone 2).

## Decision
- `src/sky-view.js` (pure model + SVG, a surface in app.js) draws Focus while a plan step is live and its coached sensor reads:
  your number as a sun over the cyan target band, on one fixed scale per ride, with time left and the band-edge instruction
  fixed at the top. `sky.css` hides the old Focus panels then; with no plan, a finished plan or a lost sensor the old Focus returns.
- The plan card shows in Focus only while a fork (pivot) is up.

## Consequences
- Blind round (3 riders, sky-r1): all preferred the sky; want 6-7 vs 3-4 for the old Focus.
- Next: views as a generic, extensible set with "focus" (fits one screen) as a setting of any view (Eric, Dec 21);
  the velodrome (B2) as a pilot view.
