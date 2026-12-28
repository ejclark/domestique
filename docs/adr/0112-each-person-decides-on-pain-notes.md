# ADR 0112: Each person decides whether pain notes are saved

- Status: proposed (a held draft; the owner decided on Dec 27, 2026 that it is each person's choice)
- Date: 2026-12-27
- Builds on: [0111](0111-what-was-said-is-copied-once-it-was-read.md), which keeps every line about pain, health and energy on the device

## Question
What somebody says about pain is the most private thing in a workout, and the most useful one for the next. Who decides whether it is stored?

## Decision
- **They do, once.** "Save pain notes with your workouts?" comes after the first workout in which they spoke of it: out loud after "how hard was it", or on the way out of the finish
  screen. Never in the workout. The same words both ways, and either answer closes both. Afterwards it is a switch in Plan settings (`src/strength/pain-notes.js`, `pain-ui.js`).
- **Unasked is no.** No default is changed for anybody, the owner included.
- **A yes counts from that workout on.** Its lines go with the workout to their own account, and the coach gets the ones of the last two weeks: as their words, never as orders, to go
  easier with a lift, not to name a cause. Earlier workouts keep theirs on the device.
- **Off stops new ones and offers to remove the stored ones.** Removing takes them out of the account and off every other device. The device lifted with keeps its own words.
- **The answer is a time**, below 0 for no. The newer one wins on every device, for the person and for each workout, so an old copy can't bring back what was taken out.
- What was said to somebody else in the room is never copied, whatever they chose.

## Options weighed
- On for everybody: useful at once, and a choice made for them about their own body.
- Off, with only a switch: nobody finds it.
- Asking per workout: a chore, and the question itself becomes a reminder of the pain.

## Consequences
- A line that Claude misses still goes with the harmless ones, as before (ADR 0111). A yes makes that matter less, a no does not.
- The weights don't change by themselves for a saved note. Only the coach's words and what it proposes do.
- Look again after five workouts with it on: did the coach bring up something that was long over?
