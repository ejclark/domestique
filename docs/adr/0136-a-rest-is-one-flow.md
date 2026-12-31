# 0136 A rest is one flow, on one clock

- Status: accepted (the owner, Dec 31, 2026: the time between two sets is the biggest friction, and he wants to try this round in his next workout)
- Date: 2026-12-31
- Structural: how a rest ends, what "wait" and "ready" mean, and a ceiling on one-off styles in the release check
- Extends: 0077 (count and pace), 0118 (a pause needs no reason), 0049 (the gate), 0011 (parts)

## Context
Pretend lifters went through whole workouts in the coach itself (`tools/rest/run.mjs`). They stood ready for 6.2 seconds a rest with nothing happening, and 7.3 where nothing had changed. Not one of the versions drawn first was
the cause: every answer to the coach put the clock back to 12 seconds, and between two paired lifts the time to get in was laid on top of the rest. "Wait" added half a minute where the lifter meant it to stop.

## Decision
- **One clock from the last rep to the first.** Getting in is the end of the rest, also between two paired lifts, where the rest is only as long as walking over and getting in take (`OVER_SEC`).
- **"Wait" stops the clock until "ready"**, by voice or by tap, also once the count has begun: then it goes back to the rest. "Carry on" lets the rest run on from where it stood. An amount ("more time", "another minute") adds it
  and never stops anything; 15 seconds if none is named. **"Ready" starts the set, always**: by tap it used to mean "set up, and the rest goes on", by voice it did not.
- **After a change of weight, and before a lift that is new today, the clock stands until "ready"; otherwise it counts them in.** Nobody has settled this one by lifting: it is one value, `AFTER_GEAR` in `src/strength/rest-flow.js`, and
  the report says for each workout how long past the planned rest the first rep came, where it stood and where it counted in (`### rests`).
- **Nothing beeps over somebody talking.** The last seconds wait and go on two seconds after the last word, for a minute at most. An answer costs those two seconds, not twelve.
- **What the coach heard is on the screen whole, in a rest**, as it comes in and until the next set, by the microphone; its answer is where it was. In a set only the last thing heard, short.
- **How late it is, is a picture**: the line up to the tick is the plan, the amber past it is what it runs over, and each way to get time back shows its own.
- **Right beside wrong comes before another lift, after a set that fell short, or when asked for.** In the other rests it was one more thing to read.
- **The order of a rest is fixed**: next weight, dials and breath, a gentle move, getting in, the count. The move is not built; its place is after the breath and before getting in, and a question or a clip goes first.
- **One-off styles only go down.** `tools/kit/one-offs.mjs` counts the style files of the lifting page and the rules that give a button a shape of its own. The test holds both at what they are now; whoever removes one lowers the number.

## Options weighed
- "Ready" keeps the rest running and only "go" starts: it saves the rest in the pretend workouts, but whoever said ready and saw nothing start said it again (Dec 30).
- Counting in after every change too: 1.6 seconds wasted against 1.9 in the first drawings, and one first rep in a hundred before the lifter was in place. That is the other value of `AFTER_GEAR`.

## What would prove it wrong
The next real workouts' `### rests`: more than about 5 seconds in the middle where the clock stood, or a "wait" in more than one rest of ten.
