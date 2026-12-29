# 0016 Watch for deploys that stall

- Status: superseded by 0117
- Date: 2026-12-19

## Context
On Dec 19 a hung test held the Pages lock for 25 minutes; every newer push
was cancelled while it waited, and one change never deployed. Job time
limits now stop that cause (d1168ca), but nothing noticed the stall: a
builder happened to see that its change wasn't live. The shipping loop
needs to see a stall from any cause, not only this one.

## Decision
A scheduled workflow (`.github/workflows/stall-watch.yml`, every 15
minutes) runs `tools/ci/stall.mjs`: if the live site's version is behind
main by a site-changing commit (the same rule as `deploy-filter.mjs`) and
the oldest undeployed commit is over 30 minutes old, the run fails, which
alerts the repo owner like any failed workflow. Docs-only changes, a
deliberate rollback still in place, and an unreadable live site (the smoke
check's job) never alert. It reads only; it never redeploys.

## Options weighed
- Redeploy automatically on a stall: could fight a rollback or a hung run; a human or agent should look first.
- Check inside the deploy job: a hung or cancelled job can't report its own stall.
- Agents check by hand: a stall can sit unseen for hours between sessions.

## Consequences
30 minutes is the ship cap (12) twice plus queueing; tighten it as the
shipping loop's push-to-live falls. GitHub may delay scheduled runs by
minutes, and pauses them after 60 days without repo activity. Every stall
still gets a row in `metrics/incidents.jsonl` with its guard.
