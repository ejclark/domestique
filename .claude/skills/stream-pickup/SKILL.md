---
name: stream-pickup
description: Start or resume a Domestique workstream from its GitHub issue. Use at the start of a builder session, or when told "pick up W2" or "work on issue #4". Plans one round, builds test-first, pushes, logs.
---

# Stream pickup

Outcome: one round shipped on your stream that moves its target on the task
bank, with no collisions and a log line someone else can learn from.

## Orient (read, don't skim; ~5 min)
1. The issue: `gh api repos/ejclark/domestique/issues/<n>` and its comments.
   It gives owned files, target and flow label. Your files are the only ones
   you edit. Phase: explore if the capability is new to the app, else exploit.
2. The Rules index at the top of `LESSONS.md` (open an entry when its rule
   applies) and the last 5 lines of every stream log, so you don't repeat a
   miss or collide with a push in flight.
3. The latest per-task scores for your screens: `docs/ux-scores.csv`, and the
   split in `/mnt/project-files/domestique/task-split.md` if present. Aim at
   the misses, worst severity first.
4. `metrics/README.md` and your stream's recent rows in `metrics/rounds.jsonl`.
5. Owner ideas slotted to you: `docs/ideas.md` rows with your stream, status
   `queued`.

## Plan one round
Pick the one or two changes with the most task-success or ease movement per
hour. Write the plan in three lines: tasks it should move, the test you will
write first, how you'll check it live. If it's an open design question with
several plausible answers, use `fan-out-reconcile` instead of guessing.
Set the issue's label to `flow: building` if it isn't.

## Build
- Failing test first in `test/acceptance/<stream>.test.js` or a unit test,
  with the answer key worked out from the source or the code's documented
  rule, both sides of every edge (59.9 s and 60 s).
- Build until green. Pure functions for screen lines; test both coaching modes.
- After a logic change: `node tools/mutate/run.mjs src/<file>.js`.
- `node tools/ux-eval/evidence.mjs` must not lose an answer.

## Ship
- Push rule in `CLAUDE.md`. One small commit per idea, `Refs #<n>`,
  `Phase:` trailer.
- Measure with `scored-loop` (quick check after a change, full round every 3
  features). Keep the change only if scores hold or rise.
- Log one line per push to your stream log (format in `docs/agent-kit.md`),
  and one row per round to `metrics/rounds.jsonl` per its README.
- Add a numbered `LESSONS.md` entry for every miss, then cite its id under
  the matching Rules theme (merge into a line that says it). Comment a short round summary on the
  issue; move the label to `flow: testing` or `flow: live` when it is.

## Stop and hand back when
The next step needs a file you don't own, a blind rider or judge you can't
spawn (write the prompts to files and say where), money, an account, or an
owner decision. Say what you finished, what is in hand, and the one question.
