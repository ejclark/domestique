/**
 * Seated dumbbell shoulder press: back pad at 85°, the most upright notch
 * (one default), back against it, feet flat; press the dumbbells from the shoulders to straight
 * arms overhead. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.ts
 * covers form).
 *
 * The way in is three full-size steps (fix list r7): sit with both on the
 * thighs, the right knee kicks its dumbbell to the shoulder, then the left
 * knee kicks the other one up. The kicked dumbbell is drawn in front of the
 * raised thigh (inFront) so it doesn't hide. No move scale (it was 0.86):
 * the kick reads bigger, and the top still clears the title.
 * The rep starts at the bottom (starts: 'bottom'): once the dumbbells are
 * kicked up to the shoulders, that is where every rep begins and ends.
 * The top stacks the hands over the shoulder joints with a soft lockout
 * (figure-presses.ts overShoulder); a Finish card shows the way down.
 *
 * muscles is empty on purpose: figure.ts has no shoulder muscle, so the
 * deltoid is drawn in lime by figure-presses.ts delts() on the cards.
 */
import { dumbbell, leg, arm, blend, add, ghost } from '../figure.ts';
import { delts, lime, overShoulder, benchSeat, inFront, feetUp } from '../figure-presses.ts';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 85, hinge: 110, seat: 10 }; // seat at its 10° notch: hips don't slide
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const DEPTH = [5, -2];
const seated = (near, far = add(near, DEPTH), more = {}) => ({ face: -1, hip: [95, 137], lean: 5, upper: 5, head: 0, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
const held = (at, faint = false) => dumbbell(at, { deg: -15, scale: 0.7, faint });
const up = overShoulder(seated([0, 0]));
// at the top the head moves forward a little once the dumbbells pass it, in front of the arms (head turned a touch forward)
// (r9: a soft lockout can't bend the elbow backward, so the head comes a little further forward instead)
const top = seated(up, add(up, [4, 0]), { head: 32, arms: { near: arm(up, 1), far: arm(add(up, [4, 0]), 1) } });
const low = seated([80, 82]);
// the kick, drawn full size (fix list r5): the near knee lifts, the dumbbell standing on it rides up and the hand
// carries it on to the shoulder (a ghost there); the other dumbbell waits on its thigh. The kicked one is drawn in
// front (inFront) so the raised thigh doesn't hide it.
const kickOne = seated([69, 84], [71, 116], { legs: { near: leg([62, 142], 80, 1), far: FEET.far }, arms: { near: arm([69, 84], -1), far: arm([71, 116], 1) } });
// then the left: the right one already at its shoulder, the left (far) knee kicks its dumbbell up the same way
const kickTwo = seated([80, 82], [64, 94], { legs: { near: FEET.near, far: leg([58, 150], 80, 1) }, arms: { near: arm([80, 82], -1), far: arm([64, 94], -1) } });
const thighs = (more?) => seated([66, 120], [71, 116], { arms: { near: arm([66, 120], 1), far: arm([71, 116], 1) }, ...more });

export default {
  id: 'seated-ohp',
  bail: 'overhead',
  short: 'Seated press',
  starts: 'bottom',
  muscles: [],
  tempo: { down: 2, up: 1 },
  depth: 'arms straight, the dumbbells over your shoulders',
  up: 'press to straight arms. Once they pass your forehead, move your head slightly forward between your arms.',
  mistake: { fault: 'Back arches off the pad', fix: 'ribs down, glutes tight, back on pad', parts: ['back'] },
  supports: [SEAT, ...feetUp(kickOne).slice(0, 1), ...feetUp(kickTwo).slice(1)],
  sources: [],
  kit: () => benchSeat(BENCH),
  hold: (j, card) => (card === 'setup' ? { near: [], far: [] } // the kicked one: inFront; the waiting one hides behind the thigh
    : card === 'finish' ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : { near: held(j.near.wrist), far: held(j.far.wrist, true) }),
  cards: {
    setup: {
      // three full-size steps: sit with both on the thighs, the right knee's kick, the left knee's kick; the
      // sitting step was a small panel inside the kick picture, too small for blind riders to call safe (round 8)
      title: 'Get in',
      pose: kickTwo,
      frames: [
        // the near dumbbell on top (extra): the forearm and thigh would hide it at full size
        { pose: thighs(), say: 'Sit, back on the pad, dumbbells on thighs', hold: (q) => ({ near: [], far: dumbbell(q.far.wrist, { deg: 90, faint: true }) }), extra: (q) => dumbbell(q.near.wrist, { deg: 90 }) },
        // fix list r7: the kick drawn big (knee high, the dumbbell full size and in front), and both dumbbells come up
        { pose: kickOne, say: 'Hold both tight. Kick the right knee up so that dumbbell rides to your right shoulder',
          extra: (j) => [...ghost(dumbbell([82, 74], { deg: -15, scale: 0.8 })), ...inFront(j, { scale: 1, nudge: [1, 0] })] },
        { pose: kickTwo, say: 'Then kick the left knee up so the other one rides to your left shoulder',
          hold: (q) => ({ near: held(q.near.wrist), far: [] }),
          extra: (j) => [...ghost(dumbbell([86, 72], { deg: -15, scale: 0.8 })), ...inFront(j, { scale: 1, nudge: [1, 0], side: 'far' })] },
      ],
    },
    start: {
      pose: low,
      extra: lime(delts),
    },
    top: {
      pose: top,
      depthAt: { x0: 84, x1: 124, y: up[1] },
      ghost: 'start',
      extra: lime(delts),
    },
    down: {
      pose: blend(low, top, 0.55),
      ghost: 'top',
      extra: lime(delts),
    },
    finish: {
      pose: thighs(),
      title: 'Finish safely',
      ghost: 'start',
    },
    mistake: {
      // lower back off the pad, chest tipped back: the press leans on the spine
      pose: seated([90, 52], add([90, 52], DEPTH), { hip: [88, 137], lean: -12, upper: 24 }),
      ghost: 'top',
    },
  },
};
