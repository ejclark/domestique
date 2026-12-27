# 0048 A ready pull request merges itself once its checks are green

- Status: accepted (Dec 25: the owner merged it and turned the two settings on)
- Date: 2026-12-22
- Supersedes the direct push to main in 0019 (its clean-checkout test stands) and the "no pull requests" line in 0001

## Context
The owner, Dec 22, on how a change should ship: a pull request is a draft
while we shape it; once we agree to build, "draft mode comes off, we add auto
merge if it's not already there, and then assuming all the gates pass, it
moves forward." Until now builders pushed straight to main and asked him
before each deploy, and GitHub's auto-merge was off: with nothing required on
main it has nothing to wait for.

## Decision
- **Main takes only pull requests whose check `test` passed** (a rule the owner
  sets). `test` is the job in `deploy.yml` that is green when `unit` and `e2e`
  both are (0049). A new check goes in its `needs`; renaming it would stop every
  merge until the owner edits the rule, so a test pins the name.
- **Draft means shaping; ready with auto-merge means the owner agreed to
  build it.** Steps: `docs/ship-safety.md`.
- **The switches are the owner's**: "Allow auto-merge" and the rule on main.
  No workflow or tool here merges, approves or changes them. With auto-merge
  off, nothing merges by itself.
- `tools/ci/push.mjs` pushes the branch, never main, and brings main in by
  merge. Pull requests land as merge commits, so the shas that findings,
  reviews and stream logs cite stay on main. A branch whose history must not
  reach main (something private in an old commit) is first put on a fresh
  branch as one commit.
- The branch need not be level with main to merge. The ship job tests main
  again before it deploys, so two changes that clash stop there, not live.

## Options weighed
- Merge queue: tests each change on top of the one before, but GitHub offers it only to repositories an organization owns.
- "Up to date with main" required: safest, but every merge sends every other open change back to the tests; at 45 pushes an hour nothing would land.
- Squash: one tidy commit, but the shas our logs cite would not exist on main.
- A workflow that merges on green: a merge made with a workflow's own token starts no deploy, and the switch would be ours instead of the owner's.

## Consequences
- Each change is tested twice, on the pull request and on main: about 1.5 minutes more before it is live.
- GitHub ignores `merge=union` (ADR 0024), so two open changes that both add a log row can show as conflicted: run `push.mjs` again.
- Two clashing changes can turn main red; the live site stays on the last good build and the next change must fix it.
  Two changes to one page the critics judge always do, since nobody has read the joined page (ADR 0083): after another change lands, run `push.mjs` again before yours is marked ready.
- A check outside `test` (thumb-press, the nightly) doesn't hold a merge.
- GitHub can count a skipped check as passed, and `test` is skipped on runs that aren't pull requests: never start `deploy.yml` by hand on a branch.
- A ready pull request can wait in silence (a conflict starts no check), so the stall watch fails on one that has sat for 30 minutes.
- Going back means the rule off first, then a revert: `docs/ship-safety.md`.
- Whoever holds back releases (one at a time, none at night) now does it by leaving pull requests as drafts.

## Commits that must never reach main (added 2026-12-27)
Ready pull requests merge with every commit they hold, and main is never rewritten, so what goes in once stays. Two commits went in that way
although a note said to keep them out. The ids now stand in `tools/ci/keep-out.txt`, full ids and nothing else, and `tools/ci/keep-out.mjs` looks for them
in `push.mjs` and in the gate. A ready pull request that carries one is refused; a draft is held under the other name (ADR 0110). The way out is a
squash onto a new branch. A commit that is listed after it reached main stops nobody. Squash merges for everything were passed over: the logs cite shas.
