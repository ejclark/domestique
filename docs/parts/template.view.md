# Your view (`template.view`)

Answers the rider's question: What do I want to see, my way?

- id: template.view
- level: template
- fidelity: draft
- product line: base
- code: src/part-templates.js (TEMPLATES)

## Variants
- hero: One big, then pairs (default)
- stack: Stack, full width
- bento: Bento: tall, two small, wide
- grid: Grid of tiles

## Sizes per layout
- hero: wide, small, small, wide
- bento: small, small, small, wide
- stack: wide, wide, wide, wide
- grid: small, small, small, small

## States drawn
- on
- under
- over
- missing

## Data it reads
- live.cadence (rpm): cadence now. From sensors.js.
- live.hr (bpm): heart rate now. From sensors.js.
- live.hrTrend (bpm): change in heart rate over the last 30 s. From sensors.js.
- live.power (W): power now, 3 s average. From sensors.js.
- live.powerTrend (W): change in power over the last 10 s. From sensors.js.
- recovery.hrv (ms): heart-rate variability, 7-day average of overnight readings (what readiness.js judges). From readiness.js (Garmin).
- recovery.hrvNormal (ms): your usual HRV range: 60-day mean plus or minus the smallest worthwhile change. From readiness.js (Garmin).
- recovery.restingHr (bpm): resting heart rate this morning. From readiness.js (Garmin).
- recovery.restingNormal (bpm): your normal resting heart rate range. From not built yet: readiness.js keeps a mean, not a band.
- recovery.restingUsual (bpm): your usual resting heart rate. From readiness.js: the 60-day average its resting heart rate line gives.
- recovery.sleep (h): sleep last night. From readiness.js (Garmin).
- recovery.sleepNeed (h): the sleep range you aim for. From not a setting yet: 7-9 h default.
- recovery.source (name): where the recovery numbers came from. From readiness.js.
- recovery.verdict (state and words): the day's suggestion: hard session fine, or easy ride or rest (HRV-guided rule). From readiness.js.
- rider.ftp (W): functional threshold power. From settings, intervals.icu.
- rider.maxHr (bpm): maximum heart rate. From settings, intervals.icu.
- target.cadence (rpm): the cadence band the step asks for. From workout.js.
- target.hr (bpm): the heart-rate band the coach asks for now. From coach.js.
- target.power (W): the power band the coach asks for now. From coach.js.

## Built from
```text
template.view  Your view
├── gauge.power  Power now
│   ├── atom.state  State word
│   ├── atom.number  Number
│   └── atom.trend  Trend
├── gauge.hr  Heart rate now
│   ├── atom.state  State word
│   ├── atom.number  Number
│   └── atom.trend  Trend
├── gauge.cadence  Cadence now
│   ├── atom.state  State word
│   └── atom.number  Number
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
└── gauge.sleep  Sleep last night
    ├── atom.state  State word
    └── atom.number  Number
```

## Used in
- nothing yet (a top-level piece)

## Colour tokens its CSS uses
- surface: --panel-solid
- ink: --muted, --strong
- on-fill: --on-accent, --on-bright, --on-warn
- status: --accent, --bad, --ok, --warn
- line: --edge, --rule, --track
- metric: --cadence, --hr, --power
- mood: --mood-recovery, --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('template.view', mockData('on'), { variant: 'hero' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
