# Energy today (`gauge.kcal`)

Answers the rider's question: Am I eating for the goal (build or lean out)?

- id: gauge.kcal
- level: molecule
- fidelity: draft
- product line: fuel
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
- fuel.kcal (kcal): energy eaten today. From meal log.
- fuel.kcalTarget (kcal): the energy range for today. From meal plan.

## Built from
```text
gauge.kcal  Energy today
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.fuel-today](cluster.fuel-today.md): Fuel today

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-fuel
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.kcal', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
