# Every lift's motion for the 3D lifter

One file a lift, data only: a pose for any moment of the rep, in the rig's own format (`../README.md`), so the body, light and bench can change without touching a lift. The shape of a lift is on top of `index.js`; `kit.js` has the words to write one in; `curl.js` is the shortest example.

```sh
export CHROME=<path to Chrome>
node tools/lifter3d/lifts/measure.mjs curl --read      # what the solved body gets wrong: joints, balance, contact, path, and the technique sheet's sourced numbers
node tools/lifter3d/lifts/strip.mjs curl out.png all   # one rep as 12 frames, from three sides
node tools/lifter3d/lifts/chaos.mjs --lift curl         # the lift on 200 slightly different people and reps: what breaks, and how small a change does it
```

- **k** is 0 at the start of the rep and 1 at the far end; `liftClock` turns seconds into k (slower down than up, no constant speed).
- He is built facing −x. A lift done facing the head end of the bench builds the same way and is turned as a whole with `spin(pose, 180)` and `faces: 'head'`.
- An arm that swings freely is written as two bone directions (`limb`), so joint angles are exact. An arm or foot that holds on to something is written as a point (`reachTo`, `flat`, `onBall`).
- A number from the technique sheets is a source's; the rest is our judgment. Each file lists both.
- How far a joint goes, with its source and our own allowance apart: `../limits.js`. `test/strength/lifter3d-lifts.test.js` holds every lift to all of it; known misses are named there. How fast a limb rolls, how far a joint opens sideways and whether toes and kneecap agree: `node tools/lifter3d/lifts/roll.mjs`, held by `test/strength/lifter3d-roll.test.js`. Near straight a joint keeps the way it had while bent (`../hinge.js`).
