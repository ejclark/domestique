# Ride: live (`screen.ride`)

Answers the rider's question: Mid-ride, at a glance: am I doing what was asked?

- id: screen.ride
- level: page
- fidelity: draft
- product line: ride
- code: src/part-clusters.js (SCREENS)

## Variants
- focus: Effort only (default)
- full: With time in target

## States drawn
- on
- under
- over
- missing

## Data it reads
- coach.lead (power | hr): the metric the coach is steering by. From coach.js.
- live.cadence (rpm): cadence now. From sensors.js.
- live.hr (bpm): heart rate now. From sensors.js.
- live.hrTrend (bpm): change in heart rate over the last 30 s. From sensors.js.
- live.power (W): power now, 3 s average. From sensors.js.
- live.powerTrend (W): change in power over the last 10 s. From sensors.js.
- ride.inBand (%): share of this ride inside the target band. From metrics.js.
- rider.ftp (W): functional threshold power. From settings, intervals.icu.
- rider.maxHr (bpm): maximum heart rate. From settings, intervals.icu.
- target.cadence (rpm): the cadence band the step asks for. From workout.js.
- target.hr (bpm): the heart-rate band the coach asks for now. From coach.js.
- target.power (W): the power band the coach asks for now. From coach.js.

## Built from
```text
screen.ride  Ride: live
└── cluster.effort-now  Effort right now
    ├── gauge.power  Power now
    │   ├── atom.state  State word
    │   ├── atom.number  Number
    │   └── atom.trend  Trend
    ├── gauge.hr  Heart rate now
    │   ├── atom.state  State word
    │   ├── atom.number  Number
    │   └── atom.trend  Trend
    └── gauge.cadence  Cadence now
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
- line: --edge, --track
- metric: --cadence, --hr, --power
- mood: --mood-ride
- Jobs and contrast pairs: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('screen.ride', mockData('on'), { variant: 'focus' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
