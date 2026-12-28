# The lifter's tank: how it is cut, dropped and fitted to a body

The app never loads a shirt model. `src/lifter3d/body/tank.bin` (23 KB) says, for every point of the body's own skin, how far
the cloth stands off it at rest (three numbers, 0.25 mm a step) and how far inside the sewn edge it is (0.5 mm a step).
`src/lifter3d/tank.js` lays that on the skin, on the same points and bones, so cloth and skin move as one.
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

## What went wrong on the way
- Cloth and skin as two meshes with shares guessed for the cloth: skin comes through at the straps as soon as an arm lifts. One set of points for both can't.
- Skin still crosses where it folds over itself: the armpit, and the top of the shoulder with the arm overhead. There almost no skin is kept under the cloth (`tank-file.js` under()).
- A trunk's girth measured with the arms hanging counts the arms. Measure the cut piece.
- Blender gives an open edge thickness and curls it; the edge here is the exact line where a number crosses zero, drawn soft over one dot of the screen.
- The edge is cut on skin made finer first; cut on the points themselves it shows the triangles, like stairs.
- An armhole that looks right with the arms hanging rides up like a sleeve when they go overhead, because the skin under the arm does. `arm_drop` 0.17 (17 cm under the shoulder joint) hangs right in both.
- Points past the edge must keep their true distance to it: with one "far outside" value close by, the cut runs in steps and looks nibbled.
