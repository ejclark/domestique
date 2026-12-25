# Absorb: TrainerRoad Progression Levels

Reference: TrainerRoad's Progression Levels, Workout Levels and difficulty
labels (part of Adaptive Training). Chosen as the absorb skill's first
wargame because it is well documented and our research backlog already ranks
"zone levels" 6th (`docs/research-backlog.md`). Phase: **explore**. Dec 19,
2026. Status: design only, not slotted; to be scored in `docs/ideas.md`.

## 1. Outcome: what it does for its rider
Jobs:
- **J1** When I pick today's workout, I want to know which one is the right
  push, so I train hard enough to improve without failing it.
- **J2** When I finish a hard workout, I want to see that I moved forward,
  so progress feels earned and I keep coming back (natural gamification).
- **J3** When a workout goes badly, I want the next one adjusted, so one bad
  day doesn't turn into a string of failed workouts.

Acceptance criteria (a blind rider can check each from the screen or voice):
- A1 Before a ride, the rider can name the workout that is the right push
  today and how it compares with what they last completed.
- A2 After a clean ride, the rider can say what moved up and by how much.
- A3 After a struggle, the rider can say what changed for next time and why.
- A4 A rider with no history understands there's no level yet and what to do.

What it *shows* (a 1-10 number per zone, colored labels on every workout) is
not the outcome. The outcome is a fair, visible answer to "what am I ready
for, and did I get closer?"

## 2. Working theory of the black box
| Part | How it seems to work | Known or guessed |
|---|---|---|
| Per-zone ability | Seven levels, one per power zone, each 1 to 10; 1 baseline, 10 the most at a given FTP | Known [T1] |
| Per-workout difficulty | Each workout has a level 1-10 within its zone, from repetitions, interval length and recovery, via an unpublished machine-learned formula | Known that it exists; formula not public [T2] |
| Labels | Workout level vs your level: below (easy), at or just above (productive), further above, much further above, far above (not worth attempting) | Known in words, no numeric cut-offs published [T3][T4] |
| Rise | Completing a workout whose level is above yours raises your level in that zone; by how much isn't published | Known direction, guessed size [T1] |
| Fall | Struggling lowers it slightly; long time off lowers it (detraining) | Known direction, no rule published [T1] |
| Struggle signal | Post-workout survey, five ratings from Easy to All Out; pausing during work intervals counts as a struggle | Known [T4] |
| FTP change | FTP up: levels drop in proportion, so workouts don't jump in difficulty; FTP down: levels unchanged | Known [T1] |
| Next workouts | Upcoming plan workouts are swapped for ones judged more effective | Known that it happens [T4] |

The core loop is simple: a difficulty score per workout, an ability score per
zone, a gap between them that becomes a word, and a feedback rule. The
proprietary part is the workout scoring, which we can't and shouldn't copy.

## 3. Map to Domestique
- **Have:** `src/difficulty.js` already keeps a level per plan (85-115% of
  targets), nudged mid-ride by the rider's choices (+2% harder, -3% easier)
  and each interval's verdict (+1% strong, -2% weak), saved for next time.
  That is a live, richer struggle signal than an after-ride survey. `plan.js`
  has five workouts, each one zone (tempo Z3, sweet spot Z3-Z4, threshold Z4,
  VO2 Z5, plus Steady). `history.js` keeps real rides. `trained.js` names the
  zone a ride trained.
- **Can't support honestly:** a 1-10 difficulty across hundreds of workouts
  (we have five), a detraining rule (no source we've read gives one we can
  state), plan rewriting across weeks (no calendar plan).
- **Different for our riders:** voice-led and glance-first mid-ride; Peloton
  resistance isn't app-controlled, so "too hard" shows up as weak intervals
  and easier choices, not ERG spirals; one rider's own history only.

## 4. Domestique-native design: "Next step" on each workout
Mechanic absorbed: ability per zone vs difficulty per workout, a word for
the gap, and a fair feedback rule. Expression ours, with a rule we can state.

- **The number is ours and transparent:** a workout's level is the share of
  its written targets you last completed cleanly (e.g. "104%"), which
  `difficulty.js` already computes. No invented 1-10 scale.
- **Clean** = every work interval met (no `weak` verdict), no "easier" choice,
  no stop mid-interval. Clean ride: next time starts one step up (+2%, the
  existing harder nudge). Struggle: next time starts where the ride ended
  (already eased by the in-ride nudges). Shown and spoken as the reason.
- **Picker words** (Wind Tunnel voice, plain): each workout row reads
  "Threshold 3 × 8 · next step 106% · you held 104% on Dec 12". Rows never
  done read "No level yet: starts at the plan as written". One row is marked
  **Today's push** (lime, its one job: on target): the zone you've ridden
  least recently among those with a clean last ride, else the one with no
  level. Cyan stays the plan.
- **No decay we can't source:** instead of silently lowering levels after
  time off, the row says "last ridden 2 weeks ago" and the first interval's
  verdict does the adjusting. (Honest difference from the reference.)
- **FTP change:** keep absolute watts: new level = old level x old FTP / new
  FTP, clamped to 85-115%, and say so once ("FTP up 5%: levels rescaled, same
  watts"). This follows the reference's stated intent [T1], in our words.
- **After the ride:** one summary line: "Threshold: next time 106% (+2%), all
  three blocks held" or "Threshold: stays at 101%, eased after block 3".
- **Displaces:** nothing mid-ride; adds one line to the summary and a word
  per workout row. Brand rubric: raises R6 Proof (the rule is visible) and R1
  Promise ("sets your pace"), adds no new asset.
- **Not copied:** their level scale, label names, colors, formula and copy.

Owners: `difficulty.js` and `plan.js` are in no stream yet (assign to W4 or
W3); the picker rows are W3 (`start-steps.js`, `start.css`); the summary line
is W0 (`summary.js`); new task screens need W1 (`tools/ux-eval/screens.mjs`).

## 5. Test that proves the outcome
New task-bank tasks (new ids; questions phrased as rider jobs, not as the
feature, so a design that hides the answer can't pass by wording):

| id | Persona | Screen state | Question | Answer key (must) |
|---|---|---|---|---|
| prog-01 | owner | Start, workout picker; threshold last clean at 104% on Dec 12, VO2 last struggled | "Which workout should I do today, and is it harder than last time?" | threshold (or 3 x 8); 106% or 2% harder |
| prog-02 | new | Start, workout picker, no rides | "How hard will these workouts be for me?" | plan as written / 100%; adjusts as you ride |
| prog-03 | fader | Summary after threshold, block 3 weak, chose rest | "Will next time be easier or harder, and why?" | stays (101%) or easier; block 3 / took the rest |
| prog-04 | owner | Summary after clean VO2 | "Did I make progress?" | VO2 up; 2% / next step |

Unit tests (answer keys, both sides of each edge): clean vs one `weak`
interval; an "easier" choice at any point; FTP 200 to 210 W rescales 104% to
99% (104 x 200 / 210 = 99.05); clamp at 85% and 115%; "last ridden" at 13
and 14 days ("13 days ago" vs "2 weeks ago"). Pass: blind riders 90%+ and ease 6+ on prog-01..04,
no severity 3-4, `evidence.mjs` finds each answer on screen.

## What the wargame taught the skill
1. The black box was partly proprietary (an unpublished ML formula). The
   right move was not to imitate its output but to state our own rule,
   which became a strength (R6 Proof). Added to the skill: when a part is
   proprietary or unsourced, design a transparent rule or show the raw fact.
2. One page never had the whole story: the label definitions were on a
   third page, and the survey on a fourth. Added: log which claim came from
   which source, and what each page did *not* say.
3. The first task drafts asked "what's my threshold level?", which presumes
   the design. Rewritten as rider jobs. Added: test questions are jobs, not
   feature names.
4. Most of the mechanic already existed (`difficulty.js`). Added: find the
   smallest slice that proves the outcome with today's code and data, and
   name the owning streams, including unowned files.
5. Their words are their copy: "Breakthrough", "Progression Levels". Added
   names and label sets to the do-not-copy list.

## Sources
- T1. TrainerRoad blog, Progression Levels: what they are and how to use them. https://www.trainerroad.com/blog/progression-levels-what-they-are-and-how-to-use-them/ (seven levels, 1-10, rise, fall, FTP rules; does not give label cut-offs or the survey)
- T2. TrainerRoad support, Workout Levels. https://support.trainerroad.com/hc/en-us/articles/360061003592-Workout-Levels (1-10 per zone; repetition, interval length, recovery; formula from machine learning, unpublished)
- T3. TrainerRoad blog, Introducing Workout Levels. https://www.trainerroad.com/blog/introducing-workout-levels-a-new-way-to-understand-a-workouts-difficulty/ (the difficulty labels in words)
- T4. TrainerRoad support, Adaptive Training overview. https://support.trainerroad.com/hc/en-us/articles/4404060687387-Adaptive-Training-Overview (survey, pauses as struggle, workout swaps, labels; read from a stored copy)
