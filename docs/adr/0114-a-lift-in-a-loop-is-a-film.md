# 0114. A lift in a loop is a film, and one part shows it everywhere

Status: accepted to build, in draft (Dec 27, 2026)

## Context
Eric, Dec 27: the lifts "should be animated into infinite loops, a component type", "a nice contained organism.. that is polished", one full iteration that "starts and stops at
identical spots", and predictable: who missed something watches a few seconds more. A lift is shown in four ways today: a still, a flat drawing, the live 3D lifter, and clips for him.

## Decision
- **One part, `<lift-loop>`** (`src/lift-loop.js`, `lift-loop.css`), wherever a lift is shown. No page builds its own. The rules are at its top; the ones that shape a page: always a square, still
  first, one plays at a time (the touched one, else the lead), a rest finishes its round, less motion means still.
- **It plays a film of the live lifter**, drawn beforehand by `tools/lifter3d/loops.mjs`: one rep at a set's own pace. The round begins in the middle of the stop at the far end, so its
  first picture is also the best still, and a player's small wait at the join falls where nothing moves.
- **The round closes, by measure**: the picture after the last is compared with the first, and a film that doesn't close is refused. The chalk has a mode in which every round is the same.
- **The words stand on the page**, not in the film: sharp at any size, left out where they'd be too small.
- **The live 3D stays where it earns its load**: a running set, a lesson, turning him by hand.

## Why a film
Measured by `tools/lifter3d/loop-check.mjs` (a slow phone on a slow line, in a browser without a graphics card):

MEASURED

The live lifter also needs the graphics card to itself, so a page can have one of him, not eight. A film shows the lift at one weight, from one side; both are fine for "which lift is it, and how does it go".

## Consequences
- About 0.6 MB a film, fetched only when it plays and kept for a gym without signal. All 48 lifts would be some 30 MB in the repo; film a lift when a page needs it.
- A new pose, view, chalk line or look of the lifter means filming again; a test names the films that no longer show what he does (a new face or skin isn't in that name yet).
- Not in the parts gallery yet: its pieces draw from made-up numbers, and this one has none.
