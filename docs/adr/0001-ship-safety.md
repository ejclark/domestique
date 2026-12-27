# 0001 Ship safety: gate, smoke, auto-revert, one-step rollback

- Status: accepted
- Date: 2026-12-19

## Context
A demo to an experienced rider was a day away while many builders pushed to
`main`, which deploys to GitHub Pages. The first plan was to freeze a demo
build. The owner challenged that as fear of regression: the live site should
be safe to show at any moment because the process is trusted.

## Decision
One ship job per push to main (`.github/workflows/deploy.yml`): `npm test`
runs beside the build and gates the deploy (since Dec 25 in jobs of its own before it, ADR 0049); after the Pages deploy a smoke
check (`tools/smoke/check.mjs`) confirms the build stamp, every stamped
asset, and a headless demo ride to the summary. If the smoke fails, the same
job rebuilds and deploys the last green commit and smoke-checks it. A manual
run with a sha is a one-step rollback (`tools/rollback.sh`); `drill=true`
proves the revert. Push-to-live is a tracked measure (`metrics/ci.jsonl`).
Details: `docs/ship-safety.md`.

## Options weighed
- Frozen demo build or branch: hides regressions until demo day and goes stale.
- Manual check before each demo: needs a person and catches less.
- PR review before main: a merge queue would throttle many parallel builders.

## Consequences
The live site is demo-safe without a freeze; a bad push is live for about a
smoke's length, then reverted, and its run stays red so the break is seen.
Main's history is never rewritten. Ships are serialized (a running ship
finishes; only the newest waiting push runs next). Speed matters: target is
push-to-verified at or under 40 s at p90.
