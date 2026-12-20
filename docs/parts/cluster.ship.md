# How we ship (`cluster.ship`)

Answers the rider's question: Is the team shipping fast and safely?

- id: cluster.ship
- level: organism
- fidelity: draft
- product line: team
- code: src/part-clusters.js (CLUSTERS)

## Variants
- tiles: Tiles (default)
- stack: Gauge only

## States drawn
- on
- under
- over
- missing

## Data it reads
- ship.perHour (changes/h): changes that went live in the last hour. From pulse.js.
- ship.pushToLive (s): median push-to-live time, last 24 h. From pulse.js.
- ship.redMin (min): minutes main was red, last 24 h. From pulse.js.
- ship.reverts (reverts): auto-reverts that put the last green build back, last 24 h. From pulse.js.
- ship.target (s): the push-to-live target. From pulse.js.

## Built from
```text
cluster.ship  How we ship
└── gauge.push-to-live  Push to live
    ├── atom.state  State word
    └── atom.number  Number
```

## Used in
- [screen.team](screen.team.md): Team pulse

## Colours
- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.ship', mockData('on'), { variant: 'tiles' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
