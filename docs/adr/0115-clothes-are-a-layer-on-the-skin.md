# 0115. Clothes are a layer on the skin's own points

Status: accepted to build, on a held draft (Dec 28, 2026)

## Context
The lifter trains in shorts and nothing on top. In a gym he would wear a shirt, and some people would rather see one; others want to see the chest and back work.
Both are wanted. A new body is being made, so whatever he wears has to move to it with the same tools, and the app has to stay as quick on a phone as it is.

## Decision
- **The tank is numbers on the body's own points** (`body/tank.bin`, 23 KB): how far the cloth stands off the skin, how far inside the edge. It has the skin's bones and shares, so it can't come apart from him. Real cloth was dropped on him in Blender to get those numbers (`tools/lifter3d/tank/README.md`).
- **Skin well under the cloth isn't drawn** while he wears it, so he costs about what he did bare (within 5% of the triangles, tested).
- **What it looks like is data** (`outfits.js` TANK): color, wear, mark, chalk. Lifter, clothes, room and light stay four parts that can each be changed alone.
- **A tank for everybody, bare as a choice** in the lifting settings, kept on that phone (`strength/wears.js`). The live lifter, the lesson and the pictures all follow the one word. The muscle map stays bare: it is about the muscles.
- **Pictures are kept per outfit** (`stills.mjs`, `how.mjs` and `loops.mjs`, each with `--outfit bare`; the bare ones in a folder `bare/`), and a changed shirt makes the test ask for new ones, as a changed pose does.

- **Changed Dec 29**: the points are still the skin's, the bones are not. With the skin's shares a strap turned with the arm and sank into the shoulder in 27 of 48 lifts. From the ribs up the cloth now goes with the collarbone and the chest (`tank-file.js` shares()), and `tools/lifter3d/tank/wears.mjs` measures it in every lift before a release.

## Options weighed
- A shirt as a mesh of its own, bound to the bones: the usual way, but skin came through at the straps, and every new body needs its shares painted again.
- Paint on the skin, as his shorts are: free, but it reads as body paint; a tank needs an edge that stands off and a hollow at the waist.
- Cloth worked out live on the phone: real folds, far too slow beside everything else a set does.

## Consequences
- Easier: a new body needs one command and a look; another color or mark needs none.
- Harder: it hangs the same in every pose; no folds form as he moves. For that there are the filmed lifts.
- Twice the pictures in the repository (1.3 MB more for the lists, 3.4 for the how-to pages, 3.8 for the loops); each person downloads one set, so a phone pays nothing for the choice.
