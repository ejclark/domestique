# The lifter's tank: how it is cut, dropped and fitted to a body

The app never loads a shirt model. `src/lifter3d/body/tank.bin` (23 KB) says, for every point of the body's own skin, how far
the cloth stands off it at rest (three numbers, 0.25 mm a step) and how far inside the sewn edge it is (0.5 mm a step).
`src/lifter3d/tank.js` lays that on the skin, on the same points and bones, and gives it bones of its own from the ribs up (`tank-file.js` shares()): where the skin goes with the arm, the cloth goes with the collarbone.
Color, ribs, mark, wear and chalk are data (`outfits.js` TANK), drawn in the shader; the room's light is never baked in.

## Do it again: another body, another cut
Needs Blender as a Python module (`pip install bpy`, 5.x) with numpy and scipy. About a minute and a half.
```sh
export WORK=/tmp/tank
node tools/lifter3d/tank/numbers.mjs          # the body in src/lifter3d/body/ as plain numbers
cd tools/lifter3d/tank && CUTS='{"hem":0.008,"arm_at":0.08,"arm_drop":0.17,"neck_front":0.056,"neck_back":0.042}' SET="waist=1.13 hem=1.07 long=1.03 bending=3 tension=22" FRAMES=20 \
  python3 livetank.py $WORK/tank.npz          # cuts, drops, lays it on the skin: tank.npz and tank.bin beside it
cp $WORK/tank.bin ../../../src/lifter3d/body/ && node --test ../../../test/strength/lifter3d-tank.test.js
```
- `CUTS`: where the edges run, by the joints, not by point numbers, so it fits any body on this skeleton. `SET`: how loose (1.13 = 13% more cloth than waist) and how stiff.
- `CLOTH=<an earlier .npz>` keeps the dropped cloth and only fits it again: 2 s.
- `tank.py <lift> out.npz` drops it on him through a whole lift instead, with real folds, for a film; `GARMENT=shorts` does shorts.
- Then new pictures: `docs/look.md`, `tools/lifter3d/stills.mjs --out`; the test names the ones that are old.

## Does it sit right in every lift?
```sh
node tools/lifter3d/tank/wears.mjs            # all 48, about a minute: how much of itself each strap keeps, how deep it sinks, how far it stands off; --json; exit 1 on a fail
node tools/lifter3d/tank/wears.mjs --skin     # the shirt as it was before Dec 29: 27 of 48 fail
```
The release check asks the same (`lifter3d-tank.test.js`).

## What went wrong on the way
- Until Dec 29 the cloth had the skin's own shares, so the front of a strap turned with the arm and sank into the shoulder: overhead it kept half its width. The check of that day looked only at skin under the cloth's middle, and passed.
- Cloth as a mesh of its own with shares guessed: skin comes through at the straps. The cloth keeps the skin's points; its shares are worked out from the skin's and evened out along the cloth.
- Skin still crosses where it folds over itself: the armpit, and the top of the shoulder with the arm overhead. The card draws cloth over skin up to 4 cm deep there (`tank.js` OVER), and most of the skin under it is kept, since it slides into the open.
- A trunk's girth measured with the arms hanging counts the arms. Measure the cut piece.
- Blender gives an open edge thickness and curls it; the edge here is the exact line where a number crosses zero, drawn soft over one dot of the screen.
- The edge is cut on skin made finer first; cut on the points themselves it shows the triangles, like stairs.
- An armhole that looks right with the arms hanging rides up like a sleeve when they go overhead, because the skin under the arm does. `arm_drop` 0.17 (17 cm under the shoulder joint) hangs right in both.
- Points past the edge must keep their true distance to it: with one "far outside" value close by, the cut runs in steps and looks nibbled.
