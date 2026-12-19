# Ship safety

The live site (https://ejclark.github.io/domestique/) is safe to demo at any
moment because every push is gated, checked live, and undone by itself if it
breaks. Confidence in the process, not a frozen demo build.

## The path of a push (`.github/workflows/deploy.yml`, one job)
1. **Gate**: `npm test` runs in the background while the site builds
   (`.github/workflows/build-site.sh` stamps every file with the commit) and
   uploads; nothing deploys until the tests pass.
2. **Deploy** to GitHub Pages.
3. **Smoke** (`tools/smoke/check.mjs`): version.json names this build; every
   stamped sheet, script and module import returns 200 with this build's
   stamp; headless Chrome opens `?smoke=1`, where `src/smoke.js` rides the
   demo, watches the live clock tick, holds Stop and waits for the summary.
4. **Auto-revert**: if the smoke fails, the same job builds the last green
   commit (`tools/rollback/last-green.mjs`: newest successful push run on
   main), deploys it and smoke-checks it. The run stays red so the break is
   seen. Main's history is never rewritten; the next push ships as usual.

A running ship always finishes (smoke and revert included) before the next
starts; only the newest waiting push runs next, carrying every commit before it.

## Roll back by hand (one step)
```
tools/rollback.sh            # newest green build before what's live
tools/rollback.sh <sha>      # that commit
tools/rollback.sh --list     # recent green builds
```
Same as `gh workflow run deploy.yml --ref main -f sha=<sha>`: builds that
commit, deploys, smoke-checks; no tests (it was green when it shipped).

## Drill
`gh workflow run deploy.yml --ref main -f drill=true` ships main, fails its
smoke on purpose and proves the revert. It leaves the previous green build
live until the next push (or `tools/rollback.sh <head sha>`).

## Measures
- `node tools/metrics/pull.mjs` appends settled runs to `metrics/ci.jsonl`
  (push-to-live, verified, red minutes, smoke, reverts, step seconds); read
  it before planning. Schema: `metrics/README.md`.
- Target: push-to-live median ≤ 30 s and push-to-verified ≤ 40 s.
  Baseline (Dec 19, two jobs, 122 runs): median 36 s, p90 50 s.
- `pulse.html` on the live site: the same rows as a ride (cadence, power,
  zone 5, power curve), each with its real number one tap away.
