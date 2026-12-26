# 0038 Gym buddy: a voice that walks the lifts and talks between sets

- Status: accepted
- Date: 2026-12-22
- Structural: a second page that listens and calls Claude, and a new store of what was said (`domestique:strength:buddy`)

## Context
The strength page could show and speak a workout, but it took four fixed commands. Eric wants a
conversation between sets, and long feedback kept whole for later. The first voice ride (Dec 21) showed what to avoid: the coach
lost 18 of 34 lines, asked for repeats and shorter sentences, and was dropped after 6 minutes.

## Options
- **A buddy of its own in `src/strength/`, on the ride coach's listening, Claude call, voice and report manners**
  (chosen): one key, one set of fixes, and rules that fit lifting (long quiet, then real rests).
- **Put lifting into the ride's talk session**: that code is about cues against a clock, near-max heart rate and an
  instructor in the room. Both would get harder to change.
- **Let Claude run the workout**: simplest to talk to, but a misheard line could change a weight or skip a set, and a dead
  signal would stop the workout.

## Decision
- **The phone runs the workout; Claude only talks.** Sets, loads, rests and commands work with no key and no signal.
  Claude answers in fields (words, sets told, lighter or heavier, more rest or skip, is this feedback) and
  `buddy-plan.js` decides what a field may do: down is always allowed, up only by the program's own rule, never past it. (Dec 24: while a weight is still a
  starting guess, a number the lifter states themself goes, up or down, on every set; Claude's own ask still follows the rule.)
- **Pain, dizziness and a stuck rep are read on the phone first** (`buddy-safety.js`), from the first words, before the
  sentence is finished, with no call. A false alarm costs one short question. (Dec 26: a pop, a tear, tingling or numbness, weakness that
  comes at once and a bruise are no ache, `torn.js`: no question, "get that looked at today", and the workout waits. "I'm fine" takes it back.)
- **The lifter always wins the floor.** Their first words cut the buddy off, cues wait until they finish, and the rest
  clock holds near its end while they talk. Only the buddy's own words are taken out of what the mic hears
  (`buddy-echo.js`); whatever is left is kept, even over its voice. It never asks for a repeat or a shorter sentence.
- **Quiet while they lift**, and no question in the first 12 s of a rest (breath). A new lift waits for "ready", because
  loading a bar takes as long as it takes.
- **Feedback is kept whole**, by the word "feedback" or by Claude recognising it, and listed first in a report
  (`domestique-gym-report v1`). Same manners as the ride's: this phone only, out by a tap on Copy or Share, key taken
  out, last few workouts, Delete there too. Never commit one.
- **One strip at the foot of the screen, 72 px**, for everything the buddy hears and says: the same reserved place as the
  ride's (ADR 0037), so it never covers or moves a number. The workout above fits what is left. It is white: cyan stays the plan and lime stays on target.
- **Taps forgive**: 600 ms after the screen changes a tap on Done or Skip rest is ignored, Done has an Undo, Finish takes
  two taps, a long press selects nothing. A weight can be changed by voice and is said back.
- The key is the ride page's (ADR 0036). This page never asks for it or shows it.

## Consequences
- `talk-listen.js`, `talk-claude.js`, `talk.js` and `voice.js` now have two users: a change there runs
  `test/strength/` and `test/acceptance/gym-buddy.test.js` too (they are in `npm test`).
- Not yet known: how well a Pixel hears over a loud room or from across the bench, and how fast a reply feels between
  sets. The report's timings and heard lines are what will tell us.
- Tests use a made-up gym (`test/strength/buddy-gym.js`): a clock, a voice, a mic and a Claude, all wound by hand. No test
  calls the real API.
