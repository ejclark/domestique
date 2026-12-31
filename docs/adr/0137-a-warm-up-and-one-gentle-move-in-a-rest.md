# 0137 A warm-up, and one gentle move in the rests that have room

- Status: accepted
- Date: 2026-12-31

## Context
The rests of a workout are long and empty, and a workout begins cold. The studies on both are sober: a stretch builds no muscle and no strength, one that is held long takes reps from the muscle it
pulls, and the light sets of the first lift already warm it up. So there is only one case for either, that the hour flows better, and it may not cost the lifting anything.

## Decision
- **A gentle move has a rest only when the rest has room** (`src/strength/between.js`): breathe first (45 s after a big leg lift, 30 s after another big one, 20 s after a small one), one move of at
  most 20 s, then at least 20 s to get in. It never makes a rest longer.
- **Never for a muscle with a set to come**, helpers counted; so hips and ankles on an upper-body day, the upper back on a leg day. Never before a lift's last set, at a change of lift, after a set
  that came short, for a part that hurts, or while the coach or a clip has the rest.
- **Two skips and it isn't offered again that day.** "Skip" by voice or by tap ends the move, not the rest.
- **It looks like a lift, because it is taught like one** (ADR 0141): the same man in the same place eases in, the one mistake shows, then the camera closes in and the muscle that is pulled lights
  up (`src/lifter3d/moves`, `glow.js`). The second time in a workout there is no mistake. No screen of its own, one line of words.
- **The light on the muscle is violet, and only here.** An exception to ADR 0096 (he keeps one skin on a lift): red and green stay the colors of form.
- **The warm-up is the first step after Start** (`src/strength/warm-up.js`), in the shape of the question before it: "Go" and "Skip" of one size, two minutes, and out at any moment. It is made of
  arm swings and of lifts whose row in `library.js` says that they are easy enough (`easy`). A switch in the plan's settings turns it off for good.
- **The report says what was done**: the warm-up, each move with the sets around it, and whether the set after it came short. That is how we find out whether it costs anything.

## Options weighed
- A stretching screen of its own: a second thing to learn, and he would leave the workout for it.
- A move in every rest: takes reps from what is still to be lifted, and there is no time in a short one.
- The rest a little longer for it: then it is a longer workout, which nobody asked for.

## Consequences
On a bench and rows day 5 of 20 rests have one; in the two lighter first weeks, with three sets a lift, 1 to 3, and a leg day none. A day for the whole body has nearly none, since every muscle has a set to come. A new move is a pose, a row in `MOVES`, its two pictures and a row in
`ORDER` with the muscles it must leave alone; the 300 pretend workouts of `test/strength/between.test.js` hold it to the rules.
