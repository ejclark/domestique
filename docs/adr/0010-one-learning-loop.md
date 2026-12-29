# 0010 One learning loop, a ratcheting bar, owner signals kept private

- Status: superseded by 0117
- Date: 2026-12-19

## Context
By day one the repo had many feedback parts (blind riders, held-out bank,
eyes-off, pixel riders, replay, CI metrics, idea intake, retro) but no step
that weighed them together, no home for the owner's reactions, a fixed bar,
and rounds that stopped being logged (`metrics/rounds.jsonl` had 1 of 4).
The owner is likely the only real tester, so his signal is scarce.

## Decision
One loop of eight stations (`docs/loop.md`), run as laps by the `loop`
skill. The decide step is a script, `tools/loop/next.mjs` (`npm run loop`),
with a fixed priority rule: unguarded incidents, open severity 4-3, owner
reactions not yet answered, bar gaps, then owner and our ideas by rank.
Severity lives in an append-only `metrics/findings.jsonl`. The bar is a
ladder in `metrics/bar.json`; a rung is reached when it holds two rounds
running and is never lowered except by a new ADR. Owner signals live in
the project folder (`tools/loop/signal.mjs` refuses a path inside the repo)
and are weighted by basis: on the bike 3, tried 2, from shots 1, unseen 0.5.

### Amended the same day
- Two lanes, served every lap: **fix** (incidents, severity 4-3, owner
  reactions not yet answered, bar gaps) and **grow** (bright spots, ideas,
  opportunities). The owner: "recognition for where there is opportunities
  doesn't require friction." With one queue, ideas waited behind every open
  problem. Severity 3-4 blocks shipping, not exploring.
- Opportunities are rows in `metrics/findings.jsonl` with `kind:
  opportunity` (P-n), ranked with ideas, never counted as severity.
- Loops everywhere: every area that learns registers a loop with one
  number (`metrics/loops.json`); a board tracks whether each is moving and
  the retro changes or retires flat ones (the owner: "multiple areas could
  improve by adding learning loops and/or iterating said loops").
- The held-out bank counts for the bar; the tuned bank is a floor only.
  Round 6 showed why: tuned 100% / ease 6.2 against held-out 82% / ease 3.9.

## Options weighed
- An agent judges priority fresh each lap: costs tokens, drifts, can't be audited.
- Severity only in GitHub issue comments: unreadable offline and in tests.
- Owner ratings in the repo: they can carry his words about his riding; public.
- A fixed bar edited by hand: easy to lower quietly; no rising standard.

## Consequences
The queue is the same for every session and testable. Any session without
the project folder sees no owner signals (the card says so). An empty
findings ledger reads as unknown severity, not zero, so the bar can't be met
by not logging. Findings text must stay generic (no real-account numbers).
