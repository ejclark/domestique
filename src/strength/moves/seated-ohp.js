/**
 * Seated dumbbell shoulder press: back pad at 85°, the most upright notch
 * (one default), back against it, feet flat; press the dumbbells from the shoulders to straight
 * arms overhead. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 *
 * The set-up has two steps (one knee at a time kicks each dumbbell up).
 * A full-size version was tried in r4: from the side the kicked dumbbell
 * hides behind the raised thigh, so the two frames read better.
 * The rep starts at the bottom (starts: 'bottom'): once the dumbbells are
 * kicked up to the shoulders, that is where every rep begins and ends.
 * The top stacks the hands over the shoulder joints with a soft lockout
 * (figure-presses.js overShoulder); a Finish card shows the way down.
 *
 * muscles is empty on purpose: figure.js has no shoulder muscle, so the
 * deltoid is drawn in lime by figure-presses.js delts() on the cards.
 */
import { dumbbell, leg, arm, blend, add, ghost } from '../figure.js';
import { delts, lime, overShoulder, benchSeat, inFront, feetUp } from '../figure-presses.js';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 85, hinge: 110, seat: 10 }; // seat at its 10° notch: hips don't slide
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const DEPTH = [5, -2];
const seated = (near, far = add(near, DEPTH), more = {}) => ({ face: -1, hip: [95, 137], lean: 5, upper: 5, head: 0, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
const held = (at, faint = false) => dumbbell(at, { deg: -15, scale: 0.7, faint });
const up = overShoulder(seated([0, 0]));
// at the top the head moves forward a little once the dumbbells pass it, in front of the arms (head turned a touch forward)
// and the soft lockout's elbow sits a touch back (bend +1) so the head shows in front of the arm
const top = seated(up, add(up, [4, 0]), { head: 22, arms: { near: arm(up, 1), far: arm(add(up, [4, 0]), 1) } });
const low = seated([80, 82]);
// the kick, drawn full size (fix list r5): the near knee lifts, the dumbbell standing on it rides up and the hand
// carries it on to the shoulder (a ghost there); the other dumbbell waits on its thigh. The kicked one is drawn in
// front (inFront) so the raised thigh doesn't hide it.
const kickOne = seated([62, 92], [71, 116], { legs: { near: leg([58, 146], 80, 1), far: FEET.far }, arms: { near: arm([62, 92], -1), far: arm([71, 116], 1) } });
const thighs = (more) => seated([66, 120], [71, 116], { arms: { near: arm([66, 120], 1), far: arm([71, 116], 1) }, ...more });

export default {
  id: 'seated-ohp',
  bail: 'overhead',
  short: 'Seated press',
  scale: 0.86,
  starts: 'bottom',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad all the way up (85°), seat one notch up (10°). Shake-test each dial: plates must not move. Kick each one up.',
  depth: 'arms straight, the dumbbells over your shoulders',
  up: 'press to straight arms. Once the dumbbells pass your forehead, move your head forward a little.',
  down: 'lower to chin height or just below, forearms upright. Stop while you could still do 2-3 more good reps.',
  finish: 'Lower the dumbbells to your shoulders, then to your thighs, one at a time. Never drop them from overhead.',
  tooHeavy: 'back arches off the pad: 2.5 lb lighter (back in its cradle, turn the dial).',
  mistake: { fault: 'Back arches off the pad', fix: 'ribs down, glutes tight, back on pad', parts: ['back'] },
  supports: [SEAT, ...feetUp(kickOne).slice(0, 1)],
  sources: [],
  kit: () => benchSeat(BENCH),
  hold: (j, card) => (card === 'setup' ? { near: [], far: [] } // the kicked one: inFront; the waiting one hides behind the thigh
    : card === 'finish' ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : { near: held(j.near.wrist), far: held(j.far.wrist, true) }),
  cards: {
    setup: {
      // full size: 2, one knee lifts and kicks that dumbbell up to the shoulder (ghost, on top so it shows);
      // panel 1, sitting with both on the thighs. The move's scale shrinks extra toward (100, floor), so the
      // panel's box is given in pose units that land at x 126-196, y 34-118 on the card.
      // two full-size steps (Get in 1, Get in 2): sit with both on the thighs, then the kick; the sitting step
      // was a small panel inside the kick picture, too small for blind riders to call safe (round 8)
      title: 'Get in',
      pose: kickOne,
      frames: [
        // the near dumbbell on top (extra): the forearm and thigh would hide it at full size
        { pose: thighs(), say: 'Sit, back on the pad, dumbbells on thighs', hold: (q) => ({ near: [], far: dumbbell(q.far.wrist, { deg: 90, faint: true }) }), extra: (q) => dumbbell(q.near.wrist, { deg: 90 }) },
        { pose: kickOne, say: 'One knee kicks it up to your shoulder',
          cues: [{ word: 'Knee\nkicks\nit up', part: 'knee', at: [4, 84] }, { word: 'Back on\nthe pad', part: 'back', at: [132, 132] }],
          extra: (j) => [...ghost(dumbbell([82, 78], { deg: -15, scale: 0.8 })), ...inFront(j, { scale: 0.9, nudge: [1, 0] })] },
      ],
    },
    start: {
      pose: low,
      say: 'Dumbbells at your shoulders, palms forward, forearms upright, elbows a little in front of your body.',
      cues: [{ word: 'Elbows a bit\nin front', part: 'elbow', at: [4, 48] }, { word: 'Head\nneutral', part: 'head', at: [138, 54] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 110] }],
      extra: lime(delts),
    },
    top: {
      pose: top,
      depthAt: { x0: 84, x1: 124, y: up[1] },
      ghost: 'start',
      cues: [{ word: 'Arms\nstraight', part: 'hands', at: [128, 44] }, { word: 'Past\nforehead:\nhead forward', part: 'head', at: [108, 76] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 118] }],
      arrows: [{ a: [36, 98], b: [36, 50], label: 'up\n1 s', at: [46, 66] }],
      extra: lime(delts),
    },
    down: {
      pose: blend(low, top, 0.55),
      ghost: 'top',
      cues: [{ word: 'Forearms\nupright', part: 'elbow', at: [6, 110] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 110] }],
      arrows: [{ a: [30, 28], b: [30, 76], label: 'down\n2 s', at: [40, 44] }],
      extra: lime(delts),
    },
    finish: {
      pose: thighs(),
      title: 'Finish safely',
      ghost: 'start',
      cues: [{ word: 'Dumbbells\nto thighs', part: 'hands', at: [128, 150] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 110] }],
      arrows: [{ a: [76, 70], b: [60, 104], bow: 10, label: 'one at\na time', at: [4, 50] }],
    },
    mistake: {
      // lower back off the pad, chest tipped back: the press leans on the spine
      pose: seated([90, 44], add([90, 44], DEPTH), { hip: [88, 137], lean: -12, upper: 24 }),
      ghost: 'top',
    },
  },
};
