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
- **Prompts**, `node tools/ux-eval/render.mjs [--ids a,b] [--batch 10]`:
  renders each screen with the app's own code (real Coach, Workout, zone bars
  and summary) into `tools/ux-eval/out/`, with no key.
- **Answer on screen**, `node tools/ux-eval/evidence.mjs`: a one-second,
  rider-free check that each answer is on its screen at all. A test pins
  every answer that was on screen, so a cut that buries one fails `npm test`.
- **Scoring**, `node tools/ux-eval/score.mjs answers.json`: grades
  `[{id, answer, ease}]` and appends rows to `docs/ux-scores.csv`
  (`date,commit,task,persona,pass,ease,method`; method `blind` or `screen`).
- **Any bank**: render, evidence and score take `--bank <path>` to read
  another bank in the same format (default `test/ux/tasks.json`), so a bank
  kept outside the repo is measured with the same tools. Screen states a
  task can ask for are listed at the top of `tools/ux-eval/screens.mjs`.
- **Nightly**, `.github/workflows/nightly-ux.yml`: suite, page audit
  (severity 3-4 fails), replay riders' time in band against
  `test/ux/replay-baseline.json` (more than 5 points down fails), on-screen
  answers. Refresh the baseline with `node tools/ux-eval/nightly.mjs --write`
  when a change is meant to move it, and say why in the commit.

## When
- **Quick check**, after a change: `evidence.mjs`, then 3 personas (new,
  owner, fader) blind on the tasks for the screen you touched
  (`render.mjs --area live`).
- **Full round**, every 3 features: all 30 tasks, blind, in batches of 10
  (mixed personas), expert mode on at least one batch.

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

## Running a blind round
1. `node tools/ux-eval/render.mjs --batch 10`.
2. Give each `batch-N.md` to one fresh rider (a new subagent with no repo
   access and no memory of the keys). Whoever wrote or read the keys can't
   be a rider.
3. Join the JSON replies into one array; `node tools/ux-eval/score.mjs answers.json`.
4. For each fail or ease under 6: what the rider got wrong, its severity,
   the owning stream. Fix, then rerun the same tasks against this score.

Limits: prompts are text, so colour, size and motion aren't tested here
(the page audit and live checks cover those); the regex keys are lenient by
design, so read the failing answers, not just the percentage.
