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
- **A loop is there to teach** (Eric, Dec 27, after the first five showed one side each): a compound lift (split squat, row) gets a round from two sides, a whole rep from the front, then one from the side.
  The camera goes round only while he stands still, so form is never read off a moving picture. A cut was tried: it lands like a join, and the hip lines don't turn into one before your eyes.
- **The words stand on the page**, not in the film: sharp at any size, left out where they'd be too small.
- **The live 3D stays where it earns its load**: a running set, a lesson, turning him by hand.

## Why a film
Measured by `tools/lifter3d/loop-check.mjs` (a slow phone on a slow line, in a browser without a graphics card):

| | He moves after | Over the line |
|---|---|---|
| The film (its still stands there after 0.9 s) | 3.8 s | 0.6 MB |
| The live 3D lifter | 15.1 s | 1.9 MB |

At the join a player waited at most 67 ms, while he stands still. Eight films at once, which no page does, still showed 28 pictures a second.

The live lifter also needs the graphics card to itself, so a page can have one of him, not eight. A film shows the lift at one weight, from one side; both are fine for "which lift is it, and how does it go".

## Consequences
- About 0.8 MB a film, fetched only when it plays and kept for a gym without signal. All 48 lifts would be some 40 MB in the repo; film a lift when a page needs it.
- A new pose, view, chalk line or look of the lifter means filming again; a test names the films that no longer show what he does (a new face or skin isn't in that name yet).
- Not in the parts gallery yet: its pieces draw from made-up numbers, and this one has none.
