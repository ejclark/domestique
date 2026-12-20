# Resting heart rate, 7-day average (`gauge.resting-hr`)

Answers the rider's question: Is my resting heart rate normal this week?

- id: gauge.resting-hr
- level: molecule
- fidelity: draft
- product line: recovery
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
- recovery.restingHr (bpm): resting heart rate this morning. From readiness.js (Garmin).
- recovery.restingNormal (bpm): your normal resting heart rate range. From not built yet: readiness.js keeps a mean, not a band.
- recovery.restingUsual (bpm): your usual resting heart rate. From readiness.js: the 60-day average its resting heart rate line gives.

## Built from
```text
gauge.resting-hr  Resting heart rate, 7-day average
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.recovery-today](cluster.recovery-today.md): Recovery today

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-bright
- status: --accent
- line: --edge, --rule, --track
- mood: --mood-recovery
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.resting-hr', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
