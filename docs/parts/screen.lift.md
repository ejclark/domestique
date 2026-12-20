# Lift: between sets (`screen.lift`)

Answers the rider's question: Between sets: did that count, and when do I go?

- id: screen.lift
- level: page
- fidelity: draft
- product line: strength
- code: src/part-clusters.js (SCREENS)

## Variants
- set-only: Set only (default)
- with-fuel: Set and fuel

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
- strength.lift (name): the lift in progress. From strength plan.
- strength.load (lb): weight on the bar or each dumbbell. From strength plan.
- strength.repTarget (reps): the rep range for this set. From strength plan.
- strength.reps (reps): reps done this set. From strength plan.
- strength.restLeft (s): rest left before the next set. From strength plan.
- strength.restTarget (s): the rest window for this lift. From strength plan.
- strength.set (set): which set of how many, as [n, of]. From strength plan.

## Built from
```text
screen.lift  Lift: between sets
├── cluster.strength-set  This set
│   ├── gauge.reps  Reps this set
│   │   ├── atom.state  State word
│   │   └── atom.number  Number
│   └── gauge.rest  Rest
│       ├── atom.state  State word
│       └── atom.number  Number
└── cluster.fuel-today  Fuel today
    ├── gauge.protein  Protein today
    │   ├── atom.state  State word
    │   └── atom.number  Number
    └── gauge.kcal  Energy today
        ├── atom.state  State word
        └── atom.number  Number
```

## Used in
- nothing yet (a top-level piece)

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong, --text
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-fuel, --mood-strength
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('screen.lift', mockData('on'), { variant: 'set-only' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
