/**
 * Dumbbell bench press on a flat bench, feet flat on the floor. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * Top: arms straight with a soft lockout, the dumbbells stacked over the
 * shoulder joints (figure-presses.js overShoulder). The 45° elbow angle
 * can't be seen from the side, so the Bottom card adds a view from above.
 * The way in and the way out are the scary steps with no spotter, so both
 * are drawn in two steps: Set up (1 sit, dumbbells on end on the thighs;
 * 2 lie back with them, knees up, the knees push them to the chest) and
 * Finish (1 dumbbells to the chest; 2 rock up to sit, figure-presses.js
 * mini). The Don't card's fix is about the press path.
 */
import { bench, dumbbell, leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { overShoulder, kneesUp, mini } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far, more = {}) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
// dumbbells: the near one bright, the far one dim and set a little up and back (depth)
const DEPTH = [5, -2];
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const top = overShoulder(lying([0, 0], [0, 0]));
const start = lying(top, add(top, [4, 0]));
// a straight arm tipped about 25° toward the head (shoulder at 126, 128)
const tipped = (a) => [126 + 54.5 * Math.sin(a), 128 - 54.5 * Math.cos(a)];
const DRIFT = tipped(0.44);
const bottom = lying([100, 110], add([100, 110], DEPTH));
const onChest = lying([108, 112], add([108, 112], DEPTH));
// seated on the bench end, facing left, dumbbells upright on the thighs
const seated = {
  face: -1, hip: [76, 130], lean: 10, head: 0,
  legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
  arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
};
const upright = (j) => ({ near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) });
// lying back with them: both knees up, the dumbbells on end on the knees, about to go to the chest
const lieBack = kneesUp(lying([0, 0], [0, 0]), [102, 86], { ankle: [58, 116], foot: 160 });

export default {
  id: 'db-bench',
  bail: 'press',
  short: 'Bench press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, dumbbells on end on your thighs. Lie back with them; your knees push them up to your chest. Press, feet flat.',
  depth: 'dumbbells beside your mid-chest, a light stretch',
  up: 'press up to straight arms, the dumbbells right over your shoulders.',
  finish: 'Dumbbells to your chest, then lift your knees and rock up to sit; they land on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Dumbbells drift over face', fix: 'finish over your shoulders, not your face', parts: ['hands'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup' ? upright(j) : pair(j)),
  cards: {
    setup: {
      // two steps: sit with the dumbbells on end on the thighs, then lie back with them, knees up
      pose: seated,
      frames: [
        { pose: seated, say: 'Sit, dumbbells on end on thighs' },
        { pose: lieBack, say: 'Roll back; knees push them up', arrows: [{ a: [112, 64], b: [128, 44], bow: -6 }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat, blades back and down, upper back set in the pad. Lower over 2 s, elbows ~45° out.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 46] }, { word: 'Blades back\nand down', part: 'back', at: [118, 150] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [152, 54], b: [152, 100], label: 'down\n2 s', at: [160, 70] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 84, x1: 122, y: 110 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Beside\nmid-chest', part: 'hands', at: [6, 50] }, { word: 'Wrist over\nelbow', part: 'elbow', at: [6, 92] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Finish over\nshoulders', part: 'hands', at: [6, 46] }, { word: 'Blades stay\nback, down', part: 'back', at: [118, 152] }, { word: 'Butt, head\non bench', part: 'hips', at: [6, 110] }],
      arrows: [{ a: [152, 104], b: [152, 56], label: 'up\n1 s', at: [160, 76] }],
    },
    finish: {
      pose: onChest,
      title: 'Finish safely',
      // 1 (the big figure): dumbbells to the chest; 2 (the panel): rocked up to sit, dumbbells on the thighs
      cues: [{ word: '1 Dumbbells\nto chest', part: 'hands', at: [4, 76] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [100, 94], b: [116, 66], bow: -6, label: 'rock\nup', at: [84, 46] }],
      extra: () => mini(seated, { box: { x: 120, y: 34, w: 76, h: 74 }, k: 0.42, from: [76, 130], to: [154, 82], kit: () => bench({ x0: 62, x1: 120, y: BENCH.y }), hold: upright, say: 'sit up' }),
    },
    mistake: {
      // arms straight but tipped toward the head: the dumbbells end over the face
      pose: lying(DRIFT, add(tipped(0.36), [0, -1])),
      // the right finish: a ghost dumbbell over the shoulders; the wrong path drifts on past it
      behind: () => ghost(dumbbell(top, { deg: -28, scale: 0.8 })),
      extra: () => [...arrow([120, 52], [146, 60], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
