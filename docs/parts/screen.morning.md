# Morning check (`screen.morning`)

Answers the rider's question: Before training: how ready am I, and what’s in reach?

- id: screen.morning
- level: page
- fidelity: draft
- product line: recovery
- code: src/part-clusters.js (SCREENS)

## Variants
- recovery-first: Recovery first (default)
- bests-first: Bests first

## States drawn
- on
- under
- missing

## Data it reads
- bests.rides (rides): kept rides with each length's best and the day. From history.js, power-curve.js.
- bests.saved (W): all-time bests saved before rides were kept. From power-curve.js.
- recovery.hrv (ms): heart-rate variability, 7-day average of overnight readings (what readiness.js judges). From readiness.js (Garmin).
- recovery.hrvNormal (ms): your usual HRV range: 60-day mean plus or minus the smallest worthwhile change. From readiness.js (Garmin).
- recovery.restingHr (bpm): resting heart rate this morning. From readiness.js (Garmin).
- recovery.restingNormal (bpm): your normal resting heart rate range. From not built yet: readiness.js keeps a mean, not a band.
- recovery.restingUsual (bpm): your usual resting heart rate. From readiness.js: the 60-day average its resting heart rate line gives.
- recovery.sleep (h): sleep last night. From readiness.js (Garmin).
- recovery.sleepNeed (h): the sleep range you aim for. From not a setting yet: 7-9 h default.
- recovery.source (name): where the recovery numbers came from. From readiness.js.
- recovery.verdict (state and words): the day's suggestion: hard session fine, or easy ride or rest (HRV-guided rule). From readiness.js.
- time.now (ms): now, so the last 6 weeks count back from today. From the clock.

## Built from
```text
screen.morning  Morning check
├── cluster.recovery-today  Recovery today
│   ├── atom.state  State word
│   ├── gauge.hrv  HRV, 7-day average
│   │   ├── atom.state  State word
│   │   └── atom.number  Number
│   ├── gauge.resting-hr  Resting heart rate, 7-day average
│   │   ├── atom.state  State word
│   │   └── atom.number  Number
│   ├── gauge.sleep  Sleep last night
│   │   ├── atom.state  State word
│   │   └── atom.number  Number
│   └── atom.source  Source
└── cluster.power-curve  Your power curve
```

## Used in
- nothing yet (a top-level piece)

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong, --text
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --ok, --warn
- line: --edge, --rule, --track
- metric: --power
- mood: --mood-recovery, --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('screen.morning', mockData('on'), { variant: 'recovery-first' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
