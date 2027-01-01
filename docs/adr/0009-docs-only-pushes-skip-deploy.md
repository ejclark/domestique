# 0009 Docs-only pushes test but skip the deploy

- Status: accepted
- Date: 2026-12-19

## Context
Many pushes carry only logs, docs, metrics or agent-kit edits. Each ran a
full ship (build, Pages deploy, smoke) that changed nothing a rider sees,
held the serialized ship queue (ADR 0001) and added noise to push-to-live.

## Decision
The ship job's Plan step (`tools/ci/deploy-filter.mts`) lists files changed
between what is live (its `version.json` sha) and the pushed commit. If all
are under `docs/`, `metrics/`, `.claude/` or `test/` (not `test/fixtures/`, the site takes some along) or end in `.md`, the tests still
run but build, deploy and smoke are skipped. Any doubt deploys: live version
unreadable, compare failed or not a fast-forward, empty or truncated list,
or the filter itself erroring. Rollbacks and drills always deploy.

## Options weighed
- `paths-ignore` on the push trigger: tests would not run, and a docs push
  that replaced a waiting code push in the queue would leave that code unshipped.
- Diff against the previous push: same queue and revert holes.
- A separate planning job: one more runner start (~8 s) on every code push.

## Consequences
Code pushes gain one quick step (one HTTP fetch and one API call); the
smoke and auto-revert path is unchanged. Comparing against live means a
code push cancelled in the queue or reverted by the smoke ships with the
next push of any kind. `metrics/ci.jsonl` marks skipped runs `docs_only`
with no push-to-live. `metrics/` is served (`pulse.html`), so new metrics
rows show live after the next code ship. A skipped run still counts as a
green run for rollback; its site equals what was live.
