# The film man in the app

One man for the films and the app. He is modeled once, in full detail, and a script slims him down to two sizes. In the app he rides on the
body that is already there, so he does every lift, wears the tank, breathes and grows with no work of his own.

| | drawn lifter | film man, phone | film man, laptop |
|---|---|---|---|
| to fetch | about 0.3 MB | 1.9 MB | 3.7 MB |

## In the app
- `src/lifter3d/film-man.js`: skin, eyes, shorts and hairs over the body of `lifter.js`, on the same bones. `film-man-file.js` reads his file.
- `src/lifter3d/who.js`: `FILMED` is the switch for the live lifter, the lessons and every picture made ahead. `?man=drawn` shows the drawn man on one page.
- **He never costs a workout.** No files, a broken file or a slow network: the drawn man stands there. Too slow a picture, at the start or later: the drawn man is tried before the flat figure.
- On a phone either man is drawn 30 times a second (`calmly`), and `tryOut` times pictures one behind the other: with a wait after each, a phone that kept up at 60 was timed at 56 ms a picture.
- Clothes are parts of their own. The tank is the app's (`tank.js`, `outfits.js`); the shorts are his. A new top goes in `outfits.js` and both men wear it.

## His files
They go in `src/lifter3d/man/`: `pores.webp`, and in `phone/` and `laptop/` each `man.json`, `man.bin`, `color.webp`, `normal.webp`, `shade.webp`, `iris.webp`.
The scripts that make them are kept apart, outside the repo.
They rest on Google's GNM head (Apache 2.0) and "Infinite, 3D Head Scan" by Lee Perry-Smith (CC BY 3.0): `src/lifter3d/man/SOURCE.md`; the credit stands in the plan settings, by "Your lifter".

## Look at every lift after a change to him, his clothes or a lift
Four parts side by side, about a minute; then the same with `top=bare`. Look at the sheets, near the shoulders above all: at this size a sunken strap was missed once, so the shirt is measured too (`../tank/wears.mjs`).
```sh
mkdir -p /tmp/gl && (cd /tmp/gl && npm install gl@next @napi-rs/canvas)
for p in 1 2 3 4; do node tools/lifter3d/film-man/every-lift.mjs /tmp/gl /tmp/sheets top=tank part=$p/4 & done; wait
```
`man=drawn` draws today's lifter the same way. `test/strength/lifter3d-man.test.js` holds the rest in the release check.

## In the running app
```sh
node tools/look/ask.mjs run tools/lifter3d/in-app.mjs "the film man, all of it; the film man, his files missing" --out "{out}"          # a whole workout with him, and with his files missing, saves what the flat figure saves
node tools/look/ask.mjs run tools/rehearse/practice.mjs --out "{out}" --as quiet,mic --seeds 1 --at "strength.html?lifter=3d-any&man=film"   # the 19 sets by voice
node tools/look/ask.mjs run tools/lifter3d/film-man/in-app-clip.mjs --out "{out}"  # a clip of a set on a phone's screen
```
