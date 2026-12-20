# Number (`atom.number`)

Answers the rider's question: How much, and in what unit?

- id: atom.number
- level: atom
- fidelity: standard
- product line: none (shared by every line)
- code: src/part-atoms.js (ATOMS)

## Variants
- inline: Unit beside (default)
- stacked: Unit under

## States drawn
- none of its own: a parent passes its arguments

## Arguments (its gallery samples)
- `{"value":192,"unit":"W","m":"power"}`
- `{"value":148,"unit":"bpm","m":"hr"}`
- `{"value":7.4,"unit":"h","m":"plain"}`
- `{"value":null,"unit":"W","m":"power"}`

## Data it reads
- none of its own (draws from what its parent passes)

## Built from
```text
atom.number  Number
```

## Used in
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
- ink: --muted, --strong
- metric: --hr, --power
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('atom.number', {"value":192,"unit":"W","m":"power"}, { variant: 'inline' }) // returns HTML
```
- draw: src/part-catalog.js (an atom takes its arguments, not ride data)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
