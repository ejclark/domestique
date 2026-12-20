# Fuel today (`cluster.fuel-today`)

Answers the rider's question: Am I eating for today’s goal?

- id: cluster.fuel-today
- level: organism
- fidelity: draft
- product line: fuel
- code: src/part-clusters.js (CLUSTERS)

## Variants
- tiles: Tiles (default)
- stack: Full rows

## States drawn
- on
- under
- over
- missing

## Data it reads
- fuel.kcal (kcal): energy eaten today. From meal log.
- fuel.kcalTarget (kcal): the energy range for today. From meal plan.
- fuel.protein (g): protein eaten today. From meal log.
- fuel.proteinTarget (g): the protein range for today. From meal plan.

## Built from
```text
cluster.fuel-today  Fuel today
├── gauge.protein  Protein today
│   ├── atom.state  State word
│   └── atom.number  Number
└── gauge.kcal  Energy today
    ├── atom.state  State word
    └── atom.number  Number
```

## Used in
- [screen.lift](screen.lift.md): Lift: between sets

## Colours
- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.fuel-today', mockData('on'), { variant: 'tiles' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
