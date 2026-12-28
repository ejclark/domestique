# 0098 Rides are broken on purpose: a few rules, seeded trouble, no AI

- Status: accepted
- Date: 2026-12-24

## Context
Ride bugs were found by the owner, on the bike, one at a time. The rehearsals (ADR 0049 and the pilot) play the rides we
thought of. Nothing tried what we hadn't: a strap that drops while the voice fails while the phone runs out of room.

## Decision
- **Rules, not scripts.** `tools/chaos/ride/rules.mjs` lists what must hold on any ride (a ride is never lost, a quiet sensor
  never leaves its last number up, what he asks is answered or visibly missed), each with how bad a break is. Plain code
  checks them every second of the ride (`drive.js`), at the stop (`finish.js`) and in what was saved (`run.mjs`).
- **Trouble from a number.** `seed.mjs` turns a seed into a ride: workout, words said, and up to five of 22 kinds of trouble, with
  overlaps. The same seed is the same ride, so a break found at night is played again with `--seed`.
- **The real page, a made-up world.** Headless Chrome with a clock we wind (`tools/rehearse/world.js`), so a six-minute ride takes
  about five seconds. Sensors, Claude, microphone and voice are all stand-ins: nothing leaves the machine, nothing costs money.
- **Causes, not counts.** `shrink.mjs` rides each break again and takes trouble away until it holds. What is left is the
  cause. Ranked by how bad times how likely; how likely is a judgment, written beside each kind of trouble.
- **Two places it runs.** Ten fixed rides in `npm test` where there is a Chrome (about 15 s), one for each trouble that once
  broke the page. New rides for 15 minutes every night (`nightly-ux.yml`), red only when a cause is not on the `KNOWN` list.
- **It has to prove itself.** Each night eight fixed bugs are put back in copies (`fixed.mjs --plants`) and must be caught.

## Options weighed
- AI riders judging each ride: costs money per ride and can't be replayed.
- Random clicks on the page (a monkey): finds crashes, not a wrong number or a missing answer.
- Rides against the modules in Node: ten times faster, but most of what broke was in the wiring between them.

## Consequences
- A break is not always the same to the tenth of a second (the browser's own timing leaks in), so one is ridden up to twice.
  What doesn't repeat is reported apart and doesn't turn the night red.
- Workouts are shortened by editing `src/plan.js` in the copy; the runner stops with a clear line when that text changes.
- A rule that is wrong shows up as a break on a calm ride: `--clean` must stay silent.
- Not covered: a real phone's Bluetooth, Android freezing the page, the browser being killed between disk writes.

Dec 26, 2026: the page also closes in a pause, after Finish, and as Save is tapped (`endload`), and a new rule asks what was saved, not only
that it was: the workout, its intervals and the time ridden (`wrong-record`, checked where no other trouble makes that a matter of opinion).
