# Ship safety

The live site (https://ejclark.github.io/domestique/) is safe to demo at any
moment because every push is gated, checked live, and undone by itself if it
breaks. Confidence in the process, not a frozen demo build.

## The path of a push (`.github/workflows/deploy.yml`)
1. **Gate**: `npm test` (job `unit`) and the end-to-end check on the bundled app
   (`tools/e2e/as-released.mts`, job `e2e`) run side by side, in parts, a machine each (ADR 0049, 0105); the job `ship`
   starts only when both pass. A pull request runs the same two. A merge that
   leaves main with the very files its pull request passed `test` with isn't
   tested again and ships at once (job `same`, `tools/ci/tested.mts`, ADR 0126).
2. **Build and deploy**: `.github/workflows/build-site.sh` bundles the site (ADR 0131)
   and lists every file with a hash; the last three days' pieces go with it; then GitHub Pages.
3. **Smoke** (`tools/smoke/check.mts`): version.json names this build; every
   page, script and sheet on files.json is there, byte for byte; headless Chrome opens `?smoke=1`, where `src/smoke.ts` rides the
   demo, watches the live clock tick, holds Stop and waits for the summary.
   Every other page the build ships opens too (`tools/smoke/pages.mts`): each
   must draw itself with no error.
4. **Auto-revert**: if the smoke fails, the same job builds the last green
   commit (`tools/rollback/last-green.mts`: newest successful push run on
   main), deploys it and smoke-checks it. The run stays red so the break is
   seen. Main's history is never rewritten; the next push ships as usual.

**Docs-only pushes** (only `docs/`, `metrics/`, `.claude/` or `*.md` changed
since what is live) run step 1's tests and skip build, deploy and smoke: a
short hold on the ship queue instead of a full ship. The Plan step
(`tools/ci/deploy-filter.mts`) compares the push against the live
`version.json` through GitHub's compare API, not against the previous push,
so a code push cancelled in the queue or reverted by the smoke still ships
with the next push of any kind. Any doubt (live version unreadable, compare
failed, not a fast-forward) deploys. Rollbacks and drills always deploy.
Why:
`docs/adr/0009-docs-only-pushes-skip-deploy.md`.

A running push always finishes (tests, smoke and revert) before the next
starts; only the newest waiting push runs next, carrying every commit before it.

## From draft to live (ADR 0048)
1. **Shape it**: push the branch with `node tools/ci/push.mts` and open its
   pull request as a draft. The whole gate runs on every push; a draft can't
   merge. A page no critic has read yet goes up with `--draft`. A draft's run
   never fails, so it mails nobody; what failed is red by name on the pull
   request, for the job that pushed to read. Its last check is called "held,
   still a draft", never `test`, so nothing can merge it (ADR 0110).
   Agreed already, and no page owes a reading? Open it ready (`-F draft=false`):
   opened as a draft and marked ready seconds later, all 14 jobs run twice on
   the same commit and wait for the same machines.
2. **Agree**: the owner says to build it, in his own words, about that change,
   and it is this change's turn to go out.
3. **Ready**: does it take other drafts in? `node tools/ci/inside.mts <n>` names
   them; put `Closes #12` for each in the text, not set as code (GitHub closes
   it with the merge, one event, no comment) or `Stays open: #12, why`. One
   that a join took in and lost: bring its work back, or say `Left out: #12,
   why` (ADR 0124). A draft that hasn't said is held, not `test`. Finish
   everything but the last commit (the close-out rows), then, without a pause:
   ```sh
   gh api -X POST repos/ejclark/domestique/pulls/<n>/ccr/ready_for_review
   node tools/ci/push.mts                    # the close-out commit, with main merged in
   gh api -X PUT repos/ejclark/domestique/pulls/<n>/ccr/auto_merge -f merge_method=merge
   ```
   Marking it ready runs the whole gate on it again, now strictly: a reading
   still owed is red, so record it before. In that order, because GitHub takes auto-merge only while something is still
   to pass. Already green with nothing left to push? Tell the owner, who
   presses Merge. A push after the merge never reaches main.
4. GitHub merges once `test` is green, and the merge is the push that starts the
   ship above. Whoever marked it ready follows it until it is live. If GitHub
   calls it conflicted no check starts and it waits: run
   `node tools/ci/push.mts`.
5. **Main red after a merge** (two changes that clash): the live site stays on
   the last good build, and every release after it fails too until a new pull
   request fixes or reverts it.

Refused by GitHub or by a safety check: stop, tell the owner, take no other
route. **Off switch** (the owner's): untick "Allow auto-merge" in the
repository's settings, and nothing merges by itself.

**The rule on main** (a branch ruleset, the owner's): a pull request is
required, with 0 approvals; the status check `test`, from GitHub Actions, must
pass; not "up to date"; nobody on the bypass list, because sessions act as the
owner; deletions and force pushes blocked.

**Going back to direct pushes** (the owner's, in this order): set the rule to
Disabled; press Revert on the pull request that brought in ADR 0048; when
`test` is green on the revert, merge it. The rule alone isn't enough: today's
push tool never pushes main, and with the rule off a red pull request can be
merged by hand.

## When a release hangs
Whoever releases sees it land: the run is watched to its end, and `version.json` on the site says what is live. To clear a stall: look at
the newest test-and-deploy run; cancel it if it hangs, then re-run the head of main (Actions, test-and-deploy, Run workflow with no sha).
The watch that ran every 15 minutes never caught one and went on Dec 29 (ADR 0117).

## Roll back by hand (one step)
```
tools/rollback.sh            # newest green build before what's live
tools/rollback.sh <sha>      # that commit
tools/rollback.sh --list     # recent green builds
```
Same as `gh workflow run deploy.yml --ref main -f sha=<sha>`: builds that
commit with its own tools, deploys, smoke-checks; no tests (it was green when it shipped).
Pieces of a script, style or shape taken out of the app stay at their old address for three days (`tools/weight/keep.mts`).

## Drill
`gh workflow run deploy.yml --ref main -f drill=true` ships main, fails its
smoke on purpose and proves the revert. It leaves the previous green build
live until the next push (or `tools/rollback.sh <head sha>`).

## Measures
- GitHub keeps every run with its times; each job has a limit, and a job over it stops the release.
- Baseline (Dec 19, 13:00-15:00, two jobs, 20 pushes): push-to-live
  median 37 s, p90 53 s, no live check. After (one job, 13 pushes):
  push-to-live median 32 s, p90 38 s; push-to-verified (smoke passed)
  median 35 s, p90 40 s. Target: verified ≤ 40 s at p90.
- Where the time goes now: ~8 s waiting for a runner, ~3 s setup, ~10 s
  tests (one test, the heart-rate coaching question in the acceptance
  suite, takes 5 s alone), ~6 s Pages deploy, ~3 s smoke. The next cut is
  that slow test.
- `pulse.html` on the live site: the same rows as a ride (cadence, power,
  zone 5, power curve), each with its real number one tap away.
