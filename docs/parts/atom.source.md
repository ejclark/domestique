# Source (`atom.source`)

Answers the rider's question: Where did this number come from?

- id: atom.source
- level: atom
- fidelity: standard
- product line: none (shared by every line)
- code: src/part-atoms.js (ATOMS)

## Variants
- tag: Tag (default)
- line: Footnote

## States drawn
- none of its own: a parent passes its arguments

## Arguments (its gallery samples)
- `{"name":"Garmin"}`
- `{"name":"intervals.icu"}`
- `{"name":null}`

## Data it reads
- none of its own (draws from what its parent passes)

## Built from
```text
atom.source  Source
```

## Used in
- [cluster.recovery-today](cluster.recovery-today.md): Recovery today

## Colour tokens its CSS uses
- ink: --muted
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('atom.source', {"name":"Garmin"}, { variant: 'tag' }) // returns HTML
```
- draw: src/part-catalog.js (an atom takes its arguments, not ride data)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
