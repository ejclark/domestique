/**
 * Incline dumbbell press: back pad at 30° (one default; steeper is for
 * later), feet flat, press the
 * dumbbells up over the shoulders to straight arms (not straight up to the
 * ceiling: on an incline that drifts toward the face). Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * The way in and out are drawn in two steps, like the flat bench: Set up
 * (1 sit, dumbbells on end on the thighs; 2 lie back with them, knees up)
 * and Finish (1 dumbbells to the chest; 2 sit up, figure-presses.js mini).
 * The Don't card is the common movement fault, elbows flared out to a T,
 * which only shows from above.
 */
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
import { overShoulder, flareFromAbove, kneesUp, mini } from '../figure-presses.js';

const BENCH = { x0: 34, x1: 176, y: 140, incline: 30, hinge: 92 };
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

export default {
  id: 'incline-press',
  bail: 'press',
  short: 'Incline press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad at 30°, seat at 10°. Sit, dumbbells on end on your thighs. Lie back with them; your knees push them up. Press, feet flat.',
  depth: 'dumbbells beside your upper chest, a light stretch',
  up: 'press up over your shoulders to straight arms, not toward your face.',
  finish: 'Dumbbells to your chest, then lift your knees and sit up; they land on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Elbows flare to a T', fix: 'elbows about 45° from body', parts: ['elbow'] },
  supports: [SEAT],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup' ? upright(j) : pair(j)),
  cards: {
    setup: {
      pose: seated,
      frames: [
        { pose: seated, say: 'Sit, dumbbells on end on thighs' },
        { pose: lieBack, say: 'Roll back; knees push them up', arrows: [{ a: [114, 56], b: [132, 36], bow: -6 }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat, blades back and down, upper back in the pad. Lower over 2 s to your upper chest.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 44] }, { word: 'Blades back\nand down', part: 'back', at: [124, 150] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [170, 56], b: [170, 102], label: 'down\n2 s', at: [158, 118] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 82, x1: 122, y: 88 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Wrist over\nelbow', part: 'hands', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 130] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Up over your\nshoulders', part: 'hands', at: [6, 44] }, { word: 'Back on\nthe pad', part: 'back', at: [120, 152] }],
      arrows: [{ a: [170, 104], b: [170, 58], label: 'up\n1 s', at: [158, 118] }],
    },
    finish: {
      pose: reclined([104, 96]),
      title: 'Finish safely',
      // 1 (the big figure): dumbbells to the chest; 2 (the panel): sat up, dumbbells on the thighs
      cues: [{ word: '1 Dumbbells\nto chest', part: 'hands', at: [4, 64] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [112, 84], b: [118, 60], bow: -6, label: 'sit\nup', at: [92, 44] }],
      extra: () => mini(seated, { box: { x: 122, y: 34, w: 74, h: 74 }, k: 0.4, from: [84, 127], to: [154, 85], kit: () => bench(BENCH), hold: upright, say: 'sit up' }),
    },
    mistake: {
      // side view: the elbow rides up level with the shoulder (amber); the inset shows the T from above
      pose: reclined([118, 70]),
      extra: () => flareFromAbove(6, 40),
    },
  },
};
