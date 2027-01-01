# 0019 One shared push that tests a clean checkout

- Status: accepted; the push to main is superseded by 0048, the whole suite in the push by 0155
- Date: 2026-12-19
- Supersedes the push command in 0006 (its file ownership stands)

## Context
Twice on Dec 19 main broke though the builder's own `npm test` passed: a
test imported an export another stream had just renamed (75d771a), and a
commit imported a file that was never staged (80b0b96). A builder's working
tree has files the commit doesn't, so testing the tree proves nothing about
the commit. CI held the deploy both times, but main was red for everyone.

## Decision
Every builder pushes with `node tools/ci/push.mts`: it refuses untracked
code files, rebases on main, runs the full tests on a clean worktree of
the commit, and pushes; if main moved meanwhile it rebases and tests
again (up to 3 times). `CLAUDE.md` and the builder role name it as the
only way to push.

## Options weighed
- A git pre-push hook: lives outside the repo, so every fresh clone would need it installed; agents clone fresh.
- Rely on CI: it holds the deploy, but main is already red for the other builders.
- Refuse any dirty tree: blocks builders with unrelated work in progress; the clean checkout covers the real risk.

## Consequences
A push costs one extra test run (seconds today). Watch it under the
shipping loop: red pushes to main should fall to zero; if a red push still
lands, find the path that skipped the tool.
