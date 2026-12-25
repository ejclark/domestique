# Planted faults: which questions does our judge not ask?

A judge that finds something every time may still be blind to a whole kind of fault. So `tools/plant` damages good screens,
clips and whole workouts in known ways, keeps the answers apart, and counts what a judge names (ADR 0095). Damage costs no
tokens; only the readers do.

```sh
export CHROME=...                                              # any Chrome; everything runs from this checkout
node tools/plant/bases.mjs /tmp/b/easy --day easy              # a made-up workout, frozen moment by moment (26 s)
node tools/plant/screens.mjs --bases /tmp/b/easy --out /tmp/s --key s.json --seed 1 --each 2 --clean 16
node tools/plant/clips.mjs --out /tmp/c --key c.json --each 3 --clean 10   [--only slide --dose 0.5,0.25]
node tools/plant/walks.mjs --out /tmp/w --key w.json --walks 4 --clean 1
node tools/plant/ask.mjs --key s.json --pics /tmp/s --out /tmp/r --judge <questions.mjs> --name v1    # prompts, 12 screens or 8 clips a reader
node tools/plant/score.mjs match|count --key s.json --runs /tmp/r --name v1-screens --out /tmp/r/m
```

| File | What |
|---|---|
| `faults-screen.mjs`, `faults-body.mjs`, `faults-walk.mjs` | the faults: 110 kinds in body, movement, color, size, words, truth, time, sound, order, and things that are missing |
| `check-screen.mjs`, `check-motion.mjs`, `check-walk.mjs`, `check-lines.mjs` | what plain code can see of them: free, so always first |
| `judge-questions.mjs` | the questions that ask for the rest |

**The rules of the exam.** A third of the kinds in each group is held back by name and never tuned on. Clean copies go in too, each
with a made-up fault as bait for the matcher. A planted fault proves that a judge *can* see a kind of thing, never that a
person cares: every score stands beside the score on the owner's own catches.

## What came out (Dec 25)
Held-back kinds, one reading:

| | the clip judge v1 | v4 | new questions | code alone | code and v4 |
|---|---|---|---|---|---|
| screens, 52 faults | 43 | 43 | 46 | 34 | 47 |
| of those, things that are missing, 16 | 12 | 11 | 15 | 13 | 15 |
| clips, 15 faults | 12 | 14 | 14 | 13 | 14 or 15 |
| whole workouts, 8 faults | 5, at 478k tokens | | 6, at 113k | | |

- **The blind spot is absence.** On the kinds we learned from, a screen that no longer said which side, which set or how to finish passed
  10 times in 32. "What is gone leaves no hole": the reader first writes down what the moment needs, then ticks it off. 32 of 32.
- **Code sees most of it for nothing**, and said nothing about 40 clean screens. Code and a reader together beat either.
- **One page beats a film strip** for a whole workout: the beats on one page cost a quarter and found as much.
- Clean pictures drew no more "stops" from the new questions than from the old.
- A reader sees a lifter slide or jump at an eighth of the planted size (about 2 of 200 units); the joint check stops at a quarter.

**Seven kinds from one evening** (`faults-tonight.mjs`, three strengths each): a change nobody shows, left and right that differ, a part out of
proportion, the wrong day, an arrow against its place, a number that can't be read or seen from this side, too much at once. The judge's own
questions caught 69 of 113 and one of 18 bodies out of proportion: a torso half again too long passes when nobody measures. Four questions that measure
(`MEASURE`) made it 93; the free checks (`check-body.mjs`, the limits in `check-screen.mjs`) 101 alone and 110 with them, and 122 of 122 on a third
set after one more round. Plants, checks and questions have one author, so that closes these kinds and says nothing about the next one.

**Where planted and real disagree.** On 19 of the owner's real catches (an old version, rebuilt) the new screen questions found 3 and
v4 found 5: his catches are seldom about what is missing or false. They are about too much, too long, too soon, and not knowing whether
this is the old thing or a new one. So the planted score is no reason to swap a judge; it is a reason to add a question.

**Fresh eyes.** Six readers (a trainer, a first-timer, a tired lifter, a film editor, an animator, a game designer) wrote the 48 questions they would
ask of any workout, then answered them. The ones that found real faults became `WORKOUT`: eight ways, one reader, 125k tokens, 6 of the 19.
Two of the six no reader had caught before: the answer that is gone before it is read, and the figure that says "work" while the words say "rest".
The critics' pair (docs/critics.md) still finds more alone, 10 and 12; these go beside it. They were chosen on these 19, so the next fair test is catches nobody has read.

**Dropped.** The clip questions (no better than the judge's own) and the first page questions (one real catch of 19, `WORKOUT` six). `MEASURE` waits for a score on real catches.

**A tick for an empty page.** `draft.mjs` photographed pages before they had drawn and found no fault in the dark. It waits now, and nothing to read is a fault.

**Limits.** One family of models reads, matches and wrote the faults. Batches of 12 may see less than one at a time; not measured. Two body faults
(a forearm 1.6 times too long, a backward knee on a straight leg) could not be seen by people either, and were redrawn after the exam.
