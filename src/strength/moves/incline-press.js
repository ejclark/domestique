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
import { dumbbell, leg, arm, blend } from '../figure.js';
import { pressed, across, flareFromAbove, kneesUp, kneeDrive, mini, benchSeat, feetUp, inFront } from '../figure-presses.js';

const BENCH = { x0: 34, x1: 176, y: 140, incline: 30, hinge: 92, seat: 10 };
const SEAT = { x0: 34, x1: 92, y: 140 };
const FEET = { near: leg([44, 177], 0, 1), far: leg([50, 177], 0, 1) };
/** The numbers the press is drawn from (the technique sheet): upper arms about 50° from the torso at the bottom, the handle across the body. */
export const PRESS = { open: 51, dip: 6, turn: 10 };
const reclined = (near, far = [near[0] + 5, near[1] - 2], more = {}) => ({ face: -1, hip: [84, 127], lean: 60, upper: 60, head: 2, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
const pair = (j) => ({
  near: across(j.near.wrist, PRESS),
  far: across(j.far.wrist, { ...PRESS, faint: true }),
});
const start = pressed(reclined([0, 0]), 0, PRESS, [2, -1]);
const bottom = pressed(reclined([0, 0]), 1, PRESS, [2, -1]);
// Get in 1: sitting back, hips against the 30° pad and leaning on it (not upright on the seat edge),
// the dumbbells standing on end on the thighs, hands on them
const seated = {
  face: -1, hip: [86, 127], lean: 38, upper: 44, head: -8,
  legs: FEET,
  arms: { near: arm([66, 106], 1), far: arm([71, 103], 1) },
};
const upright = (j) => ({ near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) });
// Get in 2: lying back on the pad, the right (near) knee kicked up under its dumbbell, which rides up to the
// chest; the left one is already there (kicked first is fine too: one knee, then the other)
const kick = kneeDrive(reclined([0, 0]), [105, 88], { ankle: [40, 104], foot: 160, far: [5, -2] });
// Get in 3: both at the chest, feet flat: press up to straight arms (the Start pose, drawn as a ghost)
const atChest = bottom;
// the way out: lying back on the pad with them: thighs pulled up (knee above the hip), the dumbbells standing
// on the front of the thighs, elbows by the ribs; drawn in front (inFront) so the thigh and forearm don't hide them.
const lieBack = kneesUp(reclined([0, 0]), [100, 98], { ankle: [50, 112], foot: 150, bend: -1 });
// the Finish card's panel, top left: on the right the head is (lying back, it sits high on the incline)
const panel = (n, say) => mini(seated, { box: { x: 4, y: 34, w: 64, h: 60 }, k: 0.36, from: [86, 127], to: [32, 82], kit: () => benchSeat(BENCH), hold: upright, n, say });

export default {
  id: 'incline-press',
  bail: 'press',
  short: 'Incline press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  grip: 'One dumbbell in each hand. Palms face your feet, turned in a little.',
  bench: 'Bench: back pad to the 2nd notch up from flat, seat up one notch.',
  way: 'Dumbbells on your thighs, lie back, kick each knee to bring them up.',
  setup: 'Back pad 2nd notch up from flat (30°), seat one notch up (10°). Shake-test each dial: plates must not move. Then put them by the bench.',
  depth: 'dumbbells beside your upper chest, a light stretch',
  up: 'press up over your shoulders to straight arms, not toward your face. Stop while you could still do 2-3 more good reps.',
  finish: 'Lower to chest, hold them tight, knees up, rock up to sitting, onto your thighs. Never drop them out to the sides: it breaks the dials.',
  tooHeavy: 'elbows flare or they wobble: 2.5 lb lighter (back in its cradle, turn the dial).',
  mistake: { fault: 'Elbows flare to a T', fix: 'elbows about 45° from your sides', parts: ['elbow'] },
  supports: [SEAT, ...feetUp(lieBack, kick)],
  sources: [],
  kit: () => benchSeat(BENCH),
  hold: (j, card) => (card === 'setup' || card === 'finish' ? { near: [], far: [] } : pair(j)), // the way in/out: drawn in front (inFront)
  angled: { ...PRESS, pad: BENCH, upper: true, turned: true, stand: { lift: 24, aim: [112, 104, 0], mid: [100, 122] } }, // seen from the feet as well, square to the pad (angled.js)
  cards: {
    setup: {
      // the way in is the scariest step with no spotter (fix list r4, r5, r7): three full-size steps. Round 10's
      // riders couldn't see how the dumbbells got from the thighs to straight arms, so the knee kick gets its own
      // card, and Get in 1 sits back against the pad (an upright sit on the seat edge read as the wrong place).
      title: 'Get in',
      pose: atChest,
      ghost: 'start',
      hold: (j) => pair(j),
      frames: [
        // the near dumbbell on top (extra): the forearm and thigh would hide it at full size
        { pose: seated, hold: (j) => ({ near: [], far: upright(j).far }), extra: (j) => upright(j).near, say: 'Sit back against the pad, dumbbells on your thighs',
          cues: [{ word: 'Hips back\nto the pad', part: 'hips', at: [124, 156] }, { word: 'Dumbbells\non thighs', part: 'hands', at: [6, 50] }] },
        { pose: kick, say: 'Hold both tight. Lie back and kick the right knee up so that dumbbell rides to your chest, then the left',
          hold: (j) => ({ near: [], far: across(j.far.wrist, { ...PRESS, faint: true }) }),
          extra: (j) => inFront(j, { deg: 90, scale: 0.9, nudge: [2, 1] }),
          cues: [{ word: 'Knee kicks it\nto chest', part: 'knee', at: [4, 46] }, { word: 'Then the\nleft knee', part: 'knee', side: 'far', at: [74, 156] }],
          arrows: [{ a: [64, 128], b: [70, 104], bow: -3, label: '', at: [0, 0] }] },
        { pose: atChest, say: 'Press up to straight arms',
          cues: [{ word: 'Feet flat', part: 'foot', at: [6, 150] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 150] }],
          arrows: [{ a: [170, 104], b: [170, 58], label: '', at: [0, 0] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat, blades back and down. Lower over 2 s, elbows about 45° from your sides.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 44] }, { word: 'Blades back\nand down', part: 'back', at: [124, 150] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [170, 56], b: [170, 102], label: 'down\n2 s', at: [158, 118] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: bottom.arms.near.wrist[0] - 18, x1: bottom.arms.near.wrist[0] + 22, y: bottom.arms.near.wrist[1] },
      inset: { above: 50, wrong: 90, at: [124, 34], label: '✓ elbows 50°' },
      cues: [{ word: 'Wrist over\nelbow', part: 'hands', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 130] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Up over your\nshoulders', part: 'hands', at: [6, 44] }, { word: 'Back on\nthe pad', part: 'back', at: [120, 152] }],
      arrows: [{ a: [170, 104], b: [170, 58], label: 'up\n1 s', at: [158, 118] }],
    },
    finish: {
      // the way in, run backwards: 1 (big) dumbbells to the chest, knees up; 2 (panel) rocked up to sit
      pose: lieBack,
      title: 'Finish safely',
      cues: [{ word: '1 To chest,\nknees up', part: 'knee', at: [112, 44] }, { word: 'Hold them\ntight', part: 'hands', at: [96, 164] }],
      arrows: [{ a: [92, 66], b: [70, 52], label: '', at: [0, 0] }],
      extra: (j) => [...inFront(j, { nudge: [3, 1] }), ...panel('2', 'sit up')],
    },
    mistake: {
      // side view: the elbow rides up level with the shoulder (amber); the inset shows the T from above
      pose: reclined([118, 70]),
      extra: () => flareFromAbove(6, 40),
    },
  },
};
