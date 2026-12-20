# 0029 Ride a batch as a panel in one agent; budget rider start-load per task

- Status: accepted
- Date: 2026-12-20
- Amends: 0005's rider shape (separate agents per batch) and 0023's rider budget unit

## Context
A blind rider agent costs about 155k tokens of fixed harness setup whatever
it reads, so a round's cost follows the number of agents, not the bytes in a
batch. A measured test (LESSONS, "One agent can ride as three riders"): one
agent answering tuned batch 1 as riders A, B and C cost 172k tokens against
500k for three separate agents, with equal scores and more varied answers
(word overlap 0.42 vs 0.75). The risk is that riders inside one agent share
a mind, so one separate rider must keep checking that they don't.

The rider's start-load budget (`always_loaded_bytes_rider`, 46,000 B) counted
the largest batch file whole. Batches grew from 14 to 15 tasks and it went
over budget with no rider reading any heavier text per task: the unit
measured batch size, not prompt weight.

## Decision
- `round.mjs prep --panel N` (default 3): each tuned and held-out batch gets
  one panel agent whose prompt (`panelPrompt`, one exported function with a
  test) answers the batch as N riders in turn, each with a reading habit
  (A skims, B reads every word, C is impatient), varying wording and ease and
  never copying an earlier rider, and writes N files
  (`b<i>-p1-r1..rN.json`). Experts are unchanged. `--panel 0` brings back
  separate riders (`--riders`).
- One separate rider per round (the one-file `riderPrompt`, `check: true`)
  rides a panel batch picked by round number, so the checked batch rotates.
  `spawn.json` marks each entry `kind: panel|separate`; agents = batches + 1.
- `report` counts each panel rider as a rider and adds an Independence check:
  word overlap within each panel (flag over 0.7: clone thinking) and the
  separate rider against its panel (flag a success gap over 15 points or an
  ease gap over 1.0). Each flag is a candidate process row in
  `findings-draft.jsonl`. A missing separate reply is a gap to rerun.
- The rider budget is `rider_bytes_per_task`: largest tuned batch bytes /
  tasks in it, plus the shared preamble (blind-rider.md and the panel prompt)
  once. Seeded from Dec 20 (5,003 B, budget 5,100 B) and ratcheting down like
  every max budget. `always_loaded_bytes_rider` stays as a reported number
  with no budget.

## Options weighed
- Keep three separate riders: 3x the tokens for answers that were measured
  to be more alike, not less.
- A panel with no separate rider: cheapest, but nothing would catch a panel
  converging on one reading.
- Raise the whole-batch budget: hides the unit problem; the next batch-size
  change trips it again.
- (preamble + batch) / tasks: amortises the preamble away, so trimming the
  agent file or prompt (paid by every rider) would barely move the number.

## Consequences
- A round with two tuned batches, two expert batches and a one-batch held-out
  slice falls from 11 agents to 6.
- Scores mix panel and separate riders; the independence section is where to
  look before trusting a panel's numbers, and a flagged batch reruns with
  `--panel 0`.
- Batch size can change without touching the rider budget; the budget now
  moves only when per-task text or the shared preamble does.

## Amendment (Dec 20, independent review ab0f8b9)
The architect and ux-research lenses found the panel counted as if each
rider were independent, and the check unable to see shared judgment.
- Panel riders' rows are method `blind-panel` (`tools/ux-eval/method.mjs`);
  the separate rider stays `blind`. Every reader keys both as blind (one
  round, `date|commit|blind`), but intervals use the effective sample: per
  task, a panel's riders are one observation. `rounds.jsonl` records
  `panel`, `n_eff`, `agents` and the round's `independence` record.
- Word overlap no longer flags (separate riders overlap ~0.75 and the panel
  is told to vary wording). The round flags only when the separate rider's
  pass/fail differs from the panel majority more often than chance allows
  at that sample size (exact binomial, every rider an independent draw at
  the pooled pass rate; p < 0.05).
- The separate rider wears one panel rider's habit, rotated as its batch
  recurs. Its success and ease gaps to that rider and to the panel mean are
  kept as sums and pooled across rounds; a flag needs a pooled 95% interval
  clear of zero over 10+ tasks. One round's gap (15 points on ~15 tasks is
  ~1.7 standard errors) is never a flag.
- `report --log` refuses while a flag is open unless `--accept-flags
  "<reason>"`; the reason is kept on the round's row.
