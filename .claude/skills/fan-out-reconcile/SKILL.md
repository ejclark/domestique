---
name: fan-out-reconcile
description: For an open Domestique design problem, run 3-5 competing variants on separate local branches, score each blind on the frozen task bank and heuristics, and have a separate judge keep the winner and graft the best parts of the others. Use when there are several plausible designs and guessing would waste a round. Run by the orchestrating session (the one with the Agent tool).
---

# Fan out, then reconcile

Outcome: the best design the team can find this round ships, only if it
beats `main`, and we learn how many tries a win costs.

## Who does what
Builder subagents have **no subagent tool**. So the orchestrator (the session
with the Agent tool) spawns builders, then spawns blind riders and the judge
itself. Builders write their rendered screens and rider prompts to files and
report the paths; they never score their own variant.

## 1. Frame (orchestrator, 10 min)
- The problem as rider jobs and the task ids it should move (frozen bank;
  add new task ids for new jobs, never edit an old task's meaning).
- Phase: usually explore. Width: 3 variants by default; 5 when usage headroom
  is large (leftover weekly usage, many hours to reset); 2 when tight.
- Make the variants genuinely different (different idea, not different
  padding): e.g. voice-led, glance-led, cut-something, plus the owner's
  example read as a construct, plus one wild card.
- Baseline: render the same tasks from `main` first.

## 2. Build (parallel builders, `.claude/agents/builder.md`)
Each builder: a local branch `var/<problem>/<letter>` from current main, owned
files only, test-first, `npm test` green, **no push**. Then:
`node tools/ux-eval/render.mjs --ids <tasks> --out /tmp/fan/<letter>` and a
one-paragraph design note (what it bets on). Report branch, commit, paths.

## 3. Score (orchestrator spawns, blind)
- For each variant and the baseline, 3 fresh blind riders (new, owner, fader
  personas; `.claude/agents/blind-rider.md`) on the same prompt files. Shuffle
  which rider sees which variant; riders never see design notes.
- `node tools/ux-eval/score.mjs answers-<letter>.json --dry` per variant:
  trial rows stay out of `docs/ux-scores.csv`; only the shipped winner is
  scored without `--dry`.
- Heuristics per variant: `npm run audit`, replay for voice changes, Nielsen
  severities on misses.

## 4. Judge (fresh agent, `.claude/agents/judge.md`)
Input: scores per task per variant, baseline, design notes, screens, the
principles. The judge keeps one winner, lists grafts (a specific part of a
loser that fixes a miss in the winner), and vetoes any variant that gamed
the score. A graft is rebuilt on the winner's branch and rescored on its
tasks; it stays only if it holds.

## 5. Ship or drop
Ship only if the winner beats main on its tasks with no severity 3-4 and no
other task down. Push per `CLAUDE.md` (it merges main in and runs the full tests).
Delete the variant branches locally; never push them.

## 6. Log (always, even when nothing ships)
One row per variant in `metrics/variants.jsonl` (schema in `metrics/README.md`):
problem, variant, phase, tasks, pass and ease per variant, shipped true/false,
grafted-from, judge's reason. Tried vs shipped is the measure: if nearly every
fan-out ships its first variant, the width is wasted or the judge is soft.
