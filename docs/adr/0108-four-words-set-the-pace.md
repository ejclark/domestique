# 0108. Four words set the pace of a workout: ready, wait, back, note

**Status:** proposed (draft, Dec 27) · **Stream:** W-strength (#6) · adds to ADR 0100 (who a line is for), changes one point of ADR 0077 (no question after a set)

## Why
Eric's first whole workout in the app, Dec 26. The microphone was listening, some of what he said was left alone, and nothing told him: "I was completely blind to that". He had ideas in the
middle of a lift and wrote them on a chalkboard, cutting reps short. The app "felt like only ever forward". His rows were too light by a long way and the record had no answer about it for any set.

## What
- **Four single words, everywhere, by voice or by tap.** "Ready" goes on. "Wait" gives more time (30 s in a rest, 10 s in a set). "Back" undoes the last thing. "Note" stops the clock and takes
  an idea. They are on the first screen, and "what can I say?" lists them at any time.
- **Back is one step back in time** (`src/strength/step-back.js`): before anything the lifter does, the workout is kept as it stood. Back puts it back, as often as wanted: a set ended too
  soon, a rest left too early, a skipped lift, a wrong weight. What was logged is put aside, not deleted. Fifteen seconds into a set, by voice, it asks "Back to the rest?" first.
  The button has one corner on every screen. It used to leave the workout; leaving without ending is now "Step out", in End workout, and the browser's own Back still does it.
- **A note** (`src/strength/note.js`) holds the clock, writes down line by line what is said, on the screen as it is said, and ends on "done"; the workout goes on where it was. Two silences
  end it by themselves, and then the workout waits. It is saved with the lift, the set, the time and the version. In a note only "stop" and feeling unwell are taken as anything but words.
- **The microphone has three looks** (`src/strength/mic-look.js`): five bars that move whenever a voice comes in; a tick with the word it took; an amber question mark for a line it left alone.
- **"How many more could you have done?"** Aloud once a lift, after its first work set, in a quiet room; on the screen after every set. Four or more, and the next set is a step heavier; so is the next workout.
- **Plainly unhappy words** get one question at the next rest: "What went wrong?"

## Never in the way of safety
"Stop" pauses in all of it, also inside a note and over the coach's own line, which no longer has the word "stop" in it. None of the four is taken for an alarm. While the coach asks what hurts, "back" is a place on the body.

## Left open
Lines the coach leaves alone are counted, their words are not kept: the microphone can catch others. Without them it can't learn which it should have taken. That is the owner's to decide.

## Revisit when
He says one of the four and something else happens, or the question about more reps gets in the way.
