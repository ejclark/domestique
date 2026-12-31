# The garage's colors, and the one hand that draws everything

What each color means on the lifting pages, and how the marks, icons and lines are drawn (ADR 0111). The values live in `theme.css` under
`[data-room="garage"]`; this page says what they are for. Change a value there and in `tools/palette/looks.json`, then run `node --test test/palette/*.test.js test/acceptance/garage.test.js`.

## Four meanings, a color and a shape each
| Meaning | Shape | Color | Token |
|---|---|---|---|
| **finished** | a pass of green paint over a corner; a long stroke under what is finished whole; a set is a filled bar | #6bcb5e | `--done` |
| **working on it** | chalk: a line, a ring, an underline, words | #ffffff | `--ok`, `--cue`, `--accent` |
| **press this** | a filled button with a word in it | #2b6c9b, words #ffffff | `--go`, `--on-go` |
| **it needs you** | a triangle, and words that stay chalk white | #ff5a76 | `--warn`, `--bad` |

Page #060a12 (`--bg`), panel #0f1724 (`--panel-solid`), main words #f3f0e9 (`--strong`), words #c6ccd6 (`--text`), quiet words #8490a4 (`--muted`).
The room in 3D is `garage` in `src/lifter3d/looks.js`: near-black blue, one warm lamp behind him, gray iron, navy shorts.

## The rules
1. **It works in gray.** Every meaning has a shape, a place or a word of its own; color only helps. A finished lift keeps its paint or a word, always.
2. **A paint is picked for its brightness on the dark first, its hue second**: at least 5 to 1, for ordinary eyes and for the three common kinds of color blindness.
3. **Red against green is never the only difference** between two meanings, and neither is any other pair.
4. **Green means finished and nothing else.** Not "good form", not "on", not a button. White means still at work, even when it looks good.
5. **The lifter has one even skin tone.** No muscle is colored or lit, and no light of a mark falls on him.
6. Tones may shift as the brand gets clearer; what each color means stays. That is why they stand in one block, by job.
A new color goes through `node tools/palette/check.mjs` first.

**Blue is for buttons here.** A pale electric blue (#a8e4ff) passes on the lifting pages, but on a ride it is too close to the effort zones for color-blind eyes (6.5 apart where 15 is the least), so it is not for rides.

## The hand
One flat brush, held at -32 degrees, half as thick as it is broad (`tools/palette/hand.js`). It is broad one way, thin the other, and both ends are cut on the same slant.
Chalk and paint are that brush with something else on it. The idea of paint for "finished": a mechanic stripes a bolt once it is tight.
- **Icons**: `tools/palette/marks.mjs` draws them all into `marks.css`; `garage.css` says where they stand. How to add one: below.
- **Paint**: `tools/palette/paint.mjs`, two passes. One per lift, small, off the lifter, because eight can stand on one page.
- **The line from a rest's words to the body**: `src/wire.js`, `src/strength/rest-wire.js`. Under the words, one bend, a ring on the joint; dark edge under it; white, never green or red.
- **Light beside the lifter** (wherever he stands: a set, a rest, the small replay, a lesson, the clips): `src/lifter3d/light-line.js`, warm white (#fffaf0, glow #ffe2bc), never the button's blue. A light that moves says go this way, at this pace; a light that lies still on the floor says be here. It runs behind him or beside him, never over him, and there is no arrow, no frame and no line that says no more than the words. A dumbbell that waits on the floor is an outline of the same light.
- The world is real, and what you can't see in it is drawn by hand. Keep the two apart: don't draw the lifter, and no light of a mark falls on him or his room.

## A new icon
1. **Is it needed?** A word alone beats a word with a vague picture. An icon stands beside its word; only back, next, the cross and the mic stand alone, with an `aria-label`. Finished is never an icon and never a check mark: it is the paint. Look in `ICONS` first: same meaning, same mark.
2. **Start from proven bones.** Lucide's shapes are known and free (ISC): unpack `npm pack lucide-static` in a scratch folder, then `node tools/palette/skeleton.mjs icons/timer.svg` prints its strokes as points.
3. **Redraw them for this brush**, which is twice as broad as Lucide's pen. Drop strokes until two to four are left; keep side by side strokes 5.5 apart. A body reads better filled, with one thing cut out of it, than outlined. Straight strokes, few corners: the hand is in the cut ends, and a shaky cross only looks broken.
   In `marks.mjs`: `drawn` is strokes, `solid` a filled shape that bends outward only (a heart takes two), `cut` is taken out of it, `over` is laid on top. Inside a shape use `nibOf(2.9)`. Never turn the brush.
4. **Measure and look.** `node tools/palette/icon-look.mjs timer,mic,next --out sheet.png` (tries kept apart: `--from tries.mjs`) says what is too thin, too heavy, off its middle, or clogs when small, and draws them at 96, 32, 18 and 14 px; the two blurred columns are the TV across the room. Then say the worst thing it could be mistaken for.
5. Write `marks.css` with `node tools/palette/marks.mjs`, use it with `mark('timer')`, give it its line in `garage.css`. Not under 16 px.

Tried on Dec 27, one round: the same four icons (weights, heart, sleep, kitchen) drawn with this list and without it. Two fresh readers (models) preferred two of each; the ones without it looked a little more like the family. The shared brush does most of
the work, so this stays a list and is no skill. Try again when an icon comes back twice.

## The household: a touch of the night in every app
The front door's sky and water behind every app at night, so that they feel like one place. One sheet, `night.css`, tones included, linked right after `family.css`.

| Token | Tone | Where |
|---|---|---|
| `--sky-night` | #050310 | the page itself |
| in `icons/marks/night.webp` | purple, mostly #412e6c | the sky, the top right corner only |
| `--sky-deep`, `--panel-solid` | #04242c, #052028 | the dark blue green: the foot of the page, the cards |
| `--sky-teal` | #005a68 | the water's edge at the very foot |

1. **Scenery only.** It means nothing. Never a mark, a chart, a button or a word in these tones: purple and teal lie close to the effort zones and the heart rate.
2. **Gone on a ride and in a set**, panels too. By day there is none: the pages are white.
3. **Quiet words are #a3b1cf here**, not the ride's #6f81a3, so that they read on the brightest cloud (4.7 to 1).
4. **A thing painted `var(--bg)` to hide what scrolls under it shows as a strip.** Give it the sky instead: `background: var(--sky); background-attachment: fixed`.
5. **A room asks for it**: link `night.css` and write `<html data-room="garage" data-sky>`; it gets a smaller, quieter piece in the corner. Lifting does not ask yet.
6. The photo in it needs its credit: Milky Way, ESO/S. Brunier, CC BY 4.0, changed. It stands at the foot of the front door.

Look at it, with the words measured where they stand: `tools/palette/sky.mjs` (its head says how).

## Where it goes next
The pages that ask for the room get all of it: `<html data-room="garage">`, `marks.css`, `garage.css`. The other pages keep the colors of a ride, under the night above.
