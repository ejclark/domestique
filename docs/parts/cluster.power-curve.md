# Your power curve (`cluster.power-curve`)

Answers the rider's question: Am I getting stronger, which records are new, and which is in reach?

- id: cluster.power-curve
- level: organism
- fidelity: bespoke
- product line: ride
- code: src/part-templates.js (BESPOKE)

## Variants
- page: Drawn whole (default)

## States drawn
- on
- under
- missing

## Data it reads
- bests.rides (rides): kept rides with each length's best and the day. From history.js, power-curve.js.
- bests.saved (W): all-time bests saved before rides were kept. From power-curve.js.
- time.now (ms): now, so the last 6 weeks count back from today. From the clock.

## Built from
```text
cluster.power-curve  Your power curve
```

## Used in
- [screen.morning](screen.morning.md): Morning check

## Colour tokens its CSS uses
- ink: --muted, --strong, --text
- status: --ok
- metric: --power
- mood: --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.power-curve', mockData('on'), { variant: 'page' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
