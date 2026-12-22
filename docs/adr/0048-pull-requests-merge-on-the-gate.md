# 0048 A ready pull request merges itself once the gate is green

- Status: proposed (accepted when the owner merges it and turns the two settings on)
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
- **Main takes a commit only after the check `gate` passed on it** (a rule the
  owner sets). `gate.yml` runs it on every pull request, and again when a
  draft turns ready. A new check is one more step in that job, so the rule on
  GitHub never changes.
- **Draft means shaping; ready with auto-merge means the owner agreed to
  build it.** Steps: `docs/ship-safety.md`.
- **The switches are the owner's**: "Allow auto-merge" and the rule on main.
  No workflow or tool here merges, approves or changes them. With auto-merge
  off, nothing merges by itself.
- `tools/ci/push.mjs` pushes the branch, never main, and brings main in by
  merge. Pull requests land as merge commits, so the shas that findings,
  reviews and stream logs cite stay on main.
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
- The end-to-end check joins `gate` with 0049, which makes it dependable. A check outside `gate` (thumb-press) doesn't hold a merge.
- Until 0048 and 0049 are both on main, `deploy.yml` keeps its own pull request job, so tests run twice there; then drop that job.
