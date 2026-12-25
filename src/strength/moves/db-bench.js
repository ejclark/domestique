/**
 * Dumbbell bench press on a flat bench, feet flat on the floor. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * Top: arms straight with a soft lockout, the dumbbells stacked over the
 * shoulder joints (figure-presses.js overShoulder). The elbow angle
 * can't be seen from the side, so the Bottom card adds a view from above.
 * The way in and the way out are the scary steps with no spotter, so each
 * gets a full-size card: Get in (the Set up card: big, lying back with the
 * knees up pushing the dumbbells to the chest; a small panel 1 shows
 * sitting with them on end on the thighs) and Finish safely (big:
 * dumbbells on the chest, knees up; panel 2: rocked up to sit). The two
 * small half-size frames were too small to read (fix list r4). The Don't
 * card's fix is about the press path.
 */
import { bench, dumbbell, leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { overShoulder, pressed, across, kneesUp, kneeDrive, mini, feetUp, inFront } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far, more = {}) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
/**
 * The numbers both views are drawn from (the lift-technique job's bench sheet, Dec 24): the upper arm 60° from the
 * torso at the bottom (45 to 70 is right, 90 is not), so the weights drift about 15 cm on the way up, near the 13 measured
 * with a bar (Larsen 2021); up to 20° below the shoulder; the handle across the body.
 */
export const PRESS = { open: 60, dip: 12, turn: 10, room: [45, 70] };
// palms to the feet, turned in a little: the dumbbells lie across the lifter, so side-on you see their ends
const pair = (j) => ({ near: across(j.near.wrist, PRESS), far: across(j.far.wrist, { ...PRESS, faint: true }) });
const top = overShoulder(lying([0, 0], [0, 0]));
const flat = lying([0, 0], [0, 0]);
const start = pressed(flat, 0, PRESS);
// a straight arm tipped about 25° toward the head (shoulder at 126, 128)
const tipped = (a) => [126 + 54.5 * Math.sin(a), 128 - 54.5 * Math.cos(a)];
const DRIFT = tipped(0.44);
// elbows out from the sides, so the weights come down beside the mid-chest, not over the stomach
const bottom = pressed(flat, 1, PRESS);
// seated on the bench end, facing left, dumbbells upright on the thighs
const seated = {
  face: -1, hip: [76, 130], lean: 10, head: 0,
  legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
  arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
};
const upright = (j) => ({ near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) });
// lying back with them: both knees up, the dumbbells on end on the knees, about to go to the chest
// thighs pulled up toward the chest (knee above the hip), dumbbells standing on the front of the thighs by the knees,
// elbows by the ribs, only to lie back: drawn in front (inFront) so the thigh and forearm don't hide them
const lieBack = kneesUp(lying([0, 0], [0, 0]), [99, 108], { ankle: [48, 112], foot: 150, bend: -1 });
// Get in 2: lying back, the right (near) knee kicked up so its dumbbell rides up to the chest; the left one next
const kick = kneeDrive(lying([0, 0], [0, 0]), [101, 104], { ankle: [36, 100], foot: 160, far: [5, -2] });
// Get in 3: both at the chest, feet flat: press up to straight arms (Start, drawn as a ghost)
const atChest = bottom;
const INSET_AT = [124, 34];

export default {
  id: 'db-bench',
  bail: 'press',
  short: 'Bench press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  grip: 'One dumbbell in each hand. Palms face your feet, turned in a little.',
  bench: 'Bench flat.',
  way: 'Dumbbells on your thighs, lie back, kick each knee to bring them up.',
  setup: 'Back pad and seat flat. Shake-test each dial: plates must not move. Dumbbells out of the cradles to the bench end.',
  depth: 'dumbbells beside your mid-chest, a light stretch',
  up: 'press to straight arms over your shoulders. Stop while you could still do 2-3 more good reps.',
  finish: 'Lower to chest, hold them tight, knees up, rock up to sitting, onto your thighs. Never drop them out to the sides: it breaks the dials.',
  tooHeavy: 'elbows flare or the dumbbells wobble: 2.5 lb lighter on the dial.', // pinned in engine.test.js
  mistake: { fault: 'Dumbbells drift over face', fix: 'finish over your shoulders, not your face', parts: ['hands'] },
  supports: [BENCH, ...feetUp(lieBack, kick)],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup' || card === 'finish' ? { near: [], far: [] } : pair(j)), // the way in/out: drawn in front (inFront)
  angled: { ...PRESS, pad: BENCH, turned: true }, // seen from the feet as well, a little above: the elbows open and the weights go up (angled.js)
  cards: {
    setup: {
      // the way in is the scariest step with no spotter (fix list r4, r7): three full-size steps. Round 10's riders
      // couldn't see how the dumbbells got from the thighs to straight arms, so the knee kick gets its own card.
      title: 'Get in',
      pose: atChest,
      ghost: 'start',
      hold: (j) => pair(j),
      frames: [
        // the near dumbbell on top (extra): the forearm and thigh would hide it at full size
        { pose: seated, hold: (j) => ({ near: [], far: upright(j).far }), extra: (j) => upright(j).near, say: 'Sit on the end, dumbbells on your thighs',
          cues: [{ word: 'Dumbbells\non thighs', part: 'hands', at: [6, 50] }, { word: 'Sit on\nthe end', part: 'hips', at: [124, 150] }] },
        { pose: kick, say: 'Hold both tight. Lie back and kick the right knee up so that dumbbell rides to your chest, then the left',
          hold: (j) => ({ near: [], far: across(j.far.wrist, { ...PRESS, faint: true }) }),
          extra: (j) => inFront(j, { deg: 90, scale: 0.9, nudge: [2, 1] }),
          cues: [{ word: 'Knee kicks it\nto chest', part: 'knee', at: [4, 46] }, { word: 'Then the\nleft knee', part: 'knee', side: 'far', at: [96, 156] }],
          arrows: [{ a: [58, 132], b: [64, 108], bow: -3, label: '', at: [0, 0] }] },
        { pose: atChest, say: 'Press up to straight arms',
          cues: [{ word: 'Feet flat', part: 'foot', at: [6, 150] }, { word: 'Blades back\nand down', part: 'back', at: [114, 150] }],
          arrows: [{ a: [160, 104], b: [160, 56], label: '', at: [0, 0] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat, blades back and down. Lower over 2 s, elbows halfway out from your sides.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 46] }, { word: 'Blades back\nand down', part: 'back', at: [118, 150] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [152, 54], b: [152, 100], label: 'down\n2 s', at: [160, 70] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: bottom.arms.near.wrist[0] - 16, x1: bottom.arms.near.wrist[0] + 22, y: bottom.arms.near.wrist[1] },
      cues: [{ word: 'Beside\nmid-chest', part: 'hands', at: [6, 50] }, { word: 'Wrist over\nelbow', part: 'elbow', at: [6, 92] }],
      inset: { above: PRESS.open, wrong: 90, at: INSET_AT, label: `✓ elbows ${PRESS.open}°` },
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Finish over\nshoulders', part: 'hands', at: [6, 46] }, { word: 'Blades stay\nback, down', part: 'back', at: [118, 152] }, { word: 'Butt, head\non bench', part: 'hips', at: [6, 110] }],
      arrows: [{ a: [152, 104], b: [152, 56], label: 'up\n1 s', at: [160, 76] }],
    },
    finish: {
      // the way in, run backwards: the same knees-up picture (1, big), then rocked up to sit (2, panel)
      pose: lieBack,
      title: 'Finish safely',
      cues: [{ word: '1 To chest,\nknees up', part: 'knee', at: [6, 50] }, { word: 'Hold them\ntight', part: 'hands', at: [96, 164] }],
      arrows: [{ a: [104, 76], b: [120, 62], bow: -4, label: '', at: [0, 0] }],
      extra: (j) => [...inFront(j, { scale: 1, nudge: [3, 1] }), ...mini(seated, { box: { x: 122, y: 34, w: 74, h: 78 }, k: 0.44, from: [76, 130], to: [164, 86], kit: () => bench({ x0: 62, x1: 120, y: BENCH.y }), hold: upright, say: 'sit up' })],
    },
    mistake: {
      // arms straight but tipped toward the head: the dumbbells end over the face
      pose: lying(DRIFT, add(tipped(0.36), [0, -1])),
      // the right finish: a ghost dumbbell over the shoulders; the wrong path drifts on past it
      behind: () => ghost(across(top, PRESS)),
      extra: () => [...arrow([120, 52], [146, 60], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
