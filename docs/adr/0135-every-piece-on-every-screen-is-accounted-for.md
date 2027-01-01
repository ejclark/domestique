# 0135 Every piece on every screen is accounted for

- Status: accepted
- Date: 2026-12-31
- Structural: test method (`tools/pieces/`), what stops a release (jobs `e2e` and `faults` in `deploy.yml`)
- Extends: 0011 (the parts library), 0069 (the screen checks), 0117 (no process that somebody has to keep alive)

## Context
The owner wants all of what is on our screens visible and accounted for: something untagged may be a new part or a one-off, nobody can tell which, and what can't be tracked can surprise us.
The library names 28 pieces, and its own checks look only at those. Most screens are written as text inside our code, so a search of the source can't tell a button from a sentence.

## Decision
- **The running page is read, not the source** (`tools/pieces/look.ts`): controls, numbers with their unit, cards and drawings, at every stop the release's walks already make. No walk of its own.
- **Three answers, never two.** Drawn by the library (`data-part`, in the catalog); new on purpose, named in `tools/pieces/on-purpose.ts` with one line of why; or not accounted for.
- **The ceiling is main's own source**, the main the change was merged with, read anew at each release (`names.mts`): a piece passes when its first class, its id, or the tag in its holder is in the main it goes into. Nobody
  keeps a list of them, a piece that goes leaves the ceiling with it, and a walk that is sent further than yesterday's finds old pieces without calling them new.
- **A new one stops the release** with where it stands and the two ways out. So does a copy of a library piece that doesn't say which it is, and a part under a name the catalog lacks.
- **From the same looks:** every control has a name that can be said out loud, and no two that do different things share one.

## Options weighed
- A saved list of today's unknowns: somebody has to take out what is gone, and a walk that goes further turns it red.
- Yesterday's walk as the ceiling: the same, and a piece that shows by chance is new every other time.
- Telling pieces apart by how they look: a theme makes all of them new. The look is kept to say which pieces are alike.
- A syntax tree of the source, to find where a piece is written. Tried on ten of the commonest over all 746 modules (0.8 s): for names in our own style (`st-ghost`) a text search gave the same lines, but for one in a
  comment, and most of the writing is in `strength.html`, where neither helps. It won only on a name that is also a word (`lap`: 35 places against 113).

## Consequences
- It can't see a new variant of an old family (`st-ghost st-late`), nor one more nameless button among nameless buttons. Both stand in `plants.mts`, called blind.
- "In main" means that main has the name, not that it has this piece: a new button that takes an old class, or a plain word that some id already uses, passes. So does a name put together from an old start and an old word.
- The two rules on what a control is called have no ceiling and no way out: a walk that reaches an old screen with such a button stops, and the button gets a name.
- A button the library draws (`atom.action`, `src/kit/press/button.ts`, ADR 0145) is a part and still a control: both rules on names hold for it. Without that, each button folded in would have left the check.
- That button takes values, not attributes: what its press does (no default, so the one that can't be taken back isn't forgotten), whether what it opens stands open, what its name adds to its words. Its look for a screen
  reader follows from them, and the same thing written by hand is refused. It can't know that a value is false: a press and a look at what changed would (not built).
- A plain button written as text in a script stops `npm test` (`test/lessons/kit/press.ts`), and so does one in a page's own HTML or made by code (ADR 0145). Not seen by that: lifting's page until it moves, and ones that hold a picture or stay pressed, which have no part yet.
- Whoever takes a piece out that is named on purpose takes its line out too; a test says so.
- Left out, because nobody would build them alone: plain words, headings, boxes that only hold others, bars without words, what is inside a button, a number inside a sentence.
- A screen that no walk opens isn't counted.
- Asked of 618 versions of main back to its start, main's names alone would have stopped 39, 36 of them real new pieces; 19 of 21 planted pieces were seen on running pages, and 11 of 11 harmless changes let through.
- Delete it when every screen is drawn from the library, or when a year brings no stop.
