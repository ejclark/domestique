# Trend (`atom.trend`)

Answers the rider's question: Which way is it going?

- id: atom.trend
- level: atom
- fidelity: standard
- product line: none (shared by every line)
- code: src/part-atoms.js (ATOMS)

## Variants
- none: Hidden (default)
- arrow: Arrow and amount
- words: Words

## States drawn
- none of its own: a parent passes its arguments

## Arguments (its gallery samples)
- `{"delta":14,"unit":"W","over":"10 s"}`
- `{"delta":-6,"unit":"bpm","over":"30 s"}`
- `{"delta":0,"unit":"W","over":"10 s"}`
- `{"delta":null,"unit":"W","over":"10 s"}`

## Data it reads
- none of its own (draws from what its parent passes)

## Built from
```text
atom.trend  Trend
```

## Used in
- [gauge.hr](gauge.hr.md): Heart rate now
- [gauge.power](gauge.power.md): Power now

## Colour tokens its CSS uses
- ink: --muted
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('atom.trend', {"delta":14,"unit":"W","over":"10 s"}, { variant: 'none' }) // returns HTML
```
- draw: src/part-catalog.js (an atom takes its arguments, not ride data)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
