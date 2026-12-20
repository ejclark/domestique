# Push to live (`gauge.push-to-live`)

Answers the rider's question: How fast does a change reach the phone?

- id: gauge.push-to-live
- level: molecule
- fidelity: draft
- product line: team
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
- ship.pushToLive (s): median push-to-live time, last 24 h. From pulse.js.
- ship.target (s): the push-to-live target. From pulse.js.

## Built from
```text
gauge.push-to-live  Push to live
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.ship](cluster.ship.md): How we ship

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.push-to-live', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
