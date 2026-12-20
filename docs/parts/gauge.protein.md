# Protein today (`gauge.protein`)

Answers the rider's question: Am I eating enough protein to build muscle?

- id: gauge.protein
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
- fuel.protein (g): protein eaten today. From meal log.
- fuel.proteinTarget (g): the protein range for today. From meal plan.

## Built from
```text
gauge.protein  Protein today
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
draw('gauge.protein', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
