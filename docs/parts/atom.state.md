# State word (`atom.state`)

Answers the rider's question: Am I where I should be?

- id: atom.state
- level: atom
- fidelity: standard
- product line: none (shared by every line)
- code: src/part-atoms.js (ATOMS)

## Variants
- chip: Filled chip (default)
- text: Coloured words
- dot: Dot and words

## States drawn
- none of its own: a parent passes its arguments

## Arguments (its gallery samples)
- `{"state":"on","words":"on target"}`
- `{"state":"under","words":"18 W under"}`
- `{"state":"over","words":"12 W over"}`
- `{"state":"missing","words":"no reading"}`
- `{"state":"lost","words":"no power reading"}`

## Data it reads
- none of its own (draws from what its parent passes)

## Built from
```text
atom.state  State word
```

## Used in
- [cluster.recovery-today](cluster.recovery-today.md): Recovery today
- [gauge.cadence](gauge.cadence.md): Cadence now
- [gauge.hr](gauge.hr.md): Heart rate now
- [gauge.hrv](gauge.hrv.md): HRV, 7-day average
- [gauge.kcal](gauge.kcal.md): Energy today
- [gauge.power](gauge.power.md): Power now
- [gauge.protein](gauge.protein.md): Protein today
- [gauge.push-to-live](gauge.push-to-live.md): Push to live
- [gauge.reps](gauge.reps.md): Reps this set
- [gauge.rest](gauge.rest.md): Rest
- [gauge.resting-hr](gauge.resting-hr.md): Resting heart rate, 7-day average
- [gauge.sleep](gauge.sleep.md): Sleep last night

## Colour tokens its CSS uses
- ink: --muted
- on-fill: --on-accent, --on-bright, --on-warn
- status: --bad, --ok, --warn
- line: --rule, --track
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('atom.state', {"state":"on","words":"on target"}, { variant: 'chip' }) // returns HTML
```
- draw: src/part-catalog.js (an atom takes its arguments, not ride data)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
