# 0028 Re-test only the task screens that changed, plus a drift sample

- Status: accepted
- Date: 2026-12-20
- Amends: 0015's round shape (held-out slice), not its grading or severity rule

## Context
A blind round re-rides every task, though most deploys change no task's
screen. The owner (Dec 20) asked to cut agent tokens and run time by a large
factor, the way a virtual DOM cut DOM work: diff a cheap model, touch only
what changed. Our cheap model already exists: `screens.mjs` renders each
task's screen and voice lines as the text riders read.

## Decision
- `tools/ux-eval/changed.mjs --from <sha> [--to HEAD]` renders every task at
  both commits (a detached worktree each, each commit's own `screens.mjs`),
  and lists the tasks whose screen text or heard lines differ. It also lists
  changed site files the render can't show (style sheets, `src/` modules
  outside `screens.mjs`'s import closure): riders can't see those either.
- `round.mjs prep --changed-since <sha>`: tuned and held-out riders get the
  changed tasks plus 3 unchanged ones per bank, picked by a hash of the round
  (fixed, independent of what changed), so drift elsewhere still shows. It
  replaces the held-out slice; experts ride as before. A narrowed part is
  logged as a slice (a drift check, never a full run), and spawn.json and the
  round-cost note carry changed, sample and skipped counts.
- Full rounds stay the honest number: run one when the bar is in question,
  after a rider-model change, or when `changed.mjs` names unseen files.

## Consequences
- Measured on the last 10 site commits (each against its parent): median 0%
  of the 30 tuned tasks changed, one commit 13%. A no-change round renders 3
  tuned tasks instead of 30; tuned riders drop from 6 to 3 (one batch).
  Held-out banks of 15 or fewer are one batch either way, so the agent count
  falls only where a part needed two or more batches; a bigger cut needs
  parts to share a batch.
- 7 of those 10 commits changed files the render can't show, so a skipped
  task can hide a real change; the warning names them, and drawing them in
  `screens.mjs` is the fix, not more riders.
