# 0082 The plan starts from what the lifter usually lifts, and silence means the effort they always stop at

- Status: accepted (the owner settled both on Dec 24)
- Date: 2026-12-24
- Structural: the saved lifting value gains `usual` and `effort`; a set gains `aim`, `away`, `open` and `byCount`

## Context
Every first weight was a guess for a beginner, and a start worked out from a real lift stopped at 1.5 times the program's own, so someone
who already lifts began far too light. After each set the coach asked how many reps were left, which is no use to someone who always stops in the same place
and is across the room from the screen. And a set nobody finished ran on for an hour, as set time.

## Options
- **First weights**: ask once, any lift they know, none required (chosen); raise the cap (still a guess); a test workout (a day spent on it).
- **How it is asked**: one spoken question before the first set, a page of pickers for taps (chosen); a page for everyone (a walk to the screen).
- **Effort**: a range that stands until they say otherwise (chosen); keep asking and take no answer as one (they still hear the question).

## Decision
- `usual`: `{ at, weights }`, lb by lift. That lift starts at just that; its near ones as far from the program's start as it is, small muscles and single-leg
  lifts 1.5 times at most (`LIKE`, `NEAR` in `program.js`, our own numbers). A press moves no pull. It goes before an older saved weight until the lift is done again. Saved lifts are never changed.
- A lift that is light on purpose (the easy day) moves only by its own number, stays as much lighter, and is never assumed to be near failure.
- Warm-ups: half, then three quarters, once the work is over three times the day's one light set.
- `effort`: `[low, high]` reps left. Someone who gives a weight is taken to stop at 1 to 2; anyone else keeps 2 to 3 and the question. Changed in words ("closer to failure") or in Plan settings.
- A set with nothing said keeps `rir: null` and `aim: [low, high]`: what it counts as, never an answer. With it the weight goes up only when every set reached
  the top of its range; a set said to end under the range holds it. "That was easy" and "that was zero" are 4 and 0. The question is still asked once a lift, where the weight itself is a guess.
- The last set of a lift is open: as many as they can, leaving their usual one or two, and the count (the owner, Dec 24: "the natural
  organic point to get that feedback"). It is the one place the app asks how a lift went. A number they say wins; with none it asks once,
  and unanswered the count on the screen stands, where it went past the plan, less six seconds to put the weight down. Two past the top is a step up. Not on a lift new to them, one kept light, bodyweight, a "go easy" day, or the first workout after two weeks away.
- A lift new to them is asked for its count on set 1 instead, and that set finds its weight the same day.
- Every set under the range starts a step lighter next time; a step up needs half the lift's sets. Swapped-in small lifts start at 5 lb, the kickback also for someone who told a heavy bench.
- A new weight that ends within two reps of the range gets one more go. A step of an eighth or more on a small lift or the triceps waits for
  the top twice running (`last: 'again'`). In the made-up season raises that came back went from 15% to 5%, and the end weights stayed (41 to 42% heavier).
  Dec 27: that second go never came, because the workout steps a weight down by itself after a short set and the next one read the lighter weight as the
  verdict. A new weight is now judged by its own sets, the best of them. Not after pain, a swap, a hard or an easy day, or
  where they went more than one step lighter or fell short there too: then the lighter weight stands. Raises taken back: 5.8% to 3.2%, end weights as before. Coaches do the same: judge the load by its first set
  (rippedbody.com/progression), repeat a weight before giving it up (stronglifts.com, failure). Tried and left out: a second go however short it fell; more
  lifters then opened twice at a weight far too heavy (43 against 37 in 100).
- "0 left" with all the reps done holds a weight once, then it goes up (Dec 27). Until then any 0 held it, each time, and two in one area held every lift there: of the
  made-up lifters who answer honestly, 40 in 100 had a lift stand still three workouts running with the top reached; now none, and they end 43% heavier, not 39%.
  The price: more raises, so more of them meet one that comes back (69 against 62 in 100; 4.8% of raises against 4.4%).
  Never off a set that ended stuck or in pain, whatever its reps, and only at the weight the wait was about (an independent reading, before release). At the heaviest
  dumbbell, or with body weight alone, a 0 still holds the next step.
- On lifts face up or face down the count is spoken, every rep (`out-of-sight.js`): the screen can't be seen from there.
- The coach is direct and dry: the number, the next thing, safety. A weight, a cue and an effort are said once, and nothing at the half minute.
- The first two weeks take sets away, not weight or effort. "Go easy" before the start does the same for one day, and adds a rep left.
- Six minutes past what the set or rest takes, with no tap and no word to the coach, the workout stands still (`view().still`): said once, carry on or finish.
  The gap comes off the workout's time and the times kept with the set (`away`, seconds).

## Consequences
- The two new screens (`usual-ui.js`, `still-ui.js`) cover the page; the live screens only read `view().assumed` and `view().still`.
- `test/acceptance/lift-usual.test.js`, `lift-effort.test.js`, `lift-season.test.js`, `lift-chaos.test.js` and the end of `lift-hunt.test.js` hold the rules.
- An older page reads the saved value and ignores the new fields.
- Reversal: `effort` to `[2, 3]` in Plan settings brings the old stop back; clearing `usual` brings the light starts back.
