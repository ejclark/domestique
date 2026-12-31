# 0011 Metric displays as a parts library: atoms, gauges, clusters, screens

- Status: accepted; the levels above a gauge, the gallery, fidelity and DATA were taken out by 0142
- Date: 2026-12-19

## Context
The owner (Dec 19) asked for metrics and gauge clusters organised like a
component library and atomic design: pieces tied to the data of the
subsystem they show, variants he can compare and crystallise, preferences
swapped like LEGO, and faster iteration with fewer side effects. Today each
display is its own module drawing straight into shared files (`index.html`,
`src/app.js`, `styles.css` are the conflict hotspots, ADR 0006), so a
change to one display can move another and two builders collide.

## Decision
- The system enforces the contract, not the shape (owner, Dec 19: a library
  "can also become a restriction on higher fidelity design"). Every piece:
  declared data, every state drawn, words beside every mark, theme colours.
  Layout and fidelity stay free; a curated screen is never forced into slots.
- Atomic design's five levels in `src/parts.js`: atom (a mark from
  arguments), molecule (a gauge: one metric, band, state), organism (one
  subsystem, from gauges through slots or drawn whole, like the live trace),
  template (a layout with open spaces taking any molecule or organism),
  page (curated screens, and the rider's own views: a template filled).
  Catalog: `src/part-catalog.js`; levels in `src/part-atoms.js`,
  `src/part-gauges.js`, `src/part-clusters.js`, `src/part-templates.js`.
- Each piece carries a fidelity: draft (from the library, unproven),
  standard (blind-tested), bespoke (hand-designed for a curated screen).
  Pieces start draft and are promoted when they earn a place.
- Every piece declares the data keys it reads from one vocabulary (`DATA`:
  unit, meaning, producing module, product line). It is rendered through
  `view()`, which hands it only those keys; `test/parts/contract.test.js`
  proves each piece reads exactly what it declares.
- Pieces are pure (data in, HTML string out) and write no colour; colour
  jobs live in `parts.css` on theme tokens.
- A piece has variants and one crystallised `default`. The rider's picks
  and views (`src/part-picks.js`, on the phone, copied out as one line)
  choose a variant per piece and fill templates; a pick shows everywhere.
- `parts.html` is the gallery: every piece, its variants side by side, in
  four mock states (`src/part-mock.js`, invented numbers only, ADR 0003).
  `tools/parts/shoot.mjs` takes phone screenshots of it for the owner and
  for blind riders.
- New gauges are a spec in `SPECS`, not new drawing code. Live screens move
  onto parts one at a time, by the stream that owns each screen.

## Options weighed
- A framework's component system: breaks ADR 0008 (no build, no deps).
- Web components: shadow DOM fights the shared theme tokens and the fake-DOM tests.
- Keep per-module displays and only add a gallery: no data contract, no swap.

## Consequences
A display change is local and tested in isolation; a redesign or a
promotion to bespoke swaps one piece without touching its callers; screens assemble from
pieces instead of edits to hotspot files; the owner judges pictures of
variants, and winners become defaults in code. Costs: two ways to draw a
metric until live screens migrate; the DATA vocabulary must be kept in step
with the modules that produce it.
