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
- **Everything he wears is color on the skin**: shorts, waistband, socks, hair and eyes are worked out from where each
  point is at rest, so nothing slips, tears or pokes through in a new pose. Shoes are real shapes, since feet don't bend here.
- **Muscles are data** (`muscles.js`): a few curves a head. The same curves give the edge you see and how far the belly stands out when it works.
  He has one skin (Dec 27): work gives a muscle no color, no light and no other tone, and nothing else of him goes darker. Red read as a
  sunburn, and light on a darkened man as two skin colors on one man, which is worse. The room's lamps are evened out by view (`light.js` `onSkin`), so he is the same man
  from above as from the side. Where to feel a lift is said in words and shown by the view (the row, from behind); fine detail under load comes later.
  `tools/lifter3d/skin-page.js` measures his skin on the drawn picture, in the browser check. Under work the belly still tightens and stands out, as shape. The fibers are worked out in the shader from each muscle's own direction, so a small
  picture drops them and the big and small bodies are one body. A warning about a joint is a bright red ball of light, never this tone.
- **The back of a bent knee keeps its depth** (`knee.js`, Dec 27): following the bones alone it sank to a hooked notch at both sides, where the hamstrings'
  tendons cross on a real leg. It holds a soft crease 6.6 cm behind the joint, as on measured seated men. What stands out of him is added along the skin at
  rest where a graphics card does the bending, along the bent skin where the page does; the browser check draws both and compares.
- **He is there to show proper form.** He is muscular and toned because a body like that shows it best, and his body may change wherever that shows form better.
  He never stands for the user's own fitness. ~~He can grow with the sets that were saved~~: that tie, and the code that reshaped him, were taken out Dec 31, never on a
  screen. The reshaping of one muscle at a time (`src/lifter3d/growth.js` at commit `4d9366cf`) is worth a look when a working muscle has to stand out more.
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
