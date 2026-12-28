# 0103 A browser is asked for on GitHub, and a held draft may go up unread

- Status: accepted
- Date: 2026-12-26

## Context
Sessions may not start a browser from a shell. The critics' walk, the rehearsals and the end-to-end run all need one. The push refused a
lifting or ride page no critic had read, and the critics read pictures, so with the pictures made on GitHub the page had to be there before
it could be. Artifacts can't be downloaded from a cloud job, and the `pixel-shots` branch keeps every picture forever.

## Decision
- **Any job asks, by name**: `node tools/look/ask.mjs` starts `.github/workflows/browser.yml` on a commit, waits, and brings home what one of
  our own tools left. `docs/look.md` has the short names.
- **Two jobs, one right each.** The one that runs the commit's code may only read. The one that keeps the result may write and runs none
  of that code; it takes only pictures, words and numbers. Both are the workflow of the branch it is started from (`--from`), which only somebody who can push here can choose.
- **Kept without a past**: one commit under `refs/looks/<key>`, on no branch, dropped after a week.
- **The circle is opened at the push, not at the gate.** `push.mjs --draft` lets one point wait, "no critic has read this version", and
  only while the branch has no pull request or a draft one. When GitHub doesn't say, the answer is no. Every other check stays.
- **The gate is as strict.** GitHub's required check holds the reading, so an unread draft can't merge, ready or not. (It was red; since ADR 0110 it is held, without failing.)
- **A walk counts only for its version**: it carries the page's fingerprint, and `critic.mjs --walked` refuses any other.

## Options weighed
- Drop the reading from the push: a page could then reach a ready pull request unread; rejected.
- The critics on GitHub too: they need a model's key there; rejected.
- Pictures through the run's log: works, but a log is cut and read by no tool; kept as the way to see why a run broke.

## Consequences
- Easier: one browser for every job, the same machine as the gate, no Chrome beside the builders.
- Harder: a look takes a few minutes, and the commit is public before it is read. Nothing private goes into one, as ever.
- Watch: a required check that is skipped counts as passed on GitHub, so the reading stays a test that fails, and `test` now runs on every
  branch however the workflow was started.
