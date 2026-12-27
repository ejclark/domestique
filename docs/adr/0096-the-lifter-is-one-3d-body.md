# 0096 The lifter is one real 3D body, and a lift is a pose list for it

- Status: proposed
- Date: 2026-12-25
- Structural: a new folder (`src/lifter3d/`), a vendored library (three.js, trimmed), a 280 KB body file, and tools that bake and film it

## Context
The flat drawings teach a lift from one side at a time, and each new angle is a new drawing. Eric wanted a man who looks and moves
like a real one, with every muscle visible as it works. Tried first: a body built from tubes (read as a toy), our own sculpted body
(good legs, poor hands and face), a free scanned-style body with cloth shorts (the cloth tore at bent hips).

## Decision
- **One body**: MakeHuman's base mesh and bones, public domain (CC0), baked once by `tools/lifter3d/bake.mjs` into `body.bin`.
  Where it came from and what we changed: `src/lifter3d/body/SOURCE.md`. It is nobody's likeness.
- **Everything he wears is color on the skin**: shorts, waistband, socks, hair, eyes and muscle light are worked out from where each
  point is at rest, so nothing slips, tears or pokes through in a new pose. Shoes are real shapes, since feet don't bend here.
- **Muscles are data** (`muscles.js`): a few curves a head. The same curves give the edge you see unlit and the light when it works.
  Work is light, never a color on him: plain at rest, then the belly tightens, fibers surface from its middle, and last more light falls on
  it while the rest of him steps back (`LAMP` in `lifter.js`). Every working muscle comes up to one brightness, in a low sun's color: a fixed
  gain made a chest under the lamp pale and left a biceps in shade unseen. A lift is also seen from where its muscle shows (the row, from behind). It was a blood tone until Dec 26, when Eric saw it on the start
  screen: "he looks like he's sunburned". The fibers are worked out in the shader from each muscle's own direction, so a small picture
  drops them and the big and small bodies are one body. A warning about a joint is a bright red ball of light: red on him means only that.
- **He can grow** (`growth.js`): day one is this body with each muscle thinner by no more than twelve weeks of lifting added in people new
  to it (Abe 2000). Three honest months barely show side by side, so a page should turn one body from day one to now in place.
- **Bending keeps its flesh**: skin loses fullness inside a bent elbow and knee and bunches on top of a bent thigh; `effort.js` holds how much
  is given back, and tests measure it on his skin.
- **A lift is data too**: hips, trunk, hands and feet at moments of the rep. The rig works out every joint, so a hand can't slide on a
  handle and a foot can't leave the floor. Tests read the solved body, not the picture.
- **Drawn live or filmed**: the same scene runs in a page, or `film.mjs` turns it into a clip. No build step; loaded only by pages that show him.

## Options
- **Keep drawing flat**: light and settled, but each angle and each lift is hand work, and muscles stay a sketch.
- **Clips only, no live body**: smallest on a phone, but no turning, no pausing at any moment, and a new clip for each change.
- **A paid or account-only body**: better skin, not free to redistribute in a public repo.

## Consequences
- A page that shows him loads about 280 KB of body plus three.js, once. It has not been measured on a real phone.
- The flat drawings stay until a lift's 3D version beats them with fresh readers. Dec 25: all 48 lifts are in 3D in a set and the rest before it, after
  fresh readers saw the 43 that were new (the first five were approved before); the flat drawing is left for the how-to sheet, the body page, and devices that can't draw 3D.
- A new muscle, a slimmer leg or other shorts is a change in one place for every lift.
