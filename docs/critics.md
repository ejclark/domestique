# The critics: what they catch, and how we know

Fresh readers live through a lifting workout (ADR 0083) and a ride (ADR 0094) before either ships (`tools/critic`, skill `critic`). This page
says how they were chosen on Dec 24 and 25, so the next change is measured the same way. The lifting page first; the ride has its own section.

## Plain questions first
A script asks eight questions of every moment of a walk, for nothing, before a reader is paid (`tools/critic/questions.mjs`, ADR 0132). Dec 31, 43 faults put into both pages, each into a checkout
of its own (`test/faults/`, planted and run by `tools/critic/hunt.mjs`):

| | stopped by the checks we had | and with the questions | and with a workout with detours |
|---|---|---|---|
| 19 faults the questions were written on | 13 | 17 | 17 |
| 24 hidden by somebody else, opened after the questions were frozen | 17 | 18 | 22 |

The last column is no exam: the detours were written once the hidden faults had been seen. **What the middle one taught:** 22 of the 24 walks were word for word today's walk. The readers get that walk,
so no number of them would have seen more than two. The constraint was where the walk goes, not who reads it or what is asked. So `tools/critic/errands.mjs` does what the tidy walk doesn't: every switch,
the page opened again, more time, a pause, a step back, on a phone. On its first day it found a fault nobody had: "Paused. Say carry on." stays in the rest after "carry on".

- **Which question caught how many** of the 43: agree 6, see 4, know 4, time 3, promise 2, answer 2, safe 1, kept none (what gets lost, the tests found first). Thirteen of these 22 the tests stopped too; nine are new.
- **Cost:** no tokens; three workouts and a ride on a machine of their own, done before the browser checks beside them.
- **Still a reader's:** whether new words are clear, whether a new screen feels calm or crowded, whether the coach sounds right, whether a picture looks like the lift. A question sees that a line
  is there and stays, not that it is a good line. One fault of that kind went by: a rest that no longer says why its clock waits.
- **The same page has to give the same walk.** Nine walks of one ride page gave eight texts, and 205,000 tokens went to a reader of a ride page nobody had changed. Fades, sizes, the disk and the loading page
  ran on the machine's clock; `tools/critic/steady.js` turns them by ours. Since then 9 of 10 walks of the ride page, on five machines, are known at once as the one that was read; the tenth differed in one picture, and GitHub walks again before it asks.
  `tools/critic/ten.mjs` walks a page many times and compares. The lifting page is as steady (11 of 12 the same to the letter), but shows one tip for 3 s that its last reading's walk missed: it gets
  `"steady": true` in `screens.json` with its next reading, or that change alone would ask for one.
- **Of 124 paid second readings on file, 57 were of a walk with the very same words**, only a picture had changed. Together they called two points worse and none mended.

### Can the paid reading go where only the look changed? (Dec 31: no)
Thirteen faults that change no word (`test/faults/look-only.json`), planted by somebody who hadn't seen the questions. The free checks stopped 8, six of them in the browser checks alone, and gave no false
alarm on the page as it stands. Of the five that passed, two are on no picture of any walk (last time's reps at half size, the wrong muscle lit), so a reader wouldn't have met them either.
- **Mended:** a mixed colour was read as no colour, so the faintest line passed; two buttons on each other, one of them filled, is a no now; every muscle is held to its place on the body
  (`test/strength/body-map-places.test.js`). With these, 10 of 13. That is no exam: they were written once the faults were known.
- **Still a reader's:** the range's numbers lying on the dial's ring, and a time on the finish screen that only runs off the phone on a long ride.
- **Size doesn't tell.** The smallest fault changed 0.16% of one picture out of 33. Two walks of the same laptop workout differ in up to 0.22% of a picture's points, none of them by much. So no change is
  small enough to pass by its size; only one where no point differs strongly. `hunt.mjs --pictures` measures it.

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

## Clips, pictures and pages (ADR 0090)
The critics above live through a page. `tools/critic/clip.mjs` judges one file: a clip of a lift, a picture, a map. Same kind of exam: 52 things the owner said about 12 files in
one evening, 18 set aside by lot, two matchers who must agree, five made-up complaints that neither took.

| Judge | open 34 | hidden 18 | all 52 | remarks | tokens a file | catches per million |
|---|---|---|---|---|---|---|
| seven looks on still pictures | 6 | 4 | 10 | 147 | 90k | 9 |
| version 1: moving frames, eight questions | 13 | 9 | 22 | 276 | 113k | 16 |
| version 4: a whole rep in one picture, the body part by part, sourced numbers, two files a helper | 21 | 11 | 32 | 219 | 73k | 37 |

By kind, first and last: body 0 to 10 of 13, motion 0 to 4 of 5, view 2 to 3 of 6, color 1 to 2 of 3, words 3 to 4 of 5, parts 0 to 3 of 6, room 0 to 2 of 4, teaching 0 to 1 of 3,
purpose 4 to 3 of 6. A fresh checker found 31 of 43 remarks real, 9 petty, 3 false. On faults planted by another job (version 1): 24 of 31 in clips, 76 of 99 on screens, no
bait taken in 25; weakest on what is **missing** (22 of 32) and on jumps, which plain code now finds.

- **Dropped, they caught next to nothing:** "guess what he will say" as a job of its own, "what isn't there?" on clips, distance as a question (code measures it).
- **Tried and taken back:** version 5 asked more in the same breath (the fold at the hips, how the arm joins the chest, the tilt of the bench). Same exam, same matchers: 26 of 52
  against 31, hidden 8 against 11. So version 4 stayed, and what is known about a lift and the gear at hand goes along as facts (`--lift`), not as more questions.
- **One reading is enough:** the two versions agreed on 25, and the second reading added one catch the first had missed.
- **On words said after it had judged,** the score that counts: 7 of 16 for sure, 2 more in part, over eight files. What it lacked was mostly not in the picture: how the gear at hand looks and stands.
  So facts go along by themselves (the gear, the lift, the sizes of a real body, what a lesson needs), and "the working muscle shows from the first moment" became free code: it stops the squat he had found
  too faint and passes the six newer clips.
- **What a still can't show:** `tools/critic/effort.mjs` asks one thing, does he carry the weight or do only his arms move, on a rep in even steps of time, a picture of what moved at all, and its
  speed. Old against new, blind. On a curl that had been called robotic it said why: fastest exactly where a curl is hardest. Given one clip twice, it found no difference.
- **The quick look:** `tools/critic/quick.mjs` is for a draft somebody waits for: settled rules by plain code on the open page, then one helper with a list of requirements, worst three, under a minute.
  On its first two start screens it found what the makers had not: lit muscles without a name, named muscles not lit, shares that add up to 85%.
- **What sits inside the body:** ten questions about a squat's picture missed both things the owner said first: the hips turn in the wrong place, and the trunk is one stiff piece.
  `tools/critic/joints.mjs <lift>` reads the 3D lifter's own joints, for free: hip joints 5 cm too far back against 11 measured adults, a low back that bends 0 degrees where 23 lifters bend 18.
  With `--look` it draws the joints over the deepest frame for one helper. A trial with only those numbers changed won a blind comparison, 6 of 10 against 4.
- **The muscle's place** (Dec 26): on 21 remarks of the owner's about nine pictures the judge had never met, its first three guesses a picture had 2 for sure and 5 in part, and **not one for
  sure of the 7 about how a body is built** (a biceps lit on the triceps side, a hole in the arm). New wording, close-ups, his past remarks as examples and one picture a judge changed nothing.
  Two answers, both beside today's judge, neither instead of it:
  - Plain code, `tools/critic/muscles.mjs`: how much of a muscle's color lands on the wrong side of the bone. The arm he objected to had 12% there, today's has none. An earlier try compared the
    chart of the muscles with the bones and passed that arm: the chart held, the skin did not. The 5% line is ours, from one known fault.
  - One reader asked only about place, outline and fibers: **2 of 4 remarks about the body on three old pictures, where the other three judges had none**; about light and color it had 0 of 4,
    they 2 in part. 7 of its 9 first guesses were things he never said. The same questions **with** an anatomy drawing (Gray 1918, plates 409 and 411, public domain) found the same two, so the
    drawing stays out. One person, one run each, and the questions were written after we knew where the judge was weak: only his next remarks can prove it. So it is told, and stops nothing.
    As `clip.mjs` hands it over, one file at a time with our own enlargements, it is close to what was scored but not the same.
  - **First test locked before he looked** (Dec 26): one new picture of the arm, three guesses each. He had one remark and wasn't sure of it. The body reader had it in part, on one reading of his words; today's judge
    missed it. Each also objected to the part he likes, which would have spoiled it. So the reader isn't shown to be better, and it stays on trial.
- **What no picture shows:** a drawing can be right in itself and wrong for the gear. `tools/critic/setup.mjs` holds our setup words and the drawn bench of every lift against what the
  maker says, text only, 93,000 tokens for all of them at once. Given the maker's page alone it put first what the owner had caught: a leg curl taught flat on a bench that declines 15 degrees.
- **Helpers aren't blank.** They start with recent owner messages their session has read. A "found it first" score taken after that is worth nothing, so each helper now lists what it
  had heard. The one blind read, before his words arrived: 3 of 7 for sure, a fourth in part.
- **Limits:** whoever wrote the questions had read all 52. One reading a file; matchers differ by about 4 of 30. Never caught: a number that dominates, an unfortunate likeness.

## Where the method comes from
Anthropic's guides on evals and agents (one judge per quality, a held-out set, people check the judge, noise before gains; `node tools/kit/docs.mjs find evals`),
heuristic evaluation (several evaluators find more than one, less each time), and *Replacing Judges with Juries* (arXiv 2404.18796: a panel works when it mixes
model families, which ours can't). Our own numbers overrule the panel here: one reader taking the looks in turn matched it at a fifth of the cost.

## Screens: one reader, seven ways of looking
`node tools/critic/eyes.mjs a.png b.png` prepares one ask for up to ten pictures of app screens; `merge` ranks the answers. Held against eleven catches of the owner on six screens: the quick look had 2 of the 8 on screens it saw, seven narrow readers with two remarks each 6 of 11, one reader with all seven ways and up to fourteen remarks a picture 8 of 11 at a seventh of the tokens. After his three misses became questions it had 10; those were taught, so only new remarks prove it. It is for screens: on 52 older catches, mostly moving lifts and maps, it had 10 where the clip reading has 32.

`node tools/critic/seen.mjs clip.mp4` is free: how many pixels head and knees move on a 1920 wide screen, and whether something vanishes in the clip or at its loop. Six good lifts pass; a curl whose head moved 0 pixels fails. Vanishing is proven on a planted case only.

A page that shows nothing within ten seconds fails now ("it opens"). Before, an empty 3D page passed as keeping every rule.
