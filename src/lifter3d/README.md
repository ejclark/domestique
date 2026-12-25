# The 3D lifter: how to put a lift on it

One jointed body, one bench, one pair of dumbbells. A lift is **data**: where the hips, trunk, hands and feet are at a moment of the rep. The rig works out every joint, so a hand cannot slide and a foot cannot float.

## Space
Metres, y up. The bench runs along x: **+x to the head end**, −x to the foot end; +z is the lifter's left (a side camera stands at +z). Floor y 0, flat pad top 0.424, hinge between seat and back at x 0. Body 1.74 m, hip joint 0.93 above the floor standing, upper arm 0.25, forearm 0.24, thigh 0.42, shin 0.44 (read them from `rig.L.arm.l1` and so on, never type them).

## A pose (`solve(rig, pose)` in `rig.js`)
```js
{
  hips: [x, y, z],                      // the middle of the pelvis
  pelvis, chest, head: facing(lean, { roll, twist }), // lean: 0 upright, 90 on the back, -90 face down; sitting or lying he faces the foot end (-x)
  curve: [..5],                         // optional: how the bend between pelvis and chest is shared up the back, 0..1
  blades: { back, up },                 // shoulder blades, degrees
  legs: { L, R: { ankle: [x,y,z], pole: [x,y,z], foot: planted(side, toesOut, heelLift) } },  // pole: which way the knee points
  arms: { L, R: {
    wrist: [x,y,z] or (shoulder, arm) => [x,y,z],
    pole: which way the elbow points (or the same kind of function),
    handle: direction along the handle, thumb side to little finger, or null for an empty hand,
    hand: { point, palm },              // empty hand: where the fingers point, where the palm faces
    curl: 1 closed on a handle, 0.2 relaxed, level: 0..1 how level the handle is kept
  } },
}
```
Answer: `bones` (one `{p, q}` a bone), `joints.L/R.{shoulder, elbow, wrist, hip, knee, ankle}`, `joints.{hips, neck, head, crown}`, `grip.L/R.{at, axis}` (where the dumbbell goes), `off.L/R.{wrist, ankle, elbowBend, kneeBend, wristBend}` (how far a target was missed, and each bend in degrees).

`settle(rig, pose, low)` lowers the body until its skin touches the pad. `low = undersides(body)`.

## Ready poses (`poses.js`)
`lying(k, how, { lean })` a press k of the way down (`how` = PRESS: open, dip, turn, apart; `lean` 90 is flat, 60 is a 30 degree incline) · `onBench(u, x)` sitting (0) to lying (1), empty handed · `feet(x, out, toes)`.

## Time, load, picture
- `repClock({ down, turn, up, top })` in `rep.js`: seconds to how far down, moving like a weight. `workAt(arm, most, push)`: the green, 0..1.
- `MUSCLES` in `muscles.js`: each muscle is one or more heads, curves drawn on the body at rest, from the front or the back. `stage.lifter.work(["quads", "glutes"])` (or `{ quads: 1, glutes: 0.6 }`, second argument `"L"` or `"R"` for one side) lights them on the skin and through the shorts; `load` in `draw` runs them from dim to bright.
- `makeStage(canvas, body, size)` then `stage.draw(solved, camera, { held, load })`, `stage.lifter.work('chest')`, `stage.bench.userData.set({ incline, seat })`, `fit(camera, points, aspect)` to fill the picture.
- `stage.draw(solved, camera, { load, breath })`: `load` is how hard he works now, 0 to 1 (plain skin at rest, then shape, then fibers, then tone, never past half his skin's color). `breath` is 1 full, 0 let go; left out, he does not breathe. `perform(lift, body).at(seconds)` answers both, and `load` fades a little late on the way out.
- `stage.lifter.worked({ biceps: 0.5 })`: sets done of sets planned, a faint trace that stays between sets, always under a third of a hard rep.
- `stage.lifter.grown({ chest: 0.4 })`: how far each group has grown, 0 day one, 1 about three months of lifting (`growth.js` names the source). Not called, he is the body as it was made. It bends the skin once, about 50 ms, so call it before a set, not in a frame.

## See it, measure it
```sh
node tools/lifter3d/film.mjs out.png tools/lifter3d/page.html "shot(T,'three')" 0,1,2.1,3   # stills on one sheet
node tools/lifter3d/film.mjs out.mp4 tools/lifter3d/page.html "shot(T,'side')" 0 4.3          # a clip; needs CHROME
node tools/lifter3d/measure.mjs --plot path.svg                                               # joints and hand path, from the solved body
```
Copy `tools/lifter3d/page.html` for a new lift and swap the pose. No page is needed for `rig.js`, `poses.js`, `rep.js`: tests run them in Node.

## From the leg job's angles.json
It fits. Map: `pelvisLean`/`chestLean`/`headLean` are forward-positive, so `facing(-lean)`; a standing lifter faces −x here, so forward cm become −x; hip, ankle and hand cm scale by this body's leg over the drawing's; `sole` is the heel lift. **Missing for 3D:** how far out each knee, foot, elbow and hand is (its `across` note has the general widths), and which way the palm faces.
