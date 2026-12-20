# Power now (`gauge.power`)

Answers the rider's question: Am I making the power the coach asks for?

- id: gauge.power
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
- live.power (W): power now, 3 s average. From sensors.js.
- live.powerTrend (W): change in power over the last 10 s. From sensors.js.
- rider.ftp (W): functional threshold power. From settings, intervals.icu.
- target.power (W): the power band the coach asks for now. From coach.js.

## Built from
```text
gauge.power  Power now
├── atom.state  State word
├── atom.number  Number
└── atom.trend  Trend
```

## Used in
- [cluster.effort-now](cluster.effort-now.md): Effort right now
- [template.view](template.view.md): Your view

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong, --text
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --bad, --ok, --warn
- line: --edge, --track
- zone: --z1, --z2, --z3, --z4, --z5, --z6, --z7
- zone-ink: --z1-ink, --z2-ink, --z3-ink, --z4-ink, --z5-ink, --z6-ink, --z7-ink
- metric: --power
- mood: --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.power', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
