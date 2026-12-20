# Reps this set (`gauge.reps`)

Answers the rider's question: Did this set land in the rep range?

- id: gauge.reps
- level: molecule
- fidelity: draft
- product line: strength
- code: src/part-gauges.js (GAUGES)

## Variants
- bar: Bar with band (default)
- arc: Half dial
- ring: Ring
- number: Number only

## States drawn
- on
- under
- over
- missing

## Data it reads
- strength.repTarget (reps): the rep range for this set. From strength plan.
- strength.reps (reps): reps done this set. From strength plan.

## Built from
```text
gauge.reps  Reps this set
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.strength-set](cluster.strength-set.md): This set

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-strength
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.reps', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
