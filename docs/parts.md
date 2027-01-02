# Parts: what more than one screen draws

Why and the shape: `docs/adr/0011-metric-parts-library.md`; why it is small: `docs/adr/0142-only-what-a-page-reaches-stays.md`.

A part is here because a screen draws it. One that no screen draws stops the release, so there is no shelf to put one on "for later".
Two levels: an atom (a number, a state word, a button with words) and a gauge (one metric, its band, its state).
A part gets data in, gives HTML out, sees only the keys it declares, draws every state with words, and writes no colour.

| Part | Where it is drawn | From |
|---|---|---|
| `gauge.hrv`, `gauge.resting-hr`, `gauge.sleep` | readiness, on the ride page | `mountReady`, src/ready-parts.js |
| `gauge.reps` | the set just logged, on the lifting page | `setCheckHtml`, src/strength/set-check.js |
| `atom.number`, `atom.state` | inside every gauge | src/part-atoms.js |
| `atom.action` | every plain button but lifting's own page | `action()` and `actionNode()`, src/kit/press/button.js |

Every part on a page carries `data-part`, `data-variant` and `data-state`: select by those, in tests and in CSS.

## Add a metric
In the same change as the screen that draws it: a gauge in src/part-gauges.js, exported by its own name, with id, title, the rider question, `reads`, and `value`, `band`, `scale` from
those keys; what fills the keys goes beside the screen. A screen imports the parts it draws by name and hands them to `draw` (src/parts.js), never an id
in a list of all of them: a list keeps every part in every page (Eric, Dec 31). Optional: `words` (what under and over mean here), `usual` (an average without a range), `say`, `show`.
Give its states to `test/parts/contract.test.js`.

## Looks he saved
A gauge has four looks. Screens show the bar; the half dial, ring and plain number are for a phone that saved one on the gallery that is gone (src/part-picks.js, read only).

## Colour jobs
Every custom property in `theme.css` is declared in `tools/parts/theme-tokens.js` with its job (one sentence: what it's for and where it must not go), its kind, and, for
a colour drawn as text or a mark, the surfaces it reads on with the contrast it needs (4.5:1 text, 3:1 mark). `npm run parts:tokens` prints them (`--text` one fact a
line, `--kind status` one kind). The test (`test/parts/tokens.test.js`) refuses an undeclared one, and a pair under its need unless it is listed as `known` with a reason.

## Everything else on the screens
The library's own checks see only its pieces. The release check also writes down what else stands on every screen its walks open (`tools/pieces/`, ADR 0135) and stops on a piece that main doesn't have. It says where, and the two ways out:
draw it with a part, or name it in `tools/pieces/on-purpose.js` with why it isn't one yet. Its first line in the log counts the kinds. For the whole list, with where each stands and how it looks:
`node tools/look/ask.mjs run tools/e2e/run.mjs --pieces --only "every lifting screen" --shots "{out}"` leaves `pieces.json`. After a change to the finder: `node tools/look/ask.mjs run tools/pieces/plants.mjs`.

## Results so far (Dec 19)
- Round 1, 4 riders, power gauge: every variant read right in every state with
  data; rank followed the state, not the variant. Shared atoms were the
  problem: 4 of 4 read the trend arrow as an order, and no-data gave no next
  step. Trend now hidden by default; live gaps carry the action; a lost
  sensor is red, named, greyed, with the fix.
- Round 2, 2 fresh riders, night and day: 6 of 6 right, no-data ease 4-5
  (was 2-4). Open: gaps count from the band edge (P-20).
