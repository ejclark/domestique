# The 3D lifter: how to put a lift on it

**What he is for:** someone looks at him and can copy the lift with good form. That is a first-class job of the app, and everything about him may change to do it better: his build, a muscle drawn larger while it works, the camera, the light, the gear in his hands from today's plan.
**What works against it:** a body that stands for the user's own fitness. Then he is as clear a teacher as they are fit, and he is read as a score. How someone is getting on has a page made for it (`../strength/progress-ui.js`).
**Judge a change by the goal:** is the form easier to copy? A fresh reader answers that from the picture alone: `node tools/critic/clip.mjs <clip> --ask "Could you copy this?"`

One jointed body, one bench, one pair of dumbbells. A lift is **data**: where the hips, trunk, hands and feet are at a moment of the rep. The rig works out every joint, so a hand cannot slide and a foot cannot float.

He is there to show proper form. He is muscular and toned because that shows it best, and may change wherever a change shows it better; he never stands for the user's own fitness (ADR 0096).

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

## The gym: gear, looks, camera pauses, lines to hold
- `stage.set({ bench: { incline, seat, at: [x, z], turn } or false, mat, step, lb, bells: 'round' or 'dial' })` puts the gear out; `stage.bell(lb)` makes one dumbbell for a lift that places its own.
- **Bench** (`bench.js` the notches and pads, `bench-frame.js` the frame): back at 0, 15, 30, 45, 60, 75, 85 degrees, seat at −15, 0, 10, 20. An A of two beams; under each pad one post hangs, and the pin at its end drops into slots in two plates beside its beam. An upright carries the flat back; the box with a slanted open end under the front of the seat takes the leg piece. `userData.move('seat' or 'back', from, to, 0..1)` changes a notch as a hand does it: pin up, along, down, the post's length fixed, so the pad's angle follows. Sizes from the published dimensions and photographs of a current adjustable bench (posts and slots read off the photographs, so within a centimetre or two); the shapes are ours.
- **Round dumbbell**: length and head for each weight from a published table of fixed rubber dumbbells.
- **Adjustable dumbbell** (`dial-stack.js` numbers, `dial-bell.js` shapes, `makeStand(lb)` the stand with the plates left behind). `stackFor(lb)` answers which plates are on. From a maker's owner's manual: 15 settings, plates of 1.25, 2.5, 5, 7.5 and 7.5 lb an end, whole length about 0.43 m. From a reference description: round plates that taper, thickest and widest next to the hand. **Ours:** how much each one shrinks, the gaps, the stand's shape (a molded cradle at each end, a slot a plate), the fewest plates where two sets make the same weight.
  One hand fits on its handle and its head is 20 cm wide: a grip made for the round one goes through its plates.
- **Looks** (`looks.js`): `makeStage(..., { look, quality })`; quality is film, laptop, phone or draft.
- **Getting in and out** (`way-in/`): `lie-back.js` gets him onto the bench before a press (folds down to the dumbbells on the floor and stands up with them, sits, a dumbbell on each thigh, kicks them up as he rolls back, feet down), and the rest before the first set shows it ahead of its slow rounds (`rounds.js` withWay, `live.rounds(id, { getsOn: true })`; the page asks for it before a lift's first set of the day, while the lift is still taught), and, the other end first, off it again after the last rep of a flat press (`way.down(sec)`; the page asks with `solid: downSolid(ex, sec)`, ../strength/put-down.js); `split-squat.js` moves him from standing to his knee, up with the weights and down again, on the lift's own feet; `lesson.js` cuts that into parts he holds, each beginning where the last ended; `scene.js` draws both the film (`tools/lifter3d/way-in.html`) and the app's `#position-split-squat`. The lift file stays the only owner of the stance.
- **From any side** (`around.js`, words and hand in `../strength/look-round.js`): `live.turn('side')`, `live.drag([right, down])`, `live.zoom(by)`; the place holds for that lift until `turn('home')`. Nothing about the set hears of it.
- **Where he is learned from** (`OPENS` in `spots.js`): while `draws` is on (rests, a set's first two reps) the camera stands on the side the technique sheet judges the lift from; then it goes round once to the main view.
- **Light beside him** (`drawn.js` when, `light-line.js` what and how): in a set, a rest, the small replay, a lesson and the clips. What moves says go this way, at this pace; what lies still on the floor says be here; behind or beside him, never on skin, one mark at a time. A lift gets it everywhere by one entry in `LIGHTS`. Look: `node tools/look/ask.mjs run tools/lifter3d/around.mjs --out "{out}" --shots "row|lift=row&lb=20&draws|0-8@15"`.
- **Camera pauses** (`spots.js`, `swing.js`): after the first reps the set keeps a still camera. In the rest lesson he freezes, the camera swings to the one thing the main view hides, one line a thing, and swings back without a cut. `node tools/lifter3d/pauses.mjs` prints every lift's table.
- **Body map** (`body-map.js`): him standing easy with the day's muscles lit, each part at its own level, one hue. `makeBodyMap(canvas, body, { width, height, levels, hue })`, `dayLevels([[lift, sets], ..], LIFTS)`; `tools/lifter3d/body-map.html?play`, and `pack-map.mjs` for one file that runs anywhere.
- **One meaning at a time** (`swing.js` `light`, `marks.js`): the light in his muscles is out while a line, angle or range is up; pass the clock's `light` to `stage.draw`. Right and wrong never rest on color: a check at the good line, a dashed line and a cross at the bad edge, and the same sign in the words.
- **Lines to hold** (`hold.js`): the angle or line to keep, thin and dotted, one at a time, lesson only, never a trail behind the weight. Worked out from the solved body. A number only where the lift's technique sheet has one with a source.
- See them: `tools/lifter3d/swing.html?lift=goblet-squat&before=0&bells=round&lb=30`, `tools/lifter3d/gear.html` with `shot(25,'stand')`, `'end'`, `'row'`, or `play(T)`.

## See it, measure it
```sh
node tools/lifter3d/film.mjs out.png tools/lifter3d/page.html "shot(T,'three')" 0,1,2.1,3   # stills on one sheet
node tools/lifter3d/film.mjs out.mp4 tools/lifter3d/page.html "shot(T,'side')" 0 4.3          # a clip; needs CHROME
node tools/lifter3d/measure.mjs --plot path.svg                                               # joints and hand path, from the solved body
```
Copy `tools/lifter3d/page.html` for a new lift and swap the pose. No page is needed for `rig.js`, `poses.js`, `rep.js`: tests run them in Node.

## From the leg job's angles.json
It fits. Map: `pelvisLean`/`chestLean`/`headLean` are forward-positive, so `facing(-lean)`; a standing lifter faces −x here, so forward cm become −x; hip, ankle and hand cm scale by this body's leg over the drawing's; `sole` is the heel lift. **Missing for 3D:** how far out each knee, foot, elbow and hand is (its `across` note has the general widths), and which way the palm faces.

## Reading the weight
Every dumbbell lift's main view stands where the number on at least one weight can be read; a test measures it. The number turns to stay
upright in the picture through the rep (`dial-bell.js` `upright`, called by `stage.draw`), which a real one doesn't do. The weight is also
said in words under the lift's name: `drawName(x, W, H, name, stage.words(lift.gear))`, "25 lb each hand". Number, plates and words
all come from one place, `weight.js`: `stage.set({ lb })` loads every dumbbell again, `lb: null` goes back to the lift's own weight. Three lifts hold the
dumbbell on end, so there only the words carry it.

## Holding the dialed dumbbell on end
`dialCup(lift)` (`dial-cup.js`) gives the goblet squat a hold that fits thin wide plates: palms side by side under the top one, fingers hooked over its
front edge. Wrap a lift in it when `bells` is `dial`; other lifts come back untouched. It needs the biggest plate, so 20 lb or more.
`tools/lifter3d/cup.mjs` is the search that found it, `cup-thumb.mjs` the one for the thumbs.

## Reading the bench's slots
Every slot has its angle etched beside it: seat -15, 0, 10, 20 and back 0, 15, 30, 45, 60, 75, 85. The pin really stands in the slot of the angle set.
- Two camera spots for a rest or a set-up scene: `slotSeat('seat')` and `slotSeat('back')` (`bench-frame.js`), seats for `camera()` in `swing.js`.
- Light the number to find: `stage.bench.userData.light('back', 30, show)`, show 0 to 1; `light('back', null)` puts it out.
- Move the pin from slot to slot: `stage.bench.userData.move('back', 0, 30, t)`, t 0 to 1.

## The leg attachment
`leg-piece.js` draws it, `leg-lifts.js` puts the leg extension and the lying leg curl on it: `onLegPiece(lift)`. It stands at the head end, the bench on one
slope (back 15, seat -15). One lever: lower rollers for extensions, upper rollers for curls, a plate horn a side (`side`: pounds on each).
From the maker's size drawing: roller 0.14 across and 0.24 long, horns 0.177 long and 2 inches thick, roller heights at rest, the 15 degrees. Read off
photographs, so about right: where the axle sits, the angles between the three arms, the base. Ours: plate thicknesses, colors.
Not the same as the plain `lever` in `lifts/gear.js`, which the two lift files still use on their own.

## The lesson in a rest

`tour.js` holds it: for each lift where the lesson begins (`home`), and one or two stops. At a stop he stands still, the camera waits at the angle that shows the step, and
`tour-marks.js` draws the line or angle to keep, a word with a check, then a cross and a word while he drifts into the lift's own mistake (`wrong` in its pose) and back. It ends
in the set's view, and the clean reps follow. Rules the tests hold: a lying lifter's head never lower in the picture than his hips, he moves only while the camera stands, no cut.
- Look at one: `tools/lifter3d/tour.html?lift=row&play` (add `&one` for the short one between two sets).
- In the app: `src/strength/lesson3d.js` puts it in the rest as a film (`film.js`); before a new lift all of it, between two sets of a lift still new only the step that matters most,
  none once the lift is known. No room, no 3D, or "Got it": the flat film as before.
- A new lift: a line in `TOURS`, and its mistake in the lift's own file (`wrong` in words, and 0..1 of it in `pose`). Without one the rest is still in 3D, in the set's own view,
  on the flat film's clock. Taught so far: the five of the easy day and every lift of the four-day week.
- Where a lesson comes from: the step is a cue of the lift or words from its technique sheet, and the mistake is the sheet's red picture (`dont`), far enough in to be read as it by the
  ruler. The tests hold both; a step in words of our own names the check it stands for (`OURS`), a mistake only the second view shows is listed (`SECOND`).
- `near` comes in close (hands, shins, below the hips); after a close stop the camera goes out first and he moves second, or he leaves the picture.
- All of them at one look: each stop right and wrong, at phone size. Four Chromes at once are slower than two one after the other: the pictures are drawn without a graphics card here.

## In the running workout

`src/strength/in3d.js` puts him where the flat figure stands, in a set and in the rest before one. On for everybody (`IN_3D`); one page asks for or against it with `strength.html?lifter=3d` or `=flat`. `MOVED` lists the lifts he does: every one in the library since Dec 25, and a test holds a new lift to it. The flat figure is only what is left when 3D can't run.

- It loads on the start page. All his files are asked for at once, his skin is painted on other threads meanwhile (`painting.js`), and he can stand as soon as the first lift is built; the day's other lifts come after, one by one (`live.add`), and another day only adds what is new. A picture that takes longer than 34 ms: a plainer one is tried (one dot a point), then the flat figure.
- Until he is there his place holds a light on the floor and "Your lifter is on the way" (`technique-ui.js` `COMING`), for 12 seconds at most, and only once a workout. A screen that began with the flat figure keeps it: he is never swapped in while it is read.
- **What a phone may be asked to wait, a check in the gate** (`SOON` in `tools/lifter3d/phone.mjs`, run by `tools/e2e/lifter-phone.mjs`): on a phone four times slower than the machine and a 1.6 Mbit network he stands within 20 s of opening the page, the page never stands still for more than 4 s, and what is his comes to 800 KB at most, squeezed. Dec 27: 14 s, 2 s, 670 KB. Whatever is added to his skin has to fit; `node tools/lifter3d/phone.mjs slow easy` says where it stands. Anything painted belongs in `PAINT` (`muscles.js`), so it is done off the page's own thread.
- Nothing but `technique-ui.js` `showDemo` asks for it, and it answers yes or no for each picture. On a no the flat figure is drawn in the same place at the same moment of the rep. A lost graphics card, anything thrown, or a second and a half under 29 pictures a second is a no until the page opens again.
- `live.js` holds all of the day's lifts on one stage and draws them with `lift.js`, `stage.js` and `spots.js`, as the TV scenes do. The app's tempo is kept part by part (`warp`), so the number goes up where his rep ends. The other arm's set is the same picture mirrored, with the numbers on the weights turned back.
- **From which side** (Eric's rule for a set: the angle that shows the worked muscle best): `node tools/lifter3d/worked.mjs <lift>` measures how much of the muscle's light shows from every 30 degrees round him. Take the best side that still shows how the lift goes: a band, both hands and a back foot on the bench must be in sight. The view goes in `spots.js`.
- **Still pictures** (start page, body page): `node tools/lifter3d/stills.mjs` draws the lifts whose pose or view changed; a test fails while one is out of date.
- **A change to how he moves**: his pictures must be drawn with it before it is on the page. Put it up as a patch (`tools/lifter3d/next.patch`, on a branch of its own) and draw through `tools/lifter3d/with.mjs`; then the change and its pictures come in together, without the patch.
- **How-to pictures**: `node tools/lifter3d/how.mjs` (`--out` on GitHub's machine, `--from` here) draws every step of a lift's how-to page on him, and its rep as a film. The ways in and out and the mistakes are poses of their own in `tools/lifter3d/how/`, most of them shared parts (both dumbbells out of their stands, one, the bar, the bench); the app loads only the pictures. Three fresh readers once found the flat drawings easier to copy, because the working muscle hardly shows on him: ask again once these are seen.
- **Before a new lift ships**: six moments of the rep from its main view on one sheet, to a fresh reader who isn't told the lift: what is it, which muscle glows, what is wrong. The ruler passed all 48 lifts; fresh readers still named 12 (hands that held nothing, a bar inside the thighs, a shoulder caved in overhead).
- Does the workout notice? `node tools/lifter3d/in-app.mjs`: a whole workout for each of seven ways to fail, saved the same to the last number (3 minutes).
- Is it the scene from the TV? `node tools/lifter3d/in-app-look.mjs <out> <lift>[,<lift>..]`, any lift in the library: the app and the scene at the same second and size, dot by dot, with a side by side for a judge.

A set with the fixed pairs (8 or 15 lb, `fixedLine` in `src/strength/words.js`) shows round fixed dumbbells with their number on the ends, not the adjustable one at its nearest setting.

The overhead triceps extension stays with a small fixed dumbbell. The adjustable one, 42 cm long at every weight, was tried in the same hold on the 75 degree back pad: at the bottom it goes into the pad and near the top into the back of his head, however far forward or back the elbows are. With no back pad and the arms held 20 degrees behind upright it clears by about 2 cm.
