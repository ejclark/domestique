# Parts: metric displays as LEGO pieces

Why and the shape: `docs/adr/0011-metric-parts-library.md`. Gallery: `parts.html`.

Levels (atomic design): atom → molecule (a gauge) → organism (a subsystem,
from gauges or drawn whole) → template (open spaces) → page (curated, or the
rider's own view). The contract is enforced (data, states, words, tokens);
the shape is not. Fidelity: draft → standard (blind-tested) → bespoke.

## For agents: the catalogue as data

`npm run parts:catalog` prints every piece as JSON: level, fidelity, question, variants, states and each key it reads with that key's meaning. It comes from the same code as the gallery, so it can't drift. `--level molecule` narrows it; `--picks '<copied picks line>'` adds which variant each piece draws for that rider. Every part on a page also carries `data-part` and `data-state`, so an agent can read a screen as well as a person can.

One piece at a time: `npm run parts:docs -- gauge.power` prints that piece's page (its question, variants and default, states, each key it reads with its meaning, Built from / Used in, how to draw it, which file defines it); `-- --list` prints every piece in one line each. Printed from the catalogue, never written to disk, so a catalogue change needs no extra step. `llms.txt` at the repo root is a short static index for outside AI tools.

## Registry (shadcn format)

`npm run parts:registry` prints the parts and theme as a registry in shadcn/ui's open format (adopted directly, with credit: its registry schema, MIT), so its CLI, its MCP server or any agent that reads that format can list and install them. Two items: `domestique-theme` (theme.css and src/tokens.js; `cssVars` mirrors theme.css with day as `light`, night as `dark`) and `domestique-parts-core` (exactly the files `src/part-catalog.js` imports, plus parts.css, each with an explicit target so it installs into any project). Gauges are specs in one file, so there is no item per gauge. Items inline every file's content, so `r/` is generated, never committed (it is in `.gitignore`): `npm run parts:registry -- --write` (or `--out <dir>`) writes `r/registry.json` and `r/<name>.json`, `--check` says whether a folder is in step. `test/parts/registry.test.js` checks it in memory, including installing the parts into an empty folder and drawing a gauge. Serving `r/` on the site is a later step.

## Colour jobs

Every custom property in `theme.css` is declared in `src/tokens.js` with its
job (one sentence: what it's for and where it must not go), its kind, and, for
a colour drawn as text or a mark, the surfaces it reads on with the contrast
it needs (4.5:1 text, 3:1 mark). Inks made for a fill are pairs with that fill
(`--on-warn` on `--warn`, `--on-bright` on the zone fills). `npm run
parts:tokens` prints them as JSON (`--text` for one fact per line, `--kind
status` for one kind); the gallery's Colour jobs section shows the same list
(`parts.html?colours&theme=day`). Add a token: declare its job and pairs in
`src/tokens.js`; the test (`test/parts/tokens.test.js`) refuses an undeclared
one, and a pair under its need unless it is listed as `known` with a reason.

## Health

Every piece in every variant and mock state (atoms: each sample) is one cell, checked from its drawing alone (`src/part-health.js`): it draws without an error, shows something, its root names its part and variant (a gauge also its state), every state it shows is in words, it writes no colour value, and it reads only the data it declares. A cell is ok, warn (a naming slip) or fail, with the reason in words. The gallery's Health section shows the grid (`parts.html?health`, filled after first paint, hidden with `?bare`; tap a cell for each check); `npm run parts:health` prints one cell a line, `--json` the same rows, `--id <piece>` one piece, and exits 1 on any fail. Contrast is per colour token in Colour jobs; no piece declares a text size yet, so text fit isn't checked; the checks read HTML, so night and day give the same cells. Absorbed from shadcn/ui's registry health scores and pinned-state pages (the mechanic only).

## What a piece is built from

`npm run parts:catalog -- --tree screen.ride` prints a piece and everything it draws, one piece a line; with no id, every page and template. Each catalogue record also has `uses` (in draw order) and `usedIn`. Found by drawing every variant in every mock state (`src/part-tree.js`), never declared, so it can't drift; the gallery shows the same as Built from / Used in links. A cluster that draws a gauge missing from its `slots` fails `test/parts/tree.test.js`. Atoms carry `data-part` too, so a drawn screen names every part down to the number.

## Build a view
In the gallery: choose a layout, pick a part for each space (any molecule or
organism, grouped by product line), Save view. Views travel in the copied
line with the picks (`parts-picks v2 {"picks":…,"views":…}`).

## Add a bespoke organism
A piece with one variant that draws the whole picture (see `cluster.trace`
in `src/part-templates.js`), `fidelity: 'bespoke'`, its full `reads` list,
and every mock state. No slots required.

## Done, one mark for every page
Finished looks the same everywhere: a check with a stencil's cut, on a lift's picture (class `done-pic`) and beside words
(`src/done-mark.js`). The word DONE, as if sprayed through that stencil, stands once and big, when a whole workout is done; a workout
ended early, or with lifts skipped, has no word. The shapes are the brand's, `--done-mark` and `--done-word` in `theme.css`: change
them there and every page follows. A page never writes a check of its own for it (`test/acceptance/done-mark.test.js`). On target,
picked and "heard you" are other things and keep their own signs.
Why (Dec 27): simulated readers found the word clearest on a picture, but the owner saw what they were never shown, eight on one page:
far too heavy for what a font adds. Judge a sign at the most times it can stand on a page. A plain round check read as "selected" or as
something to press; a chalk tally as a pause button at two sets.

## Add a metric
Add a spec to `SPECS` in `src/part-gauges.js`: id, title, the rider question,
`reads` (keys from `DATA` in `src/parts.js`; add a key there first, with its
unit, meaning, producing module and product line), and `value`, `band`,
`scale` from those keys. Optional: `words` (what under/over mean here),
`act` (live gaps: "push"), `lost` (live sensor: what and the fix), `focus`
(zoom to the band), `zones` (adds the zone ladder). It gets every gauge
variant and shows in the gallery. `npm test` checks it reads exactly what it
declares, renders in every state with words, and writes no colour.

## Add a variant
A new function beside `bar`/`arc` in `src/part-gauges.js` (every metric gets
it), or a new entry under a cluster's or atom's `variants`. Clusters draw
children only through `ctx.slot`, atoms through `ctx.atom`, so a pick at any
level shows everywhere.

## Crystallise a winner
The owner taps Pick, copies the line (`parts-picks v1 {...}`) and pastes it.
Set that piece's `default` to the picked variant; stored picks that match a
default fold away by themselves (`src/part-picks.js`).

## Pictures and blind riders
`node tools/parts/shoot.mjs <dir> name:only=gauge.power&states=under&bare&variants=arc:560:412`
(needs Chrome; set `CHROME=`). Give images to riders under opaque names: a
file called `arc-over.png` tells them the answer.

## Results so far (Dec 19)
- Round 1, 4 riders, power gauge: every variant read right in every state with
  data; rank followed the state, not the variant. Shared atoms were the
  problem: 4 of 4 read the trend arrow as an order, and no-data gave no next
  step. Trend now hidden by default; live gaps carry the action; a lost
  sensor is red, named, greyed, with the fix.
- Round 2, 2 fresh riders, night and day: 6 of 6 right, no-data ease 4-5
  (was 2-4). Open: gaps count from the band edge (P-20).
