# This set (`cluster.strength-set`)

Answers the rider's question: What am I lifting, and when do I go again?

- id: cluster.strength-set
- level: organism
- fidelity: draft
- product line: strength
- code: src/part-clusters.js (CLUSTERS)

## Variants
- hero: Lift big (default)
- stack: Full rows

## States drawn
- on
- under
- over
- missing

## Data it reads
- strength.lift (name): the lift in progress. From strength plan.
- strength.load (lb): weight on the bar or each dumbbell. From strength plan.
- strength.repTarget (reps): the rep range for this set. From strength plan.
- strength.reps (reps): reps done this set. From strength plan.
- strength.restLeft (s): rest left before the next set. From strength plan.
- strength.restTarget (s): the rest window for this lift. From strength plan.
- strength.set (set): which set of how many, as [n, of]. From strength plan.

## Built from
```text
cluster.strength-set  This set
├── gauge.reps  Reps this set
│   ├── atom.state  State word
│   └── atom.number  Number
└── gauge.rest  Rest
    ├── atom.state  State word
    └── atom.number  Number
```

## Used in
- [screen.lift](screen.lift.md): Lift: between sets

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong, --text
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-strength
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.strength-set', mockData('on'), { variant: 'hero' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
