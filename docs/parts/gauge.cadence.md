# Cadence now (`gauge.cadence`)

Answers the rider's question: Am I pedalling at the speed the step asks for?

- id: gauge.cadence
- level: molecule
- fidelity: standard
- product line: ride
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
- live.cadence (rpm): cadence now. From sensors.js.
- target.cadence (rpm): the cadence band the step asks for. From workout.js.

## Built from
```text
gauge.cadence  Cadence now
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.effort-now](cluster.effort-now.md): Effort right now
- [template.view](template.view.md): Your view

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --bad, --ok, --warn
- line: --edge, --track
- metric: --cadence
- mood: --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.cadence', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
