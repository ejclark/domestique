/**
 * Floor pick-ups for the standing dumbbell arm lifts (group g4: curl,
 * hammer curl, lateral raise). Fix list r7 (Global): where the dumbbells
 * come from is said first ("lift them out of the cradles and set them
 * beside your feet"), and picking them up off the floor is its own step
 * ("Squat down to pick them up, stand tall"), so riders don't read it as
 * rep 1. The EZ curl's floor squat (moves/ez-curl.ts) showed this figure
 * reads well squatting with the hips low and the back flat, so the bench
 * end pick-up (figure-arms.ts dbPickPose) gives way to the floor here.
 * Side view; the figure faces right.
 */
import { gear } from './rig.ts';
import { leg, arm, add, arrow, dumbbell, FLOOR } from './figure.ts';

/** A dumbbell's handle lying on the floor, level, just in front of the feet (its heads rest on the floor). */
export const DB_FLOOR = [122, 172.5];

/** Squatting down to a dumbbell on the floor: hips back and low, back flat, arms straight down to the handle. */
export function dbFloorPick(wrist = DB_FLOOR) {
  return {
    hip: [72, 146], lean: 58, head: -14,
    legs: { near: leg([102, 177], 0, -1), far: leg([98, 177], 0, -1) },
    arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) },
  };
}

/** Dumbbells lying on the floor at the hands (or at DB_FLOOR): the near one bright, the far one dim. */
export const floorDbs = (at = DB_FLOOR, { scale = 1 }: { scale?: number } = {}) => [
  ...dumbbell(add(at, [-3, 0]), { faint: true, scale }),
  ...dumbbell(at, { scale }),
];

/**
 * The adjustable dumbbells' cradles on the floor in front of the lifter,
 * empty, with an arrow from them to the pair now lying beside the feet
 * (set-up step 1: "out of the cradles, beside your feet"). x: the near
 * cradle's left edge. Each cradle is a low tray with a dip where the
 * dumbbell sat.
 */
export function cradlesToFeet(x = 146, at = DB_FLOOR) {
  const P = [];
  const y = FLOOR - 20;
  for (const [dx, dy, c] of [[7, -5, 'far'], [0, 0, 'kit']] as [number, number, string][]) {
    const x0 = x + dx;
    const y0 = y + dy;
    P.push(...gear([{ k: 'rect', x: x0, y: y0, w: 44, h: 20, rx: 4, c: 'panel', stroke: c, sw: 2.2 },
      { k: 'line', pts: [[x0 + 6, y0 + 1], [x0 + 12, y0 + 9], [x0 + 32, y0 + 9], [x0 + 38, y0 + 1]], w: 1.8, c }, // the dip
    ], { kind: 'cradle', still: true }));
  }
  P.push({ k: 'text', at: [x + 26, y - 14], s: 'cradles', size: 10, c: 'cyan', anchor: 'middle', weight: 800 });
  P.push(...arrow([x + 14, y - 26], add(at, [6, -14]), { bow: 18, w: 3 }));
  return P;
}
