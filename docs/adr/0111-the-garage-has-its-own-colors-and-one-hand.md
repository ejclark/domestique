# 0111. The garage has its own colors, and one hand draws its marks

Status: accepted to build, not live (Dec 27, 2026)

## Context
One lime meant five things: finished, on target, the set you're in, a lift that went up, and "press this". Eric at the TV on Dec 27: the yellow "lines up with the submission buttons" and is
"a little bit loud", he doesn't like the check mark, and the brand's tone should come first, since it decides the icons. He saw three rooms side by side and chose Lights On,
then its green paint over its red one.

## Decision
- **A page asks for the room**: `<html data-room="garage">`. One block in `theme.css` gives the tokens their garage values, by job; no page names a color. Rides and Today keep theirs.
- **Finished has a token of its own**, `--done`. Outside the garage it is the lime it was, so nothing changes there.
- **Four meanings, a color and a shape each**: green paint is finished, white chalk is work, a filled blue button is "press this", a triangle is "it needs you". It has to work in gray.
- **One brush draws all of it** (`src/hand.js`): icons and paint. `tools/palette/marks.mjs` writes the files; a test fails when they aren't what it draws.
- **The lifts' pictures are taken in the same room** (`garage` in `src/lifter3d/looks.js`).

## Options weighed
- Red paint: more grit, but eight red marks on eight pictures read as wrong or hurt, and red with green trouble needs another warning color; Eric chose green.
- Change the colors of the whole app at once: rides depend on lime for "on target" and on their zone colors, and can't be tried without a ride; later, on its own.
- An icon font (Lucide, Material Symbols): complete and proven, but every app has it. Its bones are used as a start, drawn over with our brush.
- A skill for drawing icons: tried once against none, no clear gain; a list in `docs/palette.md` does.

## Consequences
- Easier: a new lifting page gets the look with one attribute and two sheets. A tone changes in one place.
- Harder: a token has two values to check, day and night apart; the garage has no day version, on purpose, since a garage at night is the idea.
- The marks beside the lifter go from chalk to light (picked Dec 29; `src/lifter3d/light-line.js`): it says the way back too, which chalk's arrow didn't. A fresh viewer named the right way in 11 of 12 frozen moments, 1 of 12 in chalk (one simulated viewer). It is the one hand everywhere he stands: clips, sets, rests, the small replay and lessons; the chalk in the room (`chalk.js`, `chalk-line.js`) is gone. The cost: turned to where a mark can't be read (between the views, from behind, from his other side) he has none. Chalk stays what a page says "work" with. The start of the ride pages stays as it is.
- A pale electric blue is allowed on lifting pages only: on a ride it is too close to the zones for color-blind eyes.
