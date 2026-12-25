# The critics: what they catch, and how we know

Two fresh readers live through a lifting workout before it ships (`tools/critic`, skill `critic`, ADR 0083). This page says how
that pair was chosen on Dec 24, so the next change to it is measured the same way.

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
