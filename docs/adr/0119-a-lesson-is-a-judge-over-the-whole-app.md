# 0119 A lesson is a small judge that goes over the whole app

- Status: accepted
- Date: 2026-12-29

## Context
The owner wants a loop that heals itself: a lesson comes in, a judge learns it, and the bar goes up because work that used to pass now fails.
Ours stopped in the middle. His catches were fixed and written down, but a fix was tested at the place he pointed at, and a judge
that learned something was never sent back over work it had already passed (173 page versions read, none a second time by a newer judge).
On Dec 22 the big heart rate number sat aside, pushed by "bpm". The fix was called "Center every gauge's number" and tested three
gauges. The clock above the same gauge kept the fault for a week, and a test of ours held it there.

## Decision
- **A lesson is a file in `test/lessons/`** with three things: `look(code)`, which finds the fault; `caught`, the fault as he saw it; `fine`,
  work it must let pass. `test/lessons.test.ts` runs all of them in the check every release already waits for.
- **It proves itself both ways or it fails.** A lesson that misses his own catch, or calls right work wrong, can't land.
- **The runner picks the files, never the lesson:** all pages, sheets and scripts. So a new lesson fails old work in the same change that
  brings it, and that change can't land until every place is mended. That is the bar going up.
- **Only what plain code can see.** What needs an eye goes to the page's fresh reader, as a new way to look and not a new wording.

- **The parts of the kit are held the same way** (Jan 1, 2027): `test/lessons/kit/` has one judge for each part, and nobody makes that part by hand. Ten tests did this, each
  with its own list of files, its own way to skip a comment and its own list of excuses. A judge there also brings `how`, what to take instead, and `known`, the places that may stay,
  each with why; the runner asks that each is still there and excuses nothing else. 5,792 mistakes were planted in real files: all were stopped but four, which the old tests let pass too.

## Options weighed
- More rows in LESSONS.md: read at the start, no effect on the next result in our own test (0 of 7).
- A count of repeats: 25 kinds, no fix in five days.
- A judge asked again every night: somebody has to keep it alive.

## Consequences
- Easier: one lesson mends places nobody named. The first one found two.
- Harder: a loose lesson can stop a release. The two proofs are the guard; a false alarm on right work goes into `fine`, and the lesson is mended.
- Still leans on a session: hearing the catch and writing the lesson. When that is missed, he has to say it twice.
- Delete a lesson that is wrong, or that a shared part has made impossible to break.
