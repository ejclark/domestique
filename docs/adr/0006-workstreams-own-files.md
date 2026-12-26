# 0006 Parallel workstreams own files; full tests after every rebase

- Status: accepted; the push command is now 0048's
- Date: 2026-12-19

## Context
Many builders push to `main` at once. A few files (`index.html`,
`src/app.js`, `styles.css`, `story.css`, `test/acceptance.test.js`) took most
edits and most conflicts.

## Decision
Work splits into streams (GitHub issues) that each own named files. New
acceptance tests go in `test/acceptance/<stream>.test.js`, new CSS in the
stream's own sheet (the build copies `*.css`). Touching another stream's file
means asking on its issue; streams that touch shared files run alone. Every
push: `git pull --rebase origin main`, full `npm test`, then push; never
push red, never force-push.

## Options weighed
- Feature branches and PRs: merge-queue latency and a review bottleneck.
- One builder at a time: safe and slow.
- Locks or a merge bot: tooling to build and run before any feature.

## Consequences
High throughput with rare conflicts, paid for by a full test run (seconds)
after each rebase. Hotspot files stay contended until the shared ride state
shrinks `src/app.js`. Ownership lives in issues, so it must be kept current.
