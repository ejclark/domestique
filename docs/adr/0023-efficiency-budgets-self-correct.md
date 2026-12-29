# 0023 Efficiency budgets that file their own breaches and ratchet tighter

- Status: superseded by 0117
- Date: 2026-12-20

## Context
The owner asked (Dec 19) for performance and efficiency checks that detect
and correct with no human in the loop, and asked whether each process layer
is worth its cost. That night a session audited process cost by hand: push to
live, the gate, red mains, smoke, review lenses, evals, sparks, reopened
fixes and tokens per round. A hand audit is a repeated step that costs tokens
every time and runs only when someone remembers (F-68).

## Decision
`tools/metrics/efficiency.mjs` computes the audit from the ledgers over a
window (default 7 days) and checks each number against `metrics/budgets.json`
(one budget per metric, max or min). Each run appends a row to
`metrics/efficiency.jsonl`. With `--file` it appends a spark for every budget
breach and every layer that caught nothing over enough runs (lenses, smoke,
evals: "path-only or remove"), source data and cost S with high moves and
confidence so it ranks in the top 10, tagged `breach` so it is not filed
again while one is open. With `--ratchet`, a budget beaten by a margin on 3
days running moves halfway toward the measured value; the script never
loosens a budget (only an ADR does); a ratchet is an appended row in
`metrics/budget-ratchets.jsonl` (union-merged), never a rewrite of
budgets.json. `npm run loop -- --write` (`tools/loop/next.mjs`; the
coordinator or a nightly, since plain `npm run loop` is read-only for every
builder, independent review at 8104a0e) runs it with both flags before the lap card and shows an Efficiency line, so
a breach becomes a ranked loop item with no human step. CI never runs it
with writes (CI never writes metrics). A layer that was changed records
`corrected` in budgets.json and is judged afresh from then; one kept on
purpose records `keep` with its reason.

## Consequences
- The audit costs nothing to repeat; agents read raw JSON (`--json`), the
  owner reads one analogy line per number that moved.
- Budgets only tighten, so the bar for process cost climbs like the UX bar.
- Each builder's lap may append a row and sparks; like other append-only
  ledgers, parallel appends can collide on rebase (push.mjs refuses conflict
  markers) and two checkouts can file the same breach once each.
- Repeated agent steps join the audit once a ledger records them (F-67).

## Amendment (Dec 20, independent review ab0f8b9)
- A ratchet streak is 3 readings that share no data: windows that don't
  overlap (each run reads the 7 days before it, so three runs a day apart
  were about one week), or 3 separate rounds for the round metrics
  (`agents_per_round`, `tokens_per_round`, `tokens_per_agent`; each run
  records `last_round`). Only data after the metric's last ratchet counts.
- Union merge leaves ratchet rows in no meaningful order, so a budget is
  the tightest of budgets.json and its ratchet rows (min for max budgets,
  max for min budgets), never the last row. `tools/ci/ledgers.mjs` keys
  `budget-ratchets.jsonl` by `metric|from`: two ratchets from one budget
  are two parallel runs and are caught after the rebase.
