# 0093 A whole first lift is lived by made-up lifters, and their record is checked by arithmetic

- Status: accepted, in draft
- Date: 2026-12-25
- Structural: test method (a rehearsal of the whole workout), and what the laptop keeps on its disk
- Extends: 0052 (pilot rehearsal), 0075 (lifting from the laptop), 0083 (critics)

## Context
The pilot rehearsal has one lifter who does what he is told, and the chaos runner has no page. Between them nobody noticed that stopping at 3 of 10
reps was saved as 10, that a corrected number was dropped, or that a side change was silent.

## Decision
- `tools/rehearse/first-lift.mjs`: thirteen made-up lifters live the whole easy day on the page the laptop serves, at a TV's size, touching nothing after Start.
  Each has a body (seconds to get in, a pace, reps really done) and one ordinary habit. What they did is set beside what was saved: a difference is a fault, no reader needed.
- Clarity goes to fresh readers, each with one sense: the TV, the ears alone, or the hands and the gear. They found ten different things and agreed on three.
- Not in the gate: four minutes for all. Run it on every joined version before a release that touches the workout.
- What the lifter said in a workout is copied to the laptop's disk beside the lift ("said …"), so notes reach the builder with nothing to copy. The copy also no longer
  misses a lift that is saved while an earlier copy is on its way.

## Options weighed
- More chaos seeds: finds rules broken, never a missing word or a wait. Both are kept.
- One reader for everything: cheaper, and it missed the side change's silence that the ears reader put near the top.

## Consequences
- A pretend microphone hears every word right: a loud room, an accent and Chrome's own mistakes are still the real lift's to show.
