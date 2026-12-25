# 0077. The screen counts with the lifter, keeps a finish time, and teaches less as a lift is known

Status: accepted to build, not live (Dec 25, 2026)

## Context
The set screen showed a figure on a loop, a target and a big button. It could not say whether the loop meant "look" or
"follow me", when a set was over, or when the workout would be. How to do a lift was a sheet of cards behind a button,
long to scroll and wordy, at the moment it is needed most.

## Decision
- **A set always runs watch, 3-2-1, follow, finished** (`count.js`). Watching lasts as long as that lift takes to get into.
  The number counts reps done, from 0. At the target the figure stops and "Set done" lights up: that is the signal, nobody
  says it. The count sees nobody, so it writes nothing down. It can be started over, slowed, moved or turned off.
- **One finish time** (`pace.js`), worked out from the figure's pace, the rests and the changes, then from this lifter's own.
  Well behind, it says so once and offers shorter rests, dropping the last lift, or neither. It never shortens a rest itself.
  The minutes on the start screen come from the same sum, so a day reads longer than it did; which lifts are in it is unchanged.
- **One countdown before a set they only have to repeat** (Dec 25, `session.js` getInRest): the last seconds of the rest are the get-in, so "Rest 90" ends on
  the first rep. A new weight or another lift keeps the whole rest, for the dials and the bench. The other way, a second countdown after 0:00, had a
  rehearsed lifter hold the weights up for 15 s, and cost the easy day two minutes.
- **The end of a side or a set says what to do with the weights** (`put-down.js`, `out-of-sight.js` sayAfter): how they come down after a press on the back, and
  which arm is next, with 20 s to walk round. The figure does the first and is mirrored for the second.
- **Two to four stills, one guideline of three to five words on each** (`teach.js`), while a new lift is set up. During the
  set only the figure. The coach's cues are those same words. Learned from the lifts already saved, or on the lifter's word;
  a long gap brings it back a level. The long version stays one tap away.
- **In a rest, one place for what comes next and one for the last thing said.** No transcript. A coach line goes when its
  set is over. While the clock waits for the lifter it shows what it waits for, not a stopped number.
- **Silence means the set went to plan.** No question after a set, spoken or on the screen: one quiet line says how it was
  taken, and a tap on it or a word changes it. How it went is asked once, after the last set. A set nobody spoke about is
  saved with no reps left noted, never with a made-up number.
- **13 words at most on a set or rest screen**, numbers, button labels and the foot line aside; in a rest, one of three steps of at most five
  words beside the figure while a lift is still being learned. What is seldom wanted is behind Options. The weight, and a change
  of weight, is drawn as the dumbbells (`load-ui.js`), not told.
- **A rest has two sides, one tag each: Rest on the left, Next on the right, and the lifter between them** with that column to
  itself, so no lift reaches over a number. Under it one line of text, the thing that matters most just then (`restFoot`): the
  guideline being shown, how to set up, a question. A question names the last set, says how to answer, and may go unanswered. A
  new weight is shown alone: beside the old one, with an arrow, nobody knew whose the first was. Unfolded options and the set
  to put right stand under the clock; other weights stand under Next.
- **One mark for the rep under way**, drawn as the body moves and whole as the number goes up. A row of marks, one a rep, got
  noisy past about ten. No lift in the library is held for time; one that is would need its own mark.
- **A lift they know goes at their own pace.** Known after three days of work for a small lift, four for a press or a row, five
  for a squat or a hinge (`teach.js`; our own numbers), or on their word. Then nothing counts: the target is on the screen and
  the mark draws only each way down, a beat to lower to, never a verdict. The plan expects 2 seconds down and 1 up; the way down
  is never what gets shorter. "Count" brings the count back for that lift, and so does four weeks away. In one trial, people held
  to 4 seconds a rep did 24 reps where others did 35 at their own pace, with the same gain (20 untrained men, one leg machine):
  so each set keeps `by`, 'count' or 'own', and the rule for the next weight must not compare the two.
- `tools/e2e/lift-screens.mjs` opens every kind of moment at seven sizes and fails on a word too many, cut off or covered.
  One of its two lifters uses the buttons; the other touches nothing after Start and says every step.

## Consequences
- Each thing is on the screen once: `next-pics`, the arms-out line and the repeated cue are gone.
- The workout screen never scrolls and owns its right edge: `overflow: hidden` on the page while a set is open, because a
  desktop's scroll bar took its width off that side.
- The words and stills come from `teachingFor` (ADR 0078); a lift without them keeps the old sheet.
- Fewer sets come with a number of reps left, so the rule for the next weight gets its evidence from reps and from what is said.
