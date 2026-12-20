# Best power (`cluster.bests`)

Answers the rider's question: Am I getting stronger, and which record is in reach?

- id: cluster.bests
- level: organism
- fidelity: draft
- product line: ride
- code: src/part-clusters.js (CLUSTERS)

## Variants
- curve: Curve (default)
- share: Share of best
- table: Table

## States drawn
- on
- under
- missing

## Data it reads
- bests.curve (W): best power for each length, all time. From power-curve.js.
- bests.recent (W): best power for each length, last 6 weeks. From power-curve.js.

## Built from
```text
cluster.bests  Best power
```

## Used in
- nothing yet (a top-level piece)

## Colour tokens its CSS uses
- ink: --muted, --strong, --text
- status: --accent
- line: --edge, --rule, --track
- metric: --power
- mood: --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.bests', mockData('on'), { variant: 'curve' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
