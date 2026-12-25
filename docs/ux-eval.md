# UX evaluation loop

How we measure whether a rider can use Domestique, cheaply and the same way
every round. Bar before a real ride: 90% task success, Single Ease Question
6+ of 7, no Nielsen severity 3 or 4 open.

## Pieces
- **Task bank**, `test/ux/tasks.json`: 30 frozen rider questions across the
  live ride, start, settings, after-ride summary and past rides. Each has a
  screen state, a persona (new rider, owner, fading rider), an answer key as
  regexes, and `evidence`: what the screen itself must show. Never edit a
  task's meaning; add a new id so scores stay comparable.
- **Prompts**, `node tools/ux-eval/render.mjs [--ids a,b] [--batch [15]] [--slice 5 --round R]`:
  renders each screen with the app's own code (real Coach, Workout, zone bars
  and summary) into `tools/ux-eval/out/`, with no key.
- **Answer on screen**, `node tools/ux-eval/evidence.mjs`: a one-second,
  rider-free check that each answer is on its screen at all. A test pins
  every answer that was on screen, so a cut that buries one fails `npm test`.
- **Scoring**, `node tools/ux-eval/score.mjs answers.json`: grades
  `[{id, answer, ease}]` and appends rows to `docs/ux-scores.csv`
  (`date,commit,task,persona,pass,ease,method`; method `blind` or `screen`).
  It prints task success with its 95% adjusted Wald interval and ease with a
  t-interval (`tools/ux-eval/stats.mjs`): a point over the bar with a lower
  bound under it is not yet met. Attempts by one rider are clustered, so the
  honest interval is wider still.
- **Ease** is the standard Single Ease Question (`tools/ux-eval/seq.mjs`):
  "How easy or difficult was it to complete this task?" 1 very difficult to
  7 very easy (MeasuringU; published average about 5.5). Rounds before Dec 19
  asked "how easy it was to find the answer"; MeasuringU found stem variants
  equivalent, `rounds.mjs` tags each round's `scale`, and
  `render.mjs --seq legacy` reruns an old round like for like.
- **Method**: skill `ux-research` (which method for which question, sample
  size, bias controls for AI riders); audit: `docs/ux-research-audit.md`.
- **Any bank**: render, evidence and score take `--bank <path>` to read
  another bank in the same format (default `test/ux/tasks.json`), so a bank
  kept outside the repo is measured with the same tools. Screen states a
  task can ask for are listed at the top of `tools/ux-eval/screens.mjs`.
- **Nightly**, `.github/workflows/nightly-ux.yml`: suite, page audit
  (severity 3-4 fails), replay riders' time in band against
  `test/ux/replay-baseline.json` (more than 5 points down fails), on-screen
  answers. Refresh the baseline with `node tools/ux-eval/nightly.mjs --write`
  when a change is meant to move it, and say why in the commit.

- **Picture rounds** (ADR 0044), for a drawn ride view: `view-shots.mjs` (pictures and the ride's facts, any checkout),
  a key writer who sees only the facts, `view-round.mjs prompt|grade`. Not comparable with text scores.

## When
- **Quick check**, after a change: `evidence.mjs`, then 3 personas (new,
  owner, fader) blind on the tasks for the screen you touched
  (`render.mjs --area live`).
- **Full round**, every 3 features: all 30 tasks, blind, in batches of 15
  (mixed personas), expert mode on at least one batch, plus the held-out
  slice (or the full held-out set on even rounds; see below).

## Who rides (personas, expert mode, group rides)
- **Library**, `tools/ux-eval/personas.mjs`: beginner, returning, owner
  (data rider), pro, tech-averse, older (poor eyesight), ux-expert. Each is
  laid over the task's bank persona and rides only tasks whose assumed
  knowledge it has (a pro never rides a "new" task; owner tasks hand over
  the owner's numbers; fading is a moment anyone can be in).
- **Mix**: `--batch` rotates personas by default, so each batch meets 4+
  people; `--bank-personas` gives the old fixed riders for a like-for-like
  rerun. `--personas beginner,tech-averse,older` rides each task once per
  fitting persona. Replies carry `persona`; score.mjs logs it and prints
  success and ease by persona. The tech-averse and older riders are early
  warnings: their low ease is signal, not noise.
- **Expert mode**, `--mode expert`: riders also return `friction:
  [{heuristic, severity, where, note}]` (Nielsen H1-H10, severity 0-4; the
  prompt carries a short primer). Score ignores it;
  `node tools/ux-eval/friction.mjs answers.json` ranks it (worst severity,
  then riders hit). Use on a full round, or when a task's ease is low and
  the reason isn't clear.
- **Group ride**, `node tools/replay/group.mjs --riders beginner,pro,tech-averse
  [--quick] [--mode hr] [--loss 0.1]`: 2-4 personas ride one workout, each
  with its own FTP and habit, sharing packets through duo.js. Per rider: in
  band, cues heard, contradictions, and partner-line clarity (shown, all
  named, no signal lost, steady 5 s, true to where partners are). Use after
  touching the group panel, duo.js or the coach. Not simulated yet: the
  coach says nothing about partners and riders don't react to each other.

## Sweaty-hand criteria (every round)
The rider is mid-effort, sweaty, one hand on the bars, glancing. Five
standing checks, defined once in `tools/ux-eval/sweaty.mjs`: expert riders
get them in their primer (`--mode expert`) and tag friction notes `S1`-`S5`;
`npm run audit` measures what a render can show.

| # | Check | Bar | Source | Measured by |
|---|---|---|---|---|
| S1 | Tap targets | mid-ride controls 48 CSS px tall or more; nothing under 24 px | Material 48 dp; Apple HIG 44 pt; WCAG 2.2 SC 2.5.5 (44 px) and 2.5.8 (24 px floor) | audit: `tools/audit/targets.mjs` (min-height, from the markup and stylesheets, while riding); experts |
| S2 | Contrast | text 4.5:1 night and day; colours with different jobs 20 dE apart, 10 for colour-blind riders | WCAG 2.2 SC 1.4.3; brand rubric R4 | audit (zones, colour jobs, line moods); `test/contrast.test.js` |
| S3 | One-handed reach | mid-ride controls low on the screen, in thumb reach; nothing needs two hands | Hoober 2013 (UXmatters): about half hold a phone one-handed | experts; deploy screenshots |
| S4 | Glance under a second | one primary instruction: the lines that say act agree; the acted-on number reads at 16 arcmin | ISO 9241-303; Nielsen H8 | audit: instructions-agree and size rows; experts |
| S5 | Voice first mid-effort | anything acted on mid-effort is also spoken | owner principle; car-navigation rule | experts; `tools/eyes-off/`, replay riders |

Limits: S1 reads `min-height`, not the height a layout happens to give, and
not width or spacing; controls drawn by script are not in the markup.
`npm run e2e` adds a rendered S1 check on the first-visit choices (height
48 px or more, on the first screen, no sideways scroll).

**The phone is the owner's: a Pixel 6 in Chrome** (412 × 915 CSS px, DPR
2.625, about 411 ppi; sources in `tools/e2e/devices.mjs`). He has no iPhone
(ADR 0014). Every check that assumes a screen uses it: the audit's arcmin
sizes (`tools/audit/vision.mjs`), e2e, pixel riders and deploy shots. Expert
and pixel riders imagine that phone in Chrome on Android, about 75 cm away
on the bike. The MacBook Pro browser (1512 × 860) is the second viewport,
for before and after a ride; e2e checks it nightly.

## Running a blind round
Riders drive a round's cost: each blind rider agent carries ~155k tokens of
fixed overhead (Dec 20 process audit; per-round totals in
`metrics/round-cost.jsonl`), so batches are 15 prompts and the held-out bank
runs as a rotating slice. Everything but spawning riders and judging the
misses is one script (`tools/ux-eval/round.mjs`, F-67), so the orchestrating
session spends two commands, not ~25 hand steps:
1. **Prep**: `node tools/ux-eval/round.mjs prep --round R --out <dir> --heldout <held-out tasks.json>`
   renders tuned (`--batch 15 --bank-personas --ask`), experts (`--mode
   expert --ask --batch 15`, mixed personas) and held-out into
   `<dir>/tuned|experts|heldout`, and writes `<dir>/spawn.json`: one entry
   per agent, marked `kind: panel|separate` (ADR 0029). Each tuned and
   held-out batch gets one **panel** agent that answers it as `--panel N`
   riders in turn (default 3: one skims, one reads every word, one is
   impatient) and writes one file each; experts get one separate agent per
   batch; and one **separate** rider (the one-file prompt, `check: true`)
   rides a panel batch rotated by round number as the independence check,
   wearing one panel rider's reading habit (rotated as the batch recurs).
   Agents = batches + 1 (`--panel 0` brings back separate riders). It prints
   the agent count and a cost estimate from `metrics/round-cost.jsonl`.
   Held-out: odd rounds run the **slice** (5 tasks spread across areas;
   `slice.mjs`), even rounds the **full set**: with 3 slices and slices
   only on odd rounds, each slice comes back every 6 rounds, and every task
   is seen at least every 2 rounds through the full set (`--full` or `--slice` overrides). The honest
   number is the full held-out set: `report --log` records each bank's size
   and whether the round was a slice on its `rounds.jsonl` row (`bank_size`,
   `slice`; `bank-size.mjs` is the one helper `rounds.mjs` and the lap card
   read), prep refuses a slice of a bank never run in full (run `--full`
   first), and the lap card's held-out
   bar check skips slices, so a slice score is a drift check on its own
   tasks, never compared with a full round.
   `--changed-since <sha>` (ADR 0028) narrows tuned and held-out to the
   tasks whose screen text or voice lines changed since that commit
   (`tools/ux-eval/changed.mjs`, the screen render as a virtual DOM) plus 3
   fixed unchanged tasks per bank as a drift check; it warns about changed
   files the render can't show. `changed.mjs --history 10` measures the
   expected saving on recent site commits.
2. **Spawn**: the session holding the Agent tool spawns one fresh
   blind-rider per `spawn.json` entry, passing `prompt` verbatim (no repo
   access, no memory of the keys; whoever wrote or read the keys can't be a
   rider). Each writes its JSON array to its `answer` path; a panel writes
   one per rider to its `answers` paths.
3. **Report**: `node tools/ux-eval/round.mjs report --out <dir> --commit <sha>`
   joins each part's replies into `all.json` (each panel rider counts as a
   rider), grades them with `score.mjs` (dry), and writes `<dir>/report.md` (success with 95% CI and ease per
   bank, per-task ease lowest first, misses with the failing must group and
   the answer quoted, expert severity 3+ with corroboration: the same task
   was hard for blind riders, ease 4 or under or a fail; riders' ideas by
   task) and `<dir>/findings-draft.jsonl`: candidate F rows under the
   severity rule (one rider stays `candidate`; two riders, a held-out miss
   or severity 4 opens it; only blind fails count as riders, and blind
   riders finding an expert's task hard is noted as `corroboration` but
   leaves it a candidate until a second rider or a reviewer confirms).
   Its **Independence check** (ADR 0029, amended after review ab0f8b9)
   flags the separate rider's pass/fail disagreeing with the panel majority
   more often than chance allows at that sample size (p < 0.05), and its
   success or ease gap to the matched panel rider or the panel mean when the
   gap pooled across rounds (`rounds.jsonl` `independence`) has a 95%
   interval clear of zero (10+ tasks); one round's gap is never a flag. Word
   overlap is shown only. Each flag is a candidate process row in the draft;
   a flagged batch reruns with `--panel 0` before its scores are trusted.
4. **Review the draft**: read the misses (the keys are lenient), merge rows
   that repeat an existing finding, fill `where`, `stream` and blind rows'
   severity, drop `draft`. The tool never appends findings.
5. **Append and log**: append the reviewed rows to `metrics/findings.jsonl`,
   then `round.mjs report --out <dir> --commit <sha> --log --tokens T`
   (T: the riders' total tokens, or `tuned=N,heldout=N,experts=N`) appends
   the blind rows to `docs/ux-scores.csv` (panel riders as method
   `blind-panel`, read as blind everywhere, their interval on the effective
   sample: one observation per task per panel), folds `rounds.mjs` and writes the
   round-cost rows. It refuses a partial round (`--partial` to override),
   one with an open independence flag (`--accept-flags "<reason>"`, kept on
   the round's row) and a round already logged at that date and commit. Expert answers feed
   friction only, never scores. Then fix, and rerun the same tasks.

A rider's start-load budget is bytes per task (`rider_bytes_per_task` in
`metrics/budgets.json`, ADR 0029): the largest tuned batch's bytes over its
tasks, plus `blind-rider.md` and the panel prompt once
(`node tools/metrics/context.mjs`).

Limits: prompts are text, so colour, size and motion aren't tested here
(the page audit and live checks cover those); the regex keys are lenient by
design, so read the failing answers, not just the percentage.

Render changes (the text riders read follows the page; a change here starts a
new baseline for the screens it touches):
- Dec 20 (F-61): the start screen after the first visit shows the intent
  tabs on Ride and no practice row (the Ride path hides it, ADR 0026, until 0054, since
  5c71178), and a sensor row's hint only where the page shows it (the next
  thing to fix, or a sensor that's paired but silent). Start-task text rounds
  from 5c71178 to this change read a render that lagged the page; compare
  start tasks only within one side of it. Still lagging: the workout list,
  which the page folds to the picked card (P-343; fixed in round 12, next line).
- Dec 21 (round 12): text a closed fold hides (the workout list behind Change workout, every
  "tap to open" section, More) now comes last, under "[Not on the screen until tapped open]", and a
  summary task hears the closing voice line, as the page does. `render.mjs --page`, or `glance: true` in
  a task's state, drew a live workout step as Bars, the page's default view from 07f9e11 to Dec 22; the held-out
  v3 bank uses it, the frozen bank's live tasks still read the old Focus panels until a judge re-keys
  them (P-364). Compare start, summary and held-out live tasks only within one side of this change. Bars' picture
  is put into words for text riders ("runs past the target box"), which a phone rider has to see for
  themselves, so text scores on Bars lean easy; the glance and pixel rounds judge the picture.
- Dec 23 (ADR 0068): Bars is gone, so `--page` and `glance: true` now read Overview, the view a ride opens on, on
  every live ride: a step, a free ride and a lost sensor. The page's own code draws it (`src/cluster-views.js`) and the
  prompt reads that drawing, with a line in words for each zone strip, the step's bar and its ticks. A partner's row is in
  Riders, listed as a swipe away. Compare held-out live tasks only within one side of this change, and re-check their
  keys first: they were written against Bars.
