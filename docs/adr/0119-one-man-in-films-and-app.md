# 0119. One man, in the films and in the app

Status: accepted to build, off for everybody (Dec 29, 2026)

## Context
We made two lifters: one light enough for a phone, and a film one modeled in full detail. Each fix was made twice or in one place only: a wrist was mended in the film and stayed wrong in the app,
and the tank was made for one body and not the other. Teams that make 3D for many screens model once in full detail and let a script make the light versions.

## Decision
- **One man, modeled once.** A script slims him down for the phone and the laptop; nobody edits the light versions by hand.
- **He rides on the app's own body.** `film-man.js` puts his skin, eyes, shorts and hairs on the bones of `lifter.js`, which stays underneath, not drawn. All 48 lifts, the tank, the shoes, breath and growth work with no change.
- **Clothes are parts of their own**, worn by whoever stands there.
- **He may never cost a workout**: without his files, or too slow, the drawn man stands there.
- **His speed is timed with pictures one behind the other** (`each` in `live.js`), then checked for as long as he is up. A wait after every single picture made a phone look several times slower than it is.
- **30 pictures a second on a phone** (`calmly`): enough for a lift, and half the work and heat.
- **Off** (`FILMED` in `live.js`) until he runs smoothly on a phone like the owner's, the 19 sets by voice still pass, and the owner says so. His files are not in the repo until the owner decides that too.

## Options weighed
- Keep two men: every fix twice, and they drift apart, as they did.
- Buy or rent a ready person (MetaHuman, Character Creator): made for engines that don't run in a web page, or a license that doesn't cover sending the model to a browser.
- Replace the app's body altogether: one body less, but 48 lifts, the muscle colors and the tank are built on it. Later, if it ever gets in the way.
- Send pictures or clips in place of a live man: a set follows his own pace and he can be turned, which a clip can't do.

## Consequences
- Easier: a fix to his body, hair or skin reaches the films and the app in one build.
- Harder: 1.9 MB to fetch on a phone in place of 0.3 MB, and more work for each picture. His phone's speed is not measured yet.
- The app leans on places inside three.js's own shader text. A new three.js could move them, so a test checks that each of our lines still lands.
- Pictures made ahead (the list, the how-to pages) still show the drawn man; they are drawn again when he goes live.
