# 0077 What the coach teaches about a lift is data, in three layers

- Status: proposed
- Date: 2026-12-24
- Structural: one place for the words on a lift's stills and the cues the coach says, and who may use them

## Context
"How to do it" was a sideways row of cards with 1,200 to 2,700 characters a lift, and the voice cut its cues out of those captions with a
regular expression. Eric settled the shape: two to four stills while setting up a lift he doesn't know, one guideline each, no scrolling;
at most three cues of three to five words in the set; the rest behind "tell me more". None of the old words named a source.

## Decision
- **`src/strength/teaching/`** holds it: `teachingFor(id)` gives a lift's stills, cues, grip, first cue, longer words and how the weight
  gets down. No screen code. A still's words are the spoken words: one set, never two.
- **Three layers**: every lift, a family, the lift. A line lives in the highest one where it is true, and a lift takes its family's line
  for any role it leaves empty.
- **Families go by how the body moves** (squat, hinge, chest press, row), not by where it is (standing, on the bench, one side at a time).
  A guideline is true for all chest presses; almost none is true for everything done on a bench. Place still decides view and get-in.
- **A still names a moment of the rep** (start, far end, on the way back, a fraction), so the moving figure can pause where the still was.
- **Every line names a source that says it, or is marked common practice.** Where good sources disagree, `differ` says whom we follow.
- **`test/strength/teaching.test.js`** holds the limits: counts, words, a picture for each still, a source, no line below its layer.

## Options
- **Words inside each move file**: one file a lift, but shared lines get copied 45 times and drift.
- **Shorten the captions in place**: loses the long words that "tell me more" and the technique page still use.
- **Families by place**, the first guess: measured on the finished lines, 75 of 135 spoken cues are shared by most of their movement family, and none by most lifts done in the same place.

## Evidence
Fresh readers saw only the rows. Seven of seven planted faults were caught (swapped grip, wrong depth, direction, stopping point, weight
over the face) and no true line was called wrong. They answered hands, feet, depth and stop for every lift. Their one shared question,
how the weight gets down with nobody there, added the `down` line. Two checkers reopened all 83 sources (LESSONS 157).

## Consequences
- A new lift needs an entry here, or the test fails.
- `drill.js`/`formCue` still cut words from the captions until the set screen moves over; then they go.
- The get-in for bars and hip thrusts is thin: a still can't show it; it belongs to the moving way in (`getin.js`).
