# 0057 Every ride feature brings its own check, and the ride asks

- Status: proposed (built on a branch; live on the owner's yes)
- Date: 2026-12-22
- Structural: how we ship (a ride feature isn't done without its entry in `src/ride-checks.js`), and what the phone keeps (`ride-coach:checks`)
- Extends: ADR 0054 (short questions mid-ride), 0036 (the coach's report)

## Context
Eric, Dec 22: "it's hard for me to remember all the different things to test because there's probably going to be two more dozen
features"; he wants the ride to "sprinkle in those questions that basically give us feedback that everything is working or
identify additional friction points". The five effort questions of ADR 0054 are a measurement and must stay as they are.

## Decision
- **One entry, one place**: `src/ride-checks.js` holds a feature's name, the event that shows it was used, its question and, if
  it can be tried at will, one sentence that offers it. `v` goes up when it changed enough to ask again. Nothing else to write.
- **Just used, then asked**: "How did hushing me go?" with Worked, So-so and Didn't work, said or tapped. Never used: offered once, in a few
  words on the strip, and asked about if he does it. Trouble given by one tap gets one follow-up, "What got in the way?"
- **What the app sees it doesn't ask**: how often, by tap or voice, taken back at once, seconds on each screen.
- **How many**: one feature a quarter of an hour, saved up when there is no room, never two within four minutes: six or seven in
  90 minutes, beside the five effort questions. What he did himself comes first, then what is untried, then what happens on any ride.
- **When** (`src/quiz.js` checkAsk): trainer only, after the warm-up's effort questions, never in a hard part or any planned interval above endurance, near max heart rate, in a rest
  whose heart rate is being compared, or while the coach is hushed. "Skip" or silence: 15 minutes without; "no more questions": none.
- **Remembered** on the phone from ride to ride; an answered feature isn't asked about again. His words stay in the report's lines, never in that memory.
- **The report ends with it**: worked, caused friction (in his words), used with no answer yet, still untried. No call to Claude.

## What the number rests on
- Asking more often felt like more of a burden (9 times a day against 3: d = 0.83, 313 students); longer questionnaires didn't
  (33 items against 82, 282 students; PMC9374628). Daily life, not riding, so it backs "seldom", not "one in 15 minutes": that is our pick.
- An interruption cost more in the middle of a chunk of work than at a boundary in one of the comparisons made (42 people at a
  keyboard; PMC11775001). Here the boundary is the easy stretch.
- His own report will say whether it is too much: "skip", silence and the coach's own "Am I talking too much?" are in it.

## Options weighed
- A checklist to work through before or after the ride: he asked not to have to remember, and memory of a moment fades.
- A score from 1 to 7 as in our bench tests: seven targets are too small to tap on a bike, and it would sit beside the 1 to 10 for effort.
- Let Claude word them: costs calls, and no two rides alike.

## Consequences
- A question can be answered by an instructor on the speaker. Spoken answers keep their words, so a wrong one shows.
- Planned workouts leave little room: the warm-up and the cool-down. Long steady rides cover most.
- Rehearse a change to the timing with `node tools/rehearse/ninety.mjs` (90 minutes in under a minute). Not yet on a real ride or phone.
