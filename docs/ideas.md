# Ideas

Every idea the owner drops, and our own competing ones, with what became of
each. References (another app, a screenshot, a video) go through `absorb`
first; results in `docs/absorb/`.

When he drops one: write it down at once in his words, no questions back. His
example is a construct to extract, not a spec: name the rider job it stands for,
then a variant or two and **one competing idea of ours** that solves it another
way or argues the opposite. Wargame each against the principles, a new, an
owner and a fading rider (mid-ride and after), the brand rubric, and what it
pushes off the screen. A risky one ships as an experiment first: off until
switched on in Settings (ADR 0068), with what it must prove and by when. When to
come back to him: `CLAUDE.md`, "Talking to the owner". When it is next, open one issue
per stream it touches (by files, label `flow: queued`, titled with its id) and note it in the row.

Ids: **I-n** for the owner's ideas, **O-n** for ours. Never renumber.
Status: `new` → `shaped` → `queued` (issue open) → `building` → `kept` |
`changed` | `dropped`. Rank = expected movement x confidence / cost
(S=1, M=3, L=8).

## Format
```
### I-n: <short name>  (YYYY-MM-DD, status, phase, stream, issue #)
> "<his words, verbatim>" (where he said it)
- Construct: <the rider job or principle behind the example, one sentence>
- Variants: <V1>; <V2>. Ours: O-n <competing idea>
- Wargame: <one line per thing that failed: principle, persona, brand>
- Score: moves <task ids> by ~<pts>; confidence <0.2-1>; cost <S|M|L>; rank <n>
- Absorb: docs/absorb/<name>.md (if a reference)
- Outcome: <kept / changed how / dropped, and the data that said so>
```

## Ideas

### O-1: Next step on each workout  (2026-12-19, shaped, explore, W3+W0, -)
- Construct: before a ride the rider knows which workout is the right push
  and, after it, that they moved forward (TrainerRoad's Progression Levels,
  absorbed with a transparent rule of our own).
- Variants: picker rows with "next step %" and Today's push; summary line
  only. Ours instead of a 1-10 scale: show the % of targets last held.
- Wargame: no sourced detraining rule, so no silent decay (shows "last ridden"
  instead); picker must stay glanceable for a new rider (prog-02).
- Score: moves new tasks prog-01..04 (not yet in the bank); confidence 0.5;
  cost M; rank pending.
- Absorb: docs/absorb/trainerroad-progression-levels.md
- Outcome: -

### O-2: Overrule to teach  (2026-12-19, shaped, explore, W3, -)
- Construct: the coach learns the rider's own weekly pattern in the open
  (rider research theme 1: "it never learns my 3-day block").
- Variants: suggest a rule change after 3 overrules with a shared pattern;
  or just show "you overruled Tuesdays 3 times" and let the rider edit.
- Wargame: needs R1 first; three is our own threshold, labelled so; must
  never scold an overrule (fading rider).
- Score: moves today-* by ~10; confidence 0.4; cost M; rank 1.3.
- Absorb: docs/absorb/adaptive-plan-with-reasons.md
- Outcome: -

### O-3: Receipts  (2026-12-19, shaped, explore, W0+W6, -)
- Construct: every coach claim can be checked against the seconds that made
  it (rider research theme 6: confident AI claims nobody can verify).
- Variants: tap a summary line to highlight its stretch on the trace; or a
  "show me" voice reply after the ride.
- Wargame: trace must stay readable on a phone; claims without a time span
  (anchors) fall back to the source tap.
- Score: moves summary tasks by ~15; confidence 0.5; cost M; rank 2.5.
- Outcome: -

### O-4: Lap card as a climb  (2026-12-19, shaped, explore, kit, -)
- Construct: the owner reads progress as a pattern, not a table; the bar's
  rungs are a climb he can see from the couch (his "dashboards for me convey
  concepts").
- Variants: a Pulse panel drawing the rungs as climb categories with today's
  checks as riders on the slope; or a weekly image on the check-in card.
- Wargame: must not become a vanity chart; every mark answers "how close are
  we, and what's in the way" (every visual has a purpose).
- Score: moves owner touches (fewer re-briefs); confidence 0.5; cost S; rank 1.5.
- Outcome: -

### O-5: A rider persona built from the owner's reactions  (2026-12-19, shaped, explore, W1, -)
- Construct: the synthetic panel should predict the one real tester; when
  he and the panel disagree, the panel is wrong for him.
- Variants: an "owner-proxy" blind rider briefed only from his logged
  reactions (private), scored on whether it calls his past verdicts; or
  weight existing personas by their agreement with him.
- Wargame: briefs stay in the project folder (ADR 0003); a proxy can't stand
  in for a real ride, only rank what to show him first.
- Score: moves panel-vs-owner agreement; confidence 0.4; cost M; rank 1.0.
- Outcome: -

### I-1: Opportunities without friction  (2026-12-19, kept, explore, kit, -)
> "Frustration points are good, recognition for where there is opportunities doesn't require friction" (Domestique channel, learning loop thread)
- Construct: the loop must look for openings in what works and what's
  unused, not only in what hurts; growth can't wait for zero friction.
- Variants: a grow lane served every lap; opportunity rows beside findings.
  Ours: O-4, O-5 compete in that lane.
- Outcome: kept. next.mjs ranks fix and grow lanes; P-n opportunity rows in
  metrics/findings.jsonl; ADR 0011 amended.


### O-6: Hold the band  (2026-12-21, queued, explore, sketch, -)
> "Queue those two" (Domestique channel, Dec 21, on our game ideas)
- Construct: reward doing what the workout is for, never just going harder.
- Variants: a streak meter that fills while you stay in the target band and
  drains, not resets, when you leave it; scored by the step's intent (on a
  zone 2 ride, staying low is the win; over the band counts as a miss).
- Waits on: a view to live in and Eric's sign-off. It was to be drawn into
  Bars, which left on Dec 23 (ADR 0068); Overview's zone strip is the nearest.
- Score: moves live-01/06 ("am I where I should be?") and ride fun; confidence 0.5; cost M; rank 1.7.
- Outcome: -

### O-7: Beat your ghost, as the headline game  (2026-12-21, queued, explore, sketch, -)
> "Queue those two" (Domestique channel, Dec 21)
- Construct: race your own line from the last interval or last ride; the lab
  ghost already graduated, so it becomes the game you see first.
- Variants: ghost marker on Overview's power strip or the Loop; ahead/behind in
  seconds or watts. Same rule as O-6: beat the ghost inside the band.
- Waits on: same as O-6.
- Score: moves ride fun and repeat use; confidence 0.5; cost M; rank 1.7.
- Outcome: -

### O-8: Backlog games (not queued)  (2026-12-21, new, explore, -, -)
- Records live: "2 W from your best 3 minutes" from the power curve.
- Segment PR hunts (Eric's idea, P-355): drawn on the Loop.
- Weekly quests tied to training load that never punish a planned rest day.
- Group races scored in each rider's own zones, so mixed fitness stays fair.

### O-9: Our own watch app for lifting  (2026-12-22, new, explore, strength, -)
- Construct: one press starts the watch and the workout together, and each count shows up as the set ends.
- Variants: a small Garmin (Connect IQ) app that records Strength and hands sets to the phone; or one that only starts
  the built-in activity. Ours: ADR 0042's file import, which needs one extra start and arrives after the lift.
- Wargame: a second codebase in Garmin's own language, a developer key and a store listing or side-load; whether an app
  can use Garmin's own rep counter is not checked, and without it we would count reps from the raw motion ourselves.
- Score: confidence 0.4; cost L (weeks, not days). Only once the import has held up over a few real lifts and the extra
  start is what gets forgotten.
