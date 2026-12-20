---
name: scored-loop
description: Measure a Domestique change the same way every round - task bank, blind riders, Nielsen severity, then a system-level (sensei) review that can overrule literal verdicts and veto score-gaming. Use after any change a rider would notice, and for a full round every 3 features.
---

# Scored loop

Outcome: a comparable number (task success, ease) per task, the misses with a
severity and an owner, and a verdict on whether the change made the whole app
better, not just the score. Method details: `docs/ux-eval.md`; which method, sample and
instrument for the question, and AI-rider bias controls: skill `ux-research`.

## Levels
- **Quick check** (after a change): `node tools/ux-eval/evidence.mjs`, then
  3 blind personas (new rider, owner, fader) on the tasks for the area touched:
  `node tools/ux-eval/render.mjs --area <live|start|settings|summary|history>`.
- **Full round** (every 3 features, or before a real ride), scripted (F-67):
  `node tools/ux-eval/round.mjs prep --round R --out <dir> --heldout <bank>`
  (tuned, expert and held-out batches, slice on odd rounds, full set on even;
  tuned and held-out ride as one panel agent per batch, plus one separate
  rider as the independence check, ADR 0029; writes `spawn.json`) → spawn
  one blind-rider per entry, `prompt` verbatim →
  `round.mjs report --out <dir> --commit <sha>` (`report.md`, dry
  `findings-draft.jsonl`; a flagged Independence check means rerun that
  batch with `--panel 0`) → review the drafts and append them yourself (the
  tool never does) → `report ... --log --tokens T` (scores, rounds, cost).
  Log riders' good ideas with `tools/loop/spark.mjs --source rider|expert`;
  also `npm run audit` and `node tools/replay/run.mjs --all --md`. Details:
  `docs/ux-eval.md` "Running a blind round".

## Blind riders
- A rider is a fresh agent (`.claude/agents/blind-rider.md`) that reads one
  prompt file and replies with JSON. Whoever wrote or read the answer keys
  can't be a rider, and riders never see the repo.
- Only the session that holds the Agent tool can spawn riders. A builder
  without it runs `round.mjs prep`, puts the `spawn.json` path in its report,
  and stops.
- `round.mjs report` joins replies and grades them; a one-off quick check can
  still use `node tools/ux-eval/score.mjs answers.json` (appends to
  `docs/ux-scores.csv`, method `blind`).

## Read the misses (the regex keys are lenient; read answers, not just %)
For each fail or ease under 6: what the rider concluded, why the screen led
there, Nielsen severity (0 none, 1 cosmetic, 2 minor, 3 major, 4 catastrophe;
judge frequency x impact x persistence), the owning stream by files. Severity
3-4 blocks shipping; file it on the owner's issue.

**Severity rule.** A severity 3 that one rider found goes in
`metrics/findings.jsonl` as `status: "candidate"`; it counts toward the bar
only once a second rider (another persona, or the same persona in a later
round) or a reviewer (the sensei, a judge) confirms it: append the same id
with `status: "open"` and `confirmed_by`. A held-out blind miss, or two
riders in the same round, is open from the start; so is any severity 4.
Each round, re-test open candidates: confirm, lower the severity, or mark
them `wontfix` with why. `npm run loop` lists candidates apart.

## Sensei review (system level, after the numbers)
One reviewer who did not build the change reads the before/after screens and
scores and answers:
1. Did the whole app get better for a rider mid-effort, or did one task rise
   by burying another answer, adding a word the key happens to match, or
   moving text where the renderer sees it but a glancing rider won't?
   That is **score-gaming: veto it**, whatever the number says.
2. Did a literal fail actually describe a better outcome (rider did the right
   thing for a reason the key didn't foresee)? Overrule it and note why.
3. Principles: every visual has a purpose, one color one job, sourced, voice
   and screen agree, brand rubric not lowered.
Verdict: keep, keep with fixes (list), or revert. Record it in the round's
`metrics/rounds.jsonl` row.

## Close the round
Keep only changes whose tasks hold or rise against the previous score.
Update `/mnt/project-files/domestique/task-split.md` if you own W1, a
`LESSONS.md` entry per miss, and the stream log line.
