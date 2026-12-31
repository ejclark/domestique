---
name: retro
description: Take waste out of the Domestique agent kit - growing briefs, unused skills, repeated steps, rework, a release check that got slow. Use when a round felt slow, a brief or skill got long, or the owner says the process is in the way. It takes away before it adds.
---

# Retro

Outcome: the kit is shorter or the release check catches more, and nothing new has to be kept alive (ADR 0117).

## 1. Measure (2 min)
`node .claude/kit-check.mjs --days 7`: brief sizes and growth, rework, phase tags, structural commits with no ADR. How long the release
check takes and what stopped it: GitHub's own runs of `test-and-deploy`.

## 2. Ask of each piece
- **Would somebody have to keep it alive?** Then it goes into the release check, where it blocks, or it goes.
- **What did it catch?** Nothing in 20 tries: take it out, or put it on the bench (`tools/loop/bench.mjs`).
- **Does it still catch what it was built for?** Put the fault back and see (`tools/chaos/ride/fixed.mjs --plants`,
  `tools/layout/screen-checks.mjs --planted`, `tools/evals/plant.mjs`).
- **Brief growth**: every added line must have prevented a real miss. Move detail down a level or cut it.
- **Rework**: which check would have caught it before the push? A test, not more prose.
- **Stronger model**: where a step says *how* and an outcome would do, state the outcome and the check that proves it.
- **Owner time**: did he have to say anything twice?

## 3. Act
Small and safe: a draft now, commit subject starting "Kit:". Anything else that is real: a GitHub issue. The rest is let go, the same day.
Merge LESSONS rules that say the same thing (keep every cited id); the index stays under 5,000 bytes (`lessons.mjs --check`). Rules in `docs/lessons/` that say the same become one file.
