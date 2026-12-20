# Heart rate now (`gauge.hr`)

Answers the rider's question: Is my heart rate where the coach wants it?

- id: gauge.hr
- level: molecule
- fidelity: standard
- product line: ride
- code: src/part-gauges.js (GAUGES)

## Variants
- bar: Bar with band (default)
- arc: Half dial
- ring: Ring
- number: Number only
- ladder: Zone ladder

## States drawn
- on
- under
- over
- missing

## Data it reads
- live.hr (bpm): heart rate now. From sensors.js.
- live.hrTrend (bpm): change in heart rate over the last 30 s. From sensors.js.
- rider.maxHr (bpm): maximum heart rate. From settings, intervals.icu.
- target.hr (bpm): the heart-rate band the coach asks for now. From coach.js.

## Built from
```text
gauge.hr  Heart rate now
├── atom.state  State word
├── atom.number  Number
└── atom.trend  Trend
```

## Used in
- [cluster.effort-now](cluster.effort-now.md): Effort right now
- [template.view](template.view.md): Your view

## Colours
- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.hr', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
