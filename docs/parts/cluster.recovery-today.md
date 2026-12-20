# Recovery today (`cluster.recovery-today`)

Answers the rider's question: Is my body ready for a hard day?

- id: cluster.recovery-today
- level: organism
- fidelity: draft
- product line: recovery
- code: src/part-clusters.js (CLUSTERS)

## Variants
- tiles: Tiles (default)
- stack: Full rows

## States drawn
- on
- under
- over
- missing

## Data it reads
- recovery.hrv (ms): heart-rate variability, 7-day average of overnight readings (what readiness.js judges). From readiness.js (Garmin).
- recovery.hrvNormal (ms): your usual HRV range: 60-day mean plus or minus the smallest worthwhile change. From readiness.js (Garmin).
- recovery.restingHr (bpm): resting heart rate this morning. From readiness.js (Garmin).
- recovery.restingNormal (bpm): your normal resting heart rate range. From not built yet: readiness.js keeps a mean, not a band.
- recovery.restingUsual (bpm): your usual resting heart rate. From readiness.js: the 60-day average its resting heart rate line gives.
- recovery.sleep (h): sleep last night. From readiness.js (Garmin).
- recovery.sleepNeed (h): the sleep range you aim for. From not a setting yet: 7-9 h default.
- recovery.source (name): where the recovery numbers came from. From readiness.js.
- recovery.verdict (state and words): the day's suggestion: hard session fine, or easy ride or rest (HRV-guided rule). From readiness.js.

## Built from
```text
cluster.recovery-today  Recovery today
├── atom.state  State word
├── gauge.hrv  HRV, 7-day average
│   ├── atom.state  State word
│   └── atom.number  Number
├── gauge.resting-hr  Resting heart rate, 7-day average
│   ├── atom.state  State word
│   └── atom.number  Number
├── gauge.sleep  Sleep last night
│   ├── atom.state  State word
│   └── atom.number  Number
└── atom.source  Source
```

## Used in
- [screen.morning](screen.morning.md): Morning check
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
draw('cluster.recovery-today', mockData('on'), { variant: 'tiles' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
