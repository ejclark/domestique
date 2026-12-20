# 0015 One rider's severity 3 is a candidate; held-out sets rotate every two rounds

- Status: accepted (decided by the coordinator for the owner)
- Date: 2026-12-19

## Context
The bar asks for no severity 3-4 open (ADR 0010). Expert riders are cheap and
many, and one persona's judgment could hold the bar shut on a quirk (F-24 was
rated 3 by one rider and sat open for rounds), while a real problem must
still not hide. Held-out keys also age: once a builder has fixed toward a
held-out miss, that set starts teaching to the test (ADR 0005).

## Decision
- A severity 3 that one rider found is logged `status: "candidate"`
  (`metrics/README.md`). It counts toward the bar, and blocks shipping, only
  once a second rider or a reviewer (sensei, judge) confirms it, by a row
  with the same id, `status: "open"`, `confirmed_by`. Held-out blind misses,
  two riders in one round, and any severity 4 start `open`.
- `tools/loop/next.mjs` counts only `open` as `sev34.open` and shows
  candidates apart (`sev34.candidates`); each round confirms, lowers or
  drops them.
- Every two rounds a separate judge rotates in a fresh held-out set; the old
  one joins the tuned bank (`docs/loop.md`).

## Options weighed
- Any one rider's 3 blocks (before): one quirk holds the bar.
- Ignore single-rider 3s: real problems found once vanish.
- Rotate held-out only on promotion: keys age between promotions.

## Consequences
The bar can move on confirmed problems only; the card keeps candidates in
view so each gets a second look within a round. Rotation costs a judge pass
every two rounds.

## Held-out slices between full rounds (Dec 20)
Each blind rider agent costs ~155k tokens of fixed overhead (Dec 20 process
audit), so riders, not tasks, set a round's cost (round 10: 21 agents,
3,536,383 tokens; `metrics/round-cost.jsonl`). Decision: batches of 15
prompts (`render.mjs --batch`), and every round runs a 5-task held-out slice
(`render.mjs --slice 5 --round R`, `tools/ux-eval/slice.mjs`: systematic
pick across areas), with the full held-out set on even rounds. Slices run
alone only on odd rounds, so with 3 slices each slice comes back every 6
rounds; every task is still seen at least every 2 rounds through the full
set. The full set stays the honest
number: `rounds.mjs` marks rounds with fewer distinct tasks than their bank
`slice: true`, and `next.mjs` skips slice rounds (and reads each held-out
bank version, `ho-*` and `hv<N>-*`, as held-out) for the bar. Weighed: a
full held-out set every round (honest every round, twice the riders); a
random slice (cheaper, but not reproducible and can miss a task for many
rounds). Harder: a regression in a task outside this round's slice waits up
to two rounds for the full set; the rotation counts as a look at those keys.
