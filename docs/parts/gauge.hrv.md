# HRV, 7-day average (`gauge.hrv`)

Answers the rider's question: Is my body absorbing the training?

- id: gauge.hrv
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
- recovery.hrv (ms): heart-rate variability, 7-day average of overnight readings (what readiness.js judges). From readiness.js (Garmin).
- recovery.hrvNormal (ms): your usual HRV range: 60-day mean plus or minus the smallest worthwhile change. From readiness.js (Garmin).

## Built from
```text
gauge.hrv  HRV, 7-day average
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.recovery-today](cluster.recovery-today.md): Recovery today

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-recovery
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.hrv', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
