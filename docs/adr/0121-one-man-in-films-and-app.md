# 0121. One man, in the films and in the app

Status: accepted (Dec 29, 2026)

## Context
We made two lifters: one light enough for a phone, and a film one modeled in full detail. Each fix was made twice or in one place only: a wrist was mended in the film and stayed wrong in the app,
and the tank was made for one body and not the other. Teams that make 3D for many screens model once in full detail and let a script make the light versions.

## Decision
- **One man, modeled once.** A script slims him down for the phone and the laptop; nobody edits the light versions by hand.
- **He rides on the app's own body.** `film-man.js` puts his skin, eyes, shorts and hairs on the bones of `lifter.js`, which stays underneath, not drawn. All 48 lifts, the tank, the shoes, breath and growth work with no change.
- **Clothes are parts of their own**, worn by whoever stands there.
- **He may never cost a workout**: without his files, with two versions of them mixed, or too slow at the start or later on a hot phone, the drawn man stands there. The flat figure comes only after both.
- **His speed is timed with pictures one behind the other** (`each` in `live.js`), then checked for as long as he is up. A wait after every single picture made a phone look several times slower than it is.
- **30 pictures a second on a phone, for either man** (`calmly`): enough for a lift, half the work and heat, and room for a browser that is slower at 3D than the next one on the same phone.
- **One switch** (`FILMED` in `who.js`) for the live lifter, the lessons and every picture made ahead, so a page never shows two men. It went on after he ran smoothly on a phone and a workout of 19 sets by voice passed with him.

## Options weighed
- Keep two men: every fix twice, and they drift apart, as they did.
- Buy or rent a ready person (MetaHuman, Character Creator): made for engines that don't run in a web page, or a license that doesn't cover sending the model to a browser.
- Replace the app's body altogether: one body less, but 48 lifts, the muscle colors and the tank are built on it. Later, if it ever gets in the way.
- Send pictures or clips in place of a live man: a set follows his own pace and he can be turned, which a clip can't do.

## Consequences
- Easier: a fix to his body, hair or skin reaches the films and the app in one build.
- His shape is packed so that every shared part is stored once and the rest is worked out from it, with every number kept (Dec 29, `tools/lifter3d/film-man/squeeze.mjs`): 1.5 MB became 0.7 on a phone, 2.9 became 1.5 on a laptop. Only the places
  in a picture of two eye parts that carry no picture are left out. Reading him takes some 90 ms more on a desktop processor, in a handful of pieces of up to 50 ms (85 for the laptop's), so several times that on a phone; no page waits longer for it than it did.
  The next model goes through the same step. Weighed: a ready-made packer (meshoptimizer, Draco) keeps no more than about half of that gain on his skin, none on his hair, and is one more thing to load.
- His file stays slim and he is fitted as he is put together (Dec 29, `film-man-bend.js`): long edges at a joint are cut finer and his shorts are laid on the skin under them, some 0.2 s more on a desktop processor, in short pieces.
  Weighed: finer skin and a second shape for the shorts in the file, which every phone would fetch.
- Harder: 1.1 MB more to fetch on a phone (1.9 at first), and more work for each picture. On a phone two years old or so (Dec 29) both men came at 60 a second for four minutes in one run, and at 34 to 60 in another, where the card was reached another way (ANGLE); a picture took 15 to 23 ms.
- The app leans on places inside three.js's own shader text. A new three.js could move them, so a test checks that each of our lines still lands.
- Pictures made ahead (the list, the how-to pages, the lessons, the start screen) are drawn with whoever `who.js` names, and a picture's name holds his files, so a new face asks for new pictures. The start screen's two and the film of the way onto the bench have no such name: draw them again with him.
- Going back to the drawn man for good means taking this change back whole, pictures included; `?man=drawn` shows him on one page.
