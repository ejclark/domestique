# 0153 TypeScript on the disk, JavaScript in the browser, and a ratchet on types

- Status: accepted
- Date: 2027-01-01

## Context
Eric, Dec 31: "migrating to TypeScript seems like a no-brainer. Because by default, that both enforces type safety, and you know basically right away if there's going to be compile time issues". He also wants
IntelliSense and changes in many places made by script. We had 1,700 scripts with types written in notes that nothing read: the checker had 11,279 complaints about them, most of them notes that had fallen behind.

## Decision
- **All our scripts are `.ts`, tools `.mts`.** Node runs them as they are (22.18 and up). Only what it can strip is allowed (`erasableSyntaxOnly`): no enums, no decorators, nothing that makes code.
- **The browser always sees `.js`.** Pages, addresses and the built site keep their names. `tools/ts/js.mts` takes the types out, for the release (`build-site.sh`) and for the servers we look at the source with. Spaces
  stand where the types stood, so a line in the browser is the line in the source.
- **The gym laptop's branch is plain JavaScript too** (`tools/local/for-laptop.mts`): a window open there runs an older program that knows scripts by their .js names and takes updates in by itself.
- **Stays JavaScript:** the 3D library as its makers ship it, `docs/picks/`, and `.claude/`.
- **The ratchet** (`npm run types`, `tools/types/check.mts`; Eric: "I trust the ratchet in this case"): a change may bring no complaint that the code it starts from didn't have, and no new hole (`any`, `Loose`, `@ts-`). The checker
  reads both versions; nobody keeps a list. It runs before every push and on every pull request, and a red one can't merge.
- **The checker reads everything, every time** (Jan 1). Its own notes of the last run (`--incremental`, TypeScript 7.0.2) made it 1.5 s faster and wrong: 4,645 complaints where a clean read had 4,584, with mended ones
  kept and two new ones let by. Try it again only when a clean read and one with notes say the same over a day of edits.
- **The old pile is cleared by shared types first** (Jan 1). Two or three types that many files pass around (`Step`, a ride's summary, what a shelf has to be able to do) take out more than any file by itself. A change of
  types alone is proven by `tools/types/same.mts`: every changed file, squeezed by the release's minifier, is the same before and after, and the few that aren't are shown.
- **A test's stand-in says that it is one** (Jan 2). A test hands the app a page with two parts, or an answer with only `ok`. `madeUp(x)` (`tools/types/made-up.mts`) says so in one place: what is
  given is still held against the real thing, only what was left out is let go. Never in the app's own code, and never `as any`.
- **Blind spots only get fewer** (Jan 2; Eric: "This sounds like typescript improved visibility to blind spots, in which case ignoring these feels negligent", and "Are you able to close the gate to zero?").
  Every strict rule now reads the whole repository. It had 36,554 findings that day, mostly parameters nobody described: places where a mistake passes without a word. A change may not write a new one. Each file answers
  for itself, so a file that got better can't pay for one that got worse, and the whole count can't rise. A type can let the checker look into code nobody touched and find things there; they are told apart
  (`seen for the first time`) and are fine while the whole goes down: over the last 35 merges the five that cleared types did that 5 to 253 times. `x!`, `as unknown as` and `: Function` count as holes now, like `any`.
  `--table` says how many and where. It costs 2 s a run: two readings at once. When the ordinary count is at zero, the ordinary reading can go, if a planted mistake of each kind is still caught without it.
- **Strict by folder:** `tsconfig.strict.json` names the folders held to every strict rule. One goes in when it is clean, and never comes out.

## Consequences
- The pages are the same: all 721 scripts of the app, squeezed by the release's own minifier, came out identical before and after.
- `python3 -m http.server` shows no page any more: `npm run serve` is our own server now.
- A file's history goes on under its new name (`git log --follow`).
- A draft from before the move comes over with the same script (the steps are in the project folder, `typescript/README.md`).
