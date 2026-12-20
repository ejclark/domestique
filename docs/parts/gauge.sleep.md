# Sleep last night (`gauge.sleep`)

Answers the rider's question: Did I sleep enough?

- id: gauge.sleep
- level: molecule
- fidelity: draft
- product line: recovery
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
- recovery.sleep (h): sleep last night. From readiness.js (Garmin).
- recovery.sleepNeed (h): the sleep range you aim for. From not a setting yet: 7-9 h default.

## Built from
```text
gauge.sleep  Sleep last night
├── atom.state  State word
└── atom.number  Number
```

## Used in
- [cluster.recovery-today](cluster.recovery-today.md): Recovery today
- [template.view](template.view.md): Your view

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- mood: --mood-recovery
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('gauge.sleep', mockData('on'), { variant: 'bar' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
