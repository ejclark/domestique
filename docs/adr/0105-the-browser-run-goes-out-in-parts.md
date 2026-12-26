# 0105 The gate goes out in parts, a machine each: the browser run in three, the tests in two

- Status: accepted
- Date: 2026-12-26

## Context
The end-to-end run had grown to 47 paths on one machine: 231 to 318 s when green, cut off at 330 four times in one afternoon with nothing
wrong. Everything that is released waits for it, so it was the constraint on every release (ADR 0049 has it in a job of its own).

## Decision
- The job `e2e` runs in three parts side by side, `npm run e2e -- --part 1/3` and so on, each on a machine of its own with the same 330 s.
- Every part works out the same shares from the same list (`tools/e2e/parts.mjs`): longest first, each to the part with the least to do,
  by the seconds in `tools/e2e/times.json`. A test holds that the shares together are the whole list, each path once.
- `test` and `ship` wait for `e2e` as before: it is a success only when every part was.
- Later the same day the tests too, in two parts: `TEST_PART=1/2 npm test` runs every other test file (node's own `--test-shard`). Each part is
  held to its share of the floor in `test/floor.json`. By hand and in the push tool nothing changes: all of them.
- The times are only for sharing out. A path nobody has timed counts as 20 s; a stale number makes the gate slower, never weaker.

## Options weighed
- A longer limit: hides the next slowdown, and every release still waits.
- Fewer paths in the gate, the rest at night: a red night nobody saw is why they are in the gate.
- One machine a path: 47 starts of 20 s each, and more machines than the account gets at once.
- More than three parts: the tests in `unit` (147 to 240 s) are then what a release waits for; the longest two paths need a part each anyway.

## Consequences
- Easier: a release waits for the longer of the tests and one part; a new long path no longer eats everyone's limit.
- Harder: three logs instead of one. GitHub names the part that failed, and the other parts still finish and say what they found.
- Times before and after, on GitHub: before 231, 248, 258, 265, 269, 309, 311, 318 s green and 330 s cut off; after: 82, 100 and
  155 s side by side, so 155, all 47 paths passing. One path alone, a whole lift, takes 130. What a release waited for next was the tests, 147 to 240 s.
- Worth it for the tests: about a minute a gate, a release goes through the gate twice (its pull request, then main), nine releases a day from
  Dec 24 to 26: some 18 minutes a day of a queue where one release goes at a time, for two more machines a run. After: 93 and 101 s,
  all 3,816 tests run between them, where one machine took 174 s the run before.
