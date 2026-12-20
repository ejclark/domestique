# 0024 Union-merged ledgers, checked for id clashes after every rebase

- Status: accepted
- Date: 2026-12-20

## Context
Many builders append to the same ledgers at once (`metrics/*.jsonl`,
`docs/ux-scores.csv`). A plain rebase stopped on every two appends at the
file's end, and builders fixed them by hand (three evals pushes in one day,
P-291). `.gitattributes` now merges those files with `merge=union`: both
sides' rows are kept and the rebase goes on. An independent architect review
(8104a0e) found what that hides: two builders' rows that claim the same new
id (spark.mjs picks the next P-n from the file it sees, so two parallel
sparks get the same number; a round draft does the same with F-n), and one
round logged twice in `rounds.jsonl` or `round-cost.jsonl`. A conflict used
to show both; union merge keeps both silently, and readers fold by id, so
one row quietly overwrites the other.

## Decision
Keep union merge, and check what it can hide right after each rebase:
`tools/ci/ledgers.mjs`, run by `tools/ci/push.mjs` and by
`test/ship/metrics.test.js`.
- Every `metrics/*.jsonl` line parses and each non-empty file ends with a
  newline (union merge joins two rows into one line when one side lacks it).
- Each finding id has exactly one **first row**: a row with `where` that is
  not marked `correction: true`. Status updates carry no `where`; a text
  fix (such as a privacy correction) appends a correction row. The 35 ids
  whose history already holds several first rows are listed in
  `GRANDFATHERED` and never rewritten (the ledger is append-only).
- Round keys are unique: `round` in `rounds.jsonl`, `round|part` in
  `round-cost.jsonl`.
On a clash of a P-n that the builder's own commits claim (lines their
commits add that main lacks), the push renumbers the builder's rows to the
next free id (spark.mjs `nextId`), commits that and says so. Any other
clash (an F-n, cited by name in reports and commits, or a clash with no
first row of the builder's) refuses the push with the ids. `.gitattributes`
routes to the systems and architect lenses.

## Weighed
- Drop union merge, keep conflicts: honest but costs a hand fix per
  parallel append, the thrash it was added to stop.
- Ids that cannot clash (a sha or time suffix): no check needed, but P-n
  and F-n are short names people and agents cite in briefs and commits.
- Renumber every clash, F-n included: an F-n is quoted in reports and
  deploy notes, so a silent rename would break those references.

## Consequences
- A spark id can change at push time; the push prints the old and new id,
  and the builder cites the new one in its report.
- Builders must not append status rows that restate `where`; the check
  fails on the second first row, with the id, before anything reaches main.
- Grandfathered ids stay as they are; the list only shrinks.
