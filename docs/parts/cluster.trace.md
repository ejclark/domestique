# Live trace (`cluster.trace`)

Answers the rider's question: Where have I been, where am I, and what is coming next?

- id: cluster.trace
- level: organism
- fidelity: bespoke
- product line: ride
- code: src/part-templates.js (BESPOKE)

## Variants
- trace: Drawn whole (default)

## States drawn
- on
- under
- over
- missing

## Data it reads
- coach.lead (power | hr): the metric the coach is steering by. From coach.js.
- live.cadence (rpm): cadence now. From sensors.js.
- live.history (samples): the last 90 s, one sample a second: watts, bpm, rpm, band. From ride-state.js.
- live.hr (bpm): heart rate now. From sensors.js.
- live.power (W): power now, 3 s average. From sensors.js.
- plan.ahead (bands): the targets coming up, by seconds from now. From trace.js bandsAhead.
- rider.ftp (W): functional threshold power. From settings, intervals.icu.
- rider.maxHr (bpm): maximum heart rate. From settings, intervals.icu.
- time.now (ms): now, so the last 6 weeks count back from today. From the clock.

## Built from
```text
cluster.trace  Live trace
```

## Used in
- nothing yet (a top-level piece)

## Colours
- Colour comes only from theme tokens, by job: `npm run parts:tokens -- --text`

## How to draw it
```js
draw('cluster.trace', mockData('on'), { variant: 'trace' }) // returns HTML
```
- draw: src/part-catalog.js; mockData: src/part-mock.js (states: on, under, over, missing)

Generated from the parts catalogue by `npm run parts:docs -- --write`; do not edit by hand.
