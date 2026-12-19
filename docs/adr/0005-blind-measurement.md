# 0005 Measurement: frozen tasks, blind riders, separate key judge

- Status: accepted
- Date: 2026-12-19

## Context
Builder-scored rounds were not comparable and drifted toward the builder's
reading. One round scored 30/30 at ease 6.1, but a blind judge had changed
18 answer keys to match the screens, so it could only count as a checkpoint.

## Decision
- A frozen task bank (`test/ux/tasks.json`): a task's meaning never changes;
  new questions get new ids.
- Blind riders: fresh agents with no repo or keys answer from rendered screens.
- A separate judge reviews answer keys against screens; every key change is
  logged (`docs/ux-keys-changelog.md`), and `npm test` fails when a screen
  makes a key stale (key lock).
- A held-out set, keys written before riders see the screens, kept outside
  the repo (ADR 0003), scored separately from the frozen bank.
- Competing variants are judged by 3 or more riders before one is kept.

Bar: 90% task success, ease 6+/7, no severity 3-4 open. Method: `docs/ux-eval.md`.

## Options weighed
- Builder self-scoring: cheap and biased.
- One agent as rider and judge: grades its own reading.
- Owner testing only: real but slow, and spends his time.

## Consequences
Rounds cost tokens, so quick checks use 3 personas and full rounds come every
few features. Key changes are visible and can discount a score. Held-out
results are the honest number when the two disagree.
