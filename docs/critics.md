# The critics: what they catch, and how we know

Fresh readers live through a lifting workout (ADR 0083) and a ride (ADR 0094) before either ships (`tools/critic`, skill `critic`). This page
says how they were chosen on Dec 24 and 25, so the next change is measured the same way. The lifting page first; the ride has its own section.

## The exam
The owner used the lifting page for real for one evening and found 33 things. A script set 11 aside (fixed seed, balanced by
kind) before any prompt was tuned, and they were scored once, at the end. The page was rebuilt as he saw it, from the commits he saw. Every
critic was a fresh helper with only screens, words and a persona. Another helper matched findings to finds, with four made-up
finds mixed in as bait: none was ever taken. Two matchers agreed on 94 to 98% of findings.

| Of 33 (two runs) | missing | words | layout | timing | flow | teaching | ideas | all |
|---|---|---|---|---|---|---|---|---|
| has | 5 | 6 | 6 | 4 | 4 | 4 | 4 | 33 |
| the plain question (ADR 0069), as we had it | 0, 0 | 1, 1 | 3, 3 | 0, 0 | 1, 1 | 1, 1 | 0, 0 | 6, 6 |
| one reader, seven looks | 1, 0 | 4, 4 | 5, 3 | 3, 3 | 2, 2 | 4, 2 | 1, 1 | 20, 15 |
| with the glance reader: what we run | 2, 2 | 4, 4 | 5, 3 | 3, 3 | 2, 3 | 4, 2 | 1, 1 | 21, 18 |

On the 11 hidden ones alone: 5 and 5 before, 8 and 8 now. The hidden ones happened to be easier for the old question, so trust the 33 more
than either part. Our scripts (audit, screen checks) found none.

## What was tried (22 open finds)
| Same spend, five readers | found | |
|---|---|---|
| one reader per quality, pooled | 6 | hardly any overlap |
| five personas, pooled | 5 | |
| five times the same plain question, pooled | 2 | they repeat each other |

| One reader | found | |
|---|---|---|
| seven looks, one after the other, whole walk in time order | 12, 8 | kept |
| single pictures at a glance, told nothing | 3, 5 | kept: sees missing facts nobody else does |
| the seven looks split over two readers | 7 | dropped |
| a second "look again" pass | 9 | dropped |
| look at the bones before the skin | 8, 7 | dropped |
| read 109 of his past corrections on the ride page first | 8, 9 | dropped |
| a vivid, sarcastic voice | 2 | dropped: same as plain |

Three rounds in a row then added nothing, so it stopped there. What mattered was time (a walk in order, not loose pictures) and
asking one question after another, not who the reader pretends to be. On a ride page with 16 known corrections it holds: 5 and 5, against 1.

**Can past corrections stand in for him on a new page?** Half of what bothered him (16 of 33) was already said about the ride page. But so
was a third (10 of 33) of what critics said and he never mentioned. That's a lead, not a stand-in.

## Does it stop a bad screen?
A fault was planted: while lifting, the reps and the weight are gone from the screen. All 2,713 other tests passed it. The first recheck reader saw
it and called it "slows", one line among 33, so it would have shipped. Now code lists every line and size that went or came since the version
before, the reader settles for each whether the person is worse off, and anything worse has to be answered. The second reader put the missing reps and
weight at the top, and the pull request went red (PR 74). One plant and one reader each: it shows the wire works, not how often it does.

A false alarm the same night: on a newer version the readers said the workout vanished after the help page. They were right about the pictures; our walk had
pressed a button no person could see. The walk now taps only what shows. So look at the picture before you act on a "stops".

## The ride (Dec 25)
Walk: one made-up ride, 33 pictures: before it, every view, a question each way, hushed, each sensor lost and back, off target both ways, an interval
beginning (as a strip), paused, resting, finished, saved. Then five more rides from the replay, words only. Three readers:

| Reader | Sees | Why it is there |
|---|---|---|
| looks | the walk in order, seven questions | the pair's better half on the lifting page |
| bones | 23 pictures and what share of the window each part takes; takes stock before it judges | structure came out as small remarks when it was one question of seven |
| talk | only the coach's lines, each with what the rider was doing, over five rides | a line is judged against the second it was said in |

Exam: 34 finds of the owner's from two real rides, 11 of them hidden until the end. The page was rebuilt as he had it, from the commits he saw.

| Two runs | structure | layout | words | sign of a tap or a state | missing | how it talks | all 34 | the 11 hidden |
|---|---|---|---|---|---|---|---|---|
| has | 13 | 8 | 5 | 4 | 2 | 2 | 34 | 11 |
| the plain question and the lifting readers, as we had them | 2, 1 | 3, 2 | 2, 2 | 1, 1 | 0, 0 | 1, 1 | 9, 7 | 3, 2 |
| looks, bones, talk: what we run | 4, 5 | 2, 3 | 3, 1 | 3, 4 | 1, 1 | 1, 0 | 14, 14 | 4, 4 |

Bait taken: 0 of 4, every time. **The gain on the hidden ones is small**; most of it is on finds the tuner had read. 17 of the 34 none of these three found in either run.

**What they brought.** First whole reading of today's page: 48 looks, 25 structure, 23 talk. After the fixes: 93 again, checked one by one by a helper
who had not written them: 5 false, 3 against something the owner had settled, 19 repeats, 67 separate and true. Most are small. The next reading brought
one more of weight: Pause, which never moves, faded out and rose back at every change of view. The two after that brought one line said too early and nothing else worth
a change, so it stopped there.

**What makes one false.** Three of the five came from our own rig, not from a careless reader: a workout picked by the walk, a made-up key, legs that jump to
speed in a second. Two misread the talk. So look at the picture before you act.

**Does it stop a bad screen?** A rule that hides every rest among the coming steps went into a sheet, so in an interval nothing says that relief is near. All
2,771 other tests passed it. The recheck reader put it first of three points as "worse than before", and the gate refused the version. An earlier plant, the same rows taken out
altogether, was already stopped by the layout test. One plant and one reader: it shows the wire works, not how often it does.

**Unchanged is free, but not by hash.** The ride's clock and legs never fall twice on the same half second. Two walks are compared phrase by phrase, live numbers left
out. What that lets through: a part that only flashes, a motion that starts and ends as before, and a wrong live number.

**What they miss that a reader of the code finds.** A builder's reviewer then found nine faults in the same branch that no critic had seen. The worst: back from a
pause with a heart near its limit, the coach said to build. The walk never paused in that state. Critics judge what the walk meets; keep both.

## Limits
- All readers are one family of models, so they share blind spots; a second family needs another account.
- One evening, one person. Two runs of the same prompt differ by up to 5 finds: a change that gains less proves nothing.
- Helpers carry the project's notes; two finds had leaked that way and nobody gets credit for them.
- Whoever tuned the prompts had read all 33 finds. The hidden ones were kept from the critics, not from the tuner.
- Never caught: sound that comes out of another speaker, a TV that is off, a coach that isn't signed in, letters far too big, lines too
  long for his patience, and what would make it his: a figure with a life of its own, some character.
- Each reading writes 30 to 50 findings and most are true. Only "stops" block; ranking the rest is still a person's job.

## Where the method comes from
Anthropic's guides on evals and agents (one judge per quality, a held-out set, people check the judge, noise before gains; `node tools/kit/docs.mjs find evals`),
heuristic evaluation (several evaluators find more than one, less each time), and *Replacing Judges with Juries* (arXiv 2404.18796: a panel works when it mixes
model families, which ours can't). Our own numbers overrule the panel here: one reader taking the looks in turn matched it at a fifth of the cost.
