/**
 * Incline dumbbell press: back pad at 30° (one default; steeper is for
 * later), feet flat, press the
 * dumbbells up over the shoulders to straight arms (not straight up to the
 * ceiling: on an incline that drifts toward the face). Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * The way in and out each get a full-size card, like the flat bench: Get
 * in (the Set up card: big, lying back on the pad with both knees up
 * pushing the dumbbells to the chest; panel 1, sitting with them on end on
 * the thighs) and Finish safely (big: dumbbells on the chest, knees up;
 * panel 2, sat up). The seat sits at its 10° notch so the hips don't
 * slide (figure-presses.js benchSeat).
 * The Don't card is the common movement fault, elbows flared out to a T,
 * which only shows from above.
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';
import { overShoulder, flareFromAbove, kneesUp, mini, benchSeat, feetUp } from '../figure-presses.js';

const BENCH = { x0: 34, x1: 176, y: 140, incline: 30, hinge: 92, seat: 10 };
const SEAT = { x0: 34, x1: 92, y: 140 };
const FEET = { near: leg([44, 177], 0, 1), far: leg([50, 177], 0, 1) };
const DEPTH = [5, -2];
const reclined = (near, far = add(near, DEPTH), more = {}) => ({ face: -1, hip: [84, 127], lean: 60, upper: 60, head: 2, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const top = overShoulder(reclined([0, 0]));
const start = reclined(top, add(top, [4, 0]));
const bottom = reclined([100, 88]);
// sitting up on the seat, dumbbells standing on the thighs
const seated = {
  face: -1, hip: [84, 127], lean: 12, head: 0,
  legs: FEET,
  arms: { near: arm([56, 110], 1), far: arm([61, 106], 1) },
};
const upright = (j) => ({ near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) });
// lying back on the pad with them: both knees up, the dumbbells on end on the knees
const lieBack = kneesUp(reclined([0, 0]), [104, 78], { ankle: [64, 114], foot: 160 });
// the way out, step 1: dumbbells on the chest, knees up to help you sit up
const chest = reclined([104, 96]);
const rockUp = kneesUp(chest, [104, 96], { ankle: [64, 114], foot: 160 });
// both panels top left: on the right the head is (lying back, it sits high on the incline)
const panel = (n, say) => mini(seated, { box: { x: 4, y: 34, w: 76, h: 74 }, k: 0.38, from: [84, 127], to: [44, 82], kit: () => benchSeat(BENCH), hold: upright, n, say });

export default {
  id: 'incline-press',
  bail: 'press',
  short: 'Incline press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad at 30°, seat at 10° so your hips don\'t slide. Sit, dumbbells on end on your thighs. Lie back; knees push them up.',
  depth: 'dumbbells beside your upper chest, a light stretch',
  up: 'press up over your shoulders to straight arms, not toward your face.',
  finish: 'Dumbbells to your chest, knees up, then sit up; they land on your thighs. Never drop them out to the sides.',
  tooHeavy: 'elbows flare or the dumbbells wobble: 2.5 lb lighter on the dial.',
  mistake: { fault: 'Elbows flare to a T', fix: 'elbows about 45° from your sides', parts: ['elbow'] },
  supports: [SEAT, ...feetUp(lieBack, rockUp)],
  sources: [],
  kit: () => benchSeat(BENCH),
  hold: (j, card) => (card === 'setup' ? upright(j) : pair(j)),
  cards: {
    setup: {
      // full size: the way in is the scariest step with no spotter (fix list r4)
      title: 'Get in',
      pose: lieBack,
      cues: [{ word: '2 Knees push\nthem up', part: 'knee', at: [108, 44] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 150] }],
      arrows: [{ a: [82, 48], b: [103, 48], label: '', at: [0, 0] }],
      extra: () => panel('1', 'sit'),
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat, blades back and down. Lower over 2 s, elbows about 45° from your sides.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 44] }, { word: 'Blades back\nand down', part: 'back', at: [124, 150] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [170, 56], b: [170, 102], label: 'down\n2 s', at: [158, 118] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 82, x1: 122, y: 88 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: '✓ elbows 45°' },
      cues: [{ word: 'Wrist over\nelbow', part: 'hands', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 130] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Up over your\nshoulders', part: 'hands', at: [6, 44] }, { word: 'Back on\nthe pad', part: 'back', at: [120, 152] }],
      arrows: [{ a: [170, 104], b: [170, 58], label: 'up\n1 s', at: [158, 118] }],
    },
    finish: {
      pose: rockUp,
      title: 'Finish safely',
      // 1 (the big figure): dumbbells on the chest, knees up; 2 (the panel): sat up, dumbbells on the thighs
      cues: [{ word: '1 To chest,\nknees up', part: 'hands', at: [110, 44] }, { word: 'Hold them\ntight', part: 'hands', at: [118, 160] }],
      arrows: [{ a: [106, 48], b: [84, 48], label: '', at: [0, 0] }],
      extra: () => panel('2', 'sit up'),
    },
    mistake: {
      // side view: the elbow rides up level with the shoulder (amber); the inset shows the T from above
      pose: reclined([118, 70]),
      extra: () => flareFromAbove(6, 40),
    },
  },
};
