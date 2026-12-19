# Coach between sets (strength, explore)

A first voice coach for home free-weight workouts, as its own page:
https://ejclark.github.io/domestique/strength.html (not linked from the ride
app, which stays demo-safe). Phase: explore. Built from the domain brief
`strength-home.md` (ideas S1 between-sets loop, S2 double progression, S4
supersets as the time saver).

## The loop
1. **Pick** Full body A, Full body B or Short day. Each card shows minutes
   for the current order; the superset switch shows the minutes it saves.
   Edit workout (sets, rep range, target reps, weight, add or remove lifts)
   and Equipment (dumbbells, heaviest dumbbell, step, barbell and its step,
   bench, pull-up bar) are kept on the phone. Lifts the kit can't do swap
   along an alt chain (no bench: floor press; no bar: one-arm row).
2. **Set**: huge lift name, reps × weight (what the number means: each hand,
   one dumbbell, on the bar), how close to failure, one Done button half the
   screen tall. First-time weights say they're a guess.
3. **Rest**: huge countdown, the next set's target, a one-tap "reps left in
   the tank" row (0 to 4+) and a reps/weight fix for the set just logged.
   Voice: "Rest 90 seconds. How many reps were left in the tank?", "30
   seconds", at 10 s "Next: Goblet squat, Set 2 of 3, 10 reps at 35 pounds",
   chimes at 3-2-1, "Go". A superset's 15 s move names the next lift at once.
4. **Summary**: minutes, sets, reps, and per lift what happens next time
   (up a step, hold with the reason, or at the heaviest dumbbell: more reps
   or slower lowering). Saved on the phone; the workout's weights move on.
5. **Show me**: a 1-minute made-up superset that runs itself (squat goes up,
   row holds). Nothing saved.

Hands-free (optional): Chrome's speech recognition takes "done", a number
for reps left, "skip", "more time".

## Rules and sources
`src/strength/sources.js` (same shape as `src/sources.js`, kept separate so
this stream doesn't edit the ride coach's file). `test/strength/sources.test.js`
checks every cue has a source. In short: 8-12 reps (time-efficient); stop
1-3 short on compounds, 0-1 on isolation (failure-proximity); 90 s straight
rests (rest-interval); supersets about a third shorter (supersets);
double progression is standard practice, labelled so (double-progression);
a missing reps-in-reserve answer doesn't block a raise because the guess is
noisy (rir-accuracy). Set length (40 s) is a design estimate for the time
shown on cards, not a sourced number.

## Code
Pure logic, unit-tested: `library.js` (exercises, kit, templates, swaps),
`planner.js` (order, rests, estimates), `session.js` (state machine on an
injected clock), `progression.js`, `words.js`, `summary.js`, `store.js`
(localStorage), `heard.js`, `demo.js`, `render.js` (view models + text),
`batch.js` (screen states for blind lifters). DOM: `main.js` only; reuses
`voice.js`, `haptics.js`, `wake.js` read-only.

```sh
node --test test/strength/*.test.js test/acceptance/strength.test.js
node tools/mutate/run.mjs src/strength/session.js test/strength/session.test.js test/strength/demo.test.js
node -e "import('./src/strength/batch.js').then(m=>console.log(m.strengthScreens()))"
```
`test/strength/page.test.js` drives `main.js` against a stand-in document
built from strength.html's ids (no browser here), with Node's mock clock.

## Known gaps (explore)
- `npm run audit` covers the ride page only; this page isn't audited.
  `npm run e2e` and the deploy smoke don't open it either.
- The build stamp (`build-site.sh`) only rewrites top-level `src/*.js`, so
  `src/strength/*.js` ship unstamped. The page registers the network-first
  service worker to keep a deploy from mixing old and new modules; a first
  visit right after a deploy could still mix them.
- Not built yet: weekly sets per muscle (S3), Garmin round trip (S7),
  drop sets, "I have N minutes" resizing, pause, past-session list beyond
  the last line. Speech recognition reliability in a noisy room is untested.
- Day/night follows the phone's setting only (no clock tap as on the ride page).
