# Team pulse (`screen.team`)

Answers the rider's question: How is the build going, as one glance?

- id: screen.team
- level: page
- fidelity: draft
- product line: team
- code: src/part-clusters.js (SCREENS)

## Variants
- pulse: Pulse (default)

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
screen.team  Team pulse
└── cluster.ship  How we ship
    └── gauge.push-to-live  Push to live
        ├── atom.state  State word
        └── atom.number  Number
```

## Used in
- nothing yet (a top-level piece)

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('screen.team', mockData('on'), { variant: 'pulse' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
