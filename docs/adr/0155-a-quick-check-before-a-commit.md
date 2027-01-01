# 0155 A quick check before a commit, and the whole suite once, on GitHub

- Status: accepted (the owner, Dec 31: stable before it is committed, checks near a second, and "running them locally and again on the push" doubles the time)
- Date: 2027-01-01
- Changes 0019: the push no longer runs the whole suite; the clean checkout stays

## Context
A push ran all ~4,960 tests, about 4 minutes, and GitHub ran the same ones again. Nothing was asked before a commit. Types took 7 s and Coach 8 s, mostly reading
the version the change started from, which was the same each time.

## Decision
- `npm run quick`, before each commit, by the plugin's hook: the review (types, Coach) and the tests that import a changed file, plus the few that read every script.
  What isn't done in 2 s is counted and left to GitHub.
- The checks read less. Coach reads only the files that differ. The types of main are kept beside git's own things, by what the files hold (`tools/ci/kept.mts`).
- The push runs the tests of what changed on a clean checkout, up to a minute. GitHub runs the whole suite, and nothing merges without it.
- Work already agreed to opens as a ready pull request. Opened as a draft and marked ready seconds later, all 14 jobs ran twice on the same commit. Ending the
  older run was built and dropped: of 33 such pairs GitHub started 3 the other way round, so the draft's run would have ended the one that counts.
- A commit written on the line without a why is asked for one. 80 of the last 100 had it; the rest were small mends.

## Measured
- 2 to 4 s on a busy cloud machine with 4 cores. Types 1.4 s (was 6.6), Coach 0.9 s (was 7.8).
- 16 random bugs planted in the app's code: 6 stopped in 2 s, 8 when every nearby test may finish. The others need the whole suite, or nothing catches them.
- Stopped: a tangle, a type mistake, a handmade button, a wrong day. Left to GitHub: an import between folders (Coach needs 15 s and Node 24 for it).

## Options weighed
- The whole suite in the push as before: it catches a red run 4 minutes sooner than GitHub, and costs them on every green one.
- A git hook in each clone: somebody has to set it up each time. The plugin is there already.

## Consequences
- More drafts will be red on GitHub for a while. A draft's run mails nobody and can't merge.
- **To take it back:** put `npm test` into `cleanTest` in `push.mts`; take `PreToolUse` out of the plugin's hooks.
