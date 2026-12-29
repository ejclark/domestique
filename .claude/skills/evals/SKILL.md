---
name: evals
description: The life cycle of every eval in Domestique (code sweeps, screen scripts, blind riders, model judges, task banks) - what one is made of, which grader to pick, when each layer runs, and how to demote or retire one without losing what it guarded. Use when a bug or design fault needs a check so it can't come back, when choosing what to run after a change, when evals cost too many tokens or always pass, when one looks stale, and before deleting, rewriting or re-keying any eval, task, key or grader. Sample sizes and rider bias are in ux-research; running a blind round is scored-loop.
---

# Evals

Outcome: what we promise a rider is guarded by the cheapest check that can
catch it breaking, and no guarantee disappears without a note.

Start with `node .claude/skills/evals/scripts/stale.mjs`: what is overdue, too easy
or lost. `registry.json` beside this file has one row per eval.

## What it costs
Code graders cost no tokens, so never drop one to save tokens. An agent costs about
180k, nearly all start-up; an extra screen about 2k. So the lever is how many agents run
and how often: put a job's screens in one agent, and cut tasks only to remove an agent.

## Anatomy
- **Case**: Given / When / Then, from a real failure (an F-n, a sha, a ride).
- **Key**: what passes, pass or fail, one question per criterion, written
  before anyone sees an answer.
  Then beat it: what wrong answer would also pass, and what right one would fail?
- **Proof**: it fails on the bug it is for. Run it on the commit that had the
  bug, or plant the bug (`tools/evals/plants.json`). A check nobody has seen fail is decoration.
- **Name**: the test names its finding as F-n (the bug museum skips P-n), so deleting it fails the push.
- **Row** in `registry.json`: what it guards, why, when it runs, cost, status.

## Pick the grader: the first that can see the fault
1. Code over outputs: a value, a relation between two runs, a rule that always holds (`tools/evals/`).
2. A browser script: distance, movement, contrast, what is on the first screen (`tools/layout/screen-checks.mjs`, `tools/audit/`).
3. One fresh reader, one plain question, the pictures: "does this look right?" (ADR 0069).
4. Blind riders with keys: "can they do it?" (`scored-loop`).
5. The owner's ride. It outranks the rest.

Not every fault earns an eval. Fix it; write one when it came back, when it
would hurt mid-ride, or when nothing else would notice. A judge model's score
counts only once it agrees with the owner's own calls on the same samples.

## When each layer runs (`run` in the registry)
| run | when | what |
|---|---|---|
| push | every push, inside `npm test` | free and fast: a 4 s slice of the voice sweep, the bug museum. Keep the gate well under its 5 minutes |
| release | in the release check, job `faults`, where it blocks | free, about a minute: browser scripts. A fault that would hurt mid-ride belongs in the rehearsals that block a release (`tools/e2e/`) instead, if it adds only seconds |
| change | only when a file it guards changed | the matching code suite (`tools/evals/run.mjs --suite <id>`, minutes; `--record` so the next change has something to compare with); riders only for the changed screens (`round.mjs prep --changed-since`) |
| wide | when the bar is in question, or the model behind riders changes | full blind round |
| ride | after his ride | his answers; each miss becomes a finding, then a case |

## Life cycle
1. **Add**: grader, key, proof, row.
   **Read**: the failures one by one before you report a rate, since the grader may be what's wrong; and
   compare two runs only on the same samples (`resampled`).
2. **Graduate**: a capability case at 100% in two recorded runs becomes a regression case. 100% is a regression case's job, never a reason to cut it.
3. **Demote** (run it less often): a token-costing case that never fails. First make sure
   the streak was earned on today's screens: `node tools/ux-eval/changed.mjs --from <sha last scored>`.
   If its screen changed, the old passes prove nothing: score it once more, then demote.
   A held-out bank is never demoted: after two rounds it joins the tuned bank and a fresh one takes over (ADR 0015).
4. **Retire**: what it guards is gone, or another eval has been shown to catch the same fault. Set
   `status: "retired"` (or `parked` if it may return) with a `note`: the date, why, and what guards it now, or
   "nothing". The row stays; one case of a suite goes in the row's `dropped`. A case that
   fails because the app has the fault is doing its job: fix the app or ask, don't drop it. Do it in its own commit, never inside a clean-up, and
   if nothing guards it now and a rider would feel it, ask the owner first.
5. **Refill**: a hidden set is spent once it has decided something. New ones come from rides and
   riders' feedback, each with the commit it was seen on. His words and rides stay in the project folder, never here.

Changing a key or grader moves the score without the app changing: its own commit, and say so.
Why we do it this way, with sources: `docs/evals.md`, "What the research says".
