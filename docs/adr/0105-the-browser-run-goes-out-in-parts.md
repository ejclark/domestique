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
- From Dec 29 the tests too, in two parts: `tools/ci/unit.mjs --part 1/2` names a machine's files out of the ones `npm test` runs, shared the
  same way by the seconds in `tools/ci/unit-times.json`. Each part is held to its share of the floor in `test/floor.json`, now 3,800 of the
  4,500 tests there are (it was 1,750), so that sharing them out anew never trips it. By hand and in the push tool nothing changes: all of them. A part over 200 s of its 300 says so while still green.
- The times are only for sharing out. A path nobody has timed counts as 20 s; a stale number makes the gate slower, never weaker.

## Options weighed
- A longer limit: hides the next slowdown, and every release still waits.
- Fewer paths in the gate, the rest at night: a red night nobody saw is why they are in the gate.
- One machine a path: 47 starts of 20 s each, and more machines than the account gets at once.
- The tests by turns, node's own `--test-shard` (#135, Dec 26: 93 and 101 s then): with the files of Dec 29 all five of the slowest
  land on one machine, 429 s of tests against 153.
- Cheaper tests instead: the slowest two ride real pages in Chrome, and the time is spread over 460 files; nothing single to cut.
- More than three parts: the tests in `unit` (147 to 240 s) are then what a release waits for; the longest two paths need a part each anyway.

## Consequences
- Easier: a release waits for the longer of the tests and one part; a new long path no longer eats everyone's limit.
- Harder: three logs instead of one. GitHub names the part that failed, and the other parts still finish and say what they found.
- Times before and after, on GitHub: before 231, 248, 258, 265, 269, 309, 311, 318 s green and 330 s cut off; after: 82, 100 and
  155 s side by side, so 155, all 47 paths passing. One path alone, a whole lift, takes 130. What a release waited for next was the tests, 147 to 240 s.
- The tests in two, on GitHub, Dec 29: the longer part took 109, 110, 112, 118, 140, 153, 158, 159 and 162 s in nine runs, all 4,512 tests run between the
  parts. One machine took 181 to 311 s the day before. The spread is GitHub's: on a slow machine every test takes about 1.6 times as long.
