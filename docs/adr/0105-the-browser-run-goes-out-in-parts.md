# 0105 The gate goes out in parts, a machine each: the browser run in six, the tests in three

- Status: accepted
- Date: 2026-12-26

## Context
The end-to-end run had grown to 47 paths on one machine: 231 to 318 s when green, cut off at 330 four times in one afternoon with nothing
wrong. Everything that is released waits for it, so it was the constraint on every release (ADR 0049 has it in a job of its own).

## Decision
- The job `e2e` runs in three parts side by side, `npm run e2e -- --part 1/3` and so on, each on a machine of its own with the same 330 s.
- Every part works out the same shares from the same list (`tools/e2e/parts.mts`): longest first, each to the part with the least to do,
  by the seconds in `tools/e2e/times.json`. A test holds that the shares together are the whole list, each path once.
- `test` and `ship` wait for `e2e` as before: it is a success only when every part was.
- From Dec 29 the tests too, in three parts by node's own `--test-shard`: `TEST_PART=1/3 npm test`, every third file. Each part is held to
  three quarters of an even share of the floor in `test/floor.json`, now 3,800 of the 4,500 tests there are (it was 1,750). By hand and in the push tool: all of them.
- The times are only for sharing out. A path nobody has timed counts as 20 s; a stale number makes the gate slower, never weaker.

## Options weighed
- A longer limit: hides the next slowdown, and every release still waits.
- Fewer paths in the gate, the rest at night: a red night nobody saw is why they are in the gate.
- One machine a path: 47 starts of 20 s each, and more machines than the account gets at once.
- The tests in two parts by turns (#135): with the files of Dec 29 the five slowest land on one machine, 429 s of tests against 153. In three
  they fall 201, 189 and 192.
- The tests in two parts, shared by a list of the seconds each file takes: built and run ten times (109 to 162 s), then taken out. Somebody has
  to keep the list, and what waits to be remembered here dies (Eric, Dec 29). A third machine costs nothing to keep.
- Cheaper tests instead: the time is spread over 460 files; nothing single to cut.
- More than three parts: the tests in `unit` (147 to 240 s) are then what a release waits for; the longest two paths need a part each anyway.

## Consequences
- Easier: a release waits for the longer of the tests and one part; a new long path no longer eats everyone's limit.
- Harder: three logs instead of one. GitHub names the part that failed, and the other parts still finish and say what they found.
- Times before and after, on GitHub: before 231, 248, 258, 265, 269, 309, 311, 318 s green and 330 s cut off; after: 82, 100 and
  155 s side by side, so 155, all 47 paths passing. One path alone, a whole lift, takes 130. What a release waited for next was the tests, 147 to 240 s.
- New files move the turns, so the parts won't stay this even. The worst they can do is what two parts did badly: about 215 s on a slow machine.

## Update, 2026-12-30: one that runs alone counts four times
Three scenarios run by themselves, last. They were counted like the rest, all three fell to part 1, and it took up to 350 s against a limit of
330 (three pull requests cut off in one afternoon, nothing wrong). In the shares such a one now counts as the whole machine it holds.

## Update, 2026-12-31: the browser run in four
From 47 paths to 86, the three machines were full: of 24 parts that evening seven took over 270 s of their 330, up to 319, and two of those were cut
off with nothing wrong. Two walks more (0139) tipped it. Shared out by newer seconds alone, all three would still end near 320. In four each is
planned to end by 240 s on a usual evening and by 285 on a slow one, less than a release waited before. A test holds the plan 30 s under the limit, so the next time says so before it is red.

## Update, 2026-12-31, night: the browser run in five
In four, of 67 parts that night five took over 300 s of their 330, up to 323, with nothing wrong, and one was cut off. Looked at first: the same four
machines, shared out by the seconds of that night. All four would be planned to end at 315, so no sharing makes the room. In five, on the same standard
machine, each is planned to end at about 250 s, 80 under the limit. Two that draw the 3D lifter in software stand on two machines (`apart`, parts.mts).

## Update, 2027-01-02: the browser run in six
Looked at first: what a release waits for. In 22 releases of Jan 2 (middle 261 s, one in ten over 293) the browser parts ended last almost every time; with the tests taking no time at
all the middle would be 260 s. Speeding up tests alone moves nothing. The seconds in times.json were a day old and up to 55 off; they are now the middle of some fifteen green runs. By
them `shares` plans the longest of five parts at 246 s, of six at 205, of seven at 183, which is the longest walk there is. Six, because on the first run in six the tests (230 s), not the
walks (129 to 220 s), ended last, with `faults` and `questions` (216 and 189 s) close behind: a seventh has nothing to gain until those are shorter.
