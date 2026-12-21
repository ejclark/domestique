# 0032 Sketch-first design and the deprivation test

- Status: accepted
- Date: 2026-12-21

## Context
Focus designs kept thrashing inside the component kit; variants moved the same boxes around (Eric, Dec 21: "it feels like
there's a better design but just out of reach"). Separately, nothing measured which signals a glance screen needs and in what order.

## Decision
- New screens or redesigns start with a sketch round: freeform SVG art from many starting metaphors, same scenario data,
  shown to the owner unscored, then judged blind and checked by a held-out round (new questions, new personas).
- What a ride screen shows is ranked by the deprivation test (`tools/ux-eval/deprive.mjs`, docs/deprivation-test.md):
  power only, then riders add signals one at a time; Borda rank plus the glance cut sets the hierarchy.

## Consequences
- Round cost: 4 sketch agents + 4 blind + 2 held-out + 2 deprivation panels (~2.5M tokens round 1); scale width to usage.
- The scenario in deprive.mjs is fixed data; changing it changes every later comparison, so change it on purpose.
