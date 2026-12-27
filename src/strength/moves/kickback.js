/**
 * One-arm dumbbell kickback on the flat bench (fix list r6: the easier
 * first step before skull crushers): left knee and left hand on the bench,
 * right foot on the floor, back flat; the right upper arm lies against the
 * side, level with the floor, and only the forearm moves: it straightens
 * back until the arm is straight, pauses, then swings down until it hangs.
 * The rep starts with the forearm hanging (starts: 'bottom').
 *
 * Same base as the one-arm row (row.js): the figure faces right, so the
 * near side is the lifter's right; the dumbbell waits on the floor beside
 * the bench a little ahead of the shoulder (arm long), and the standing knee bends (back flat) to
 * pick it up and to set it down. Palm in: the handle points at you, so the
 * dumbbell shows end-on. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, leg, arm, add, rad, arrow, ghost } from '../figure.js';
import { triceps, lime } from '../figure-presses.js';
import { dbEnd, flatEdge } from '../figure-pulls.js';

const BENCH = { x0: 6, x1: 172, y: 140 }; // flat: back pad 0°
// right foot on the floor a little behind the hip, knee soft, so the hanging dumbbell has room in front
// of the thigh; left knee on the bench
const LEGS = { near: leg([60, 177], 0, -1), far: leg([24, 134], 180, -1) };
const LEFT_HAND = arm([160, 134], 1); // left hand flat on the bench a little ahead of the shoulder, arm long (r9: under it, the elbow had to fold)
const HIP = [80, 101.5];
const LEAN = 81; // torso about 9° above level, head on the same line (eyes on the floor)
const pose = (wrist, bend = 1, more = {}) => ({ hip: HIP, lean: LEAN, head: 0, legs: LEGS, arms: { near: arm(wrist, bend), far: LEFT_HAND }, ...more });

// shoulder joint at (127.4, 94): the upper arm lies back along the side, level (elbow at 99.4, 94)
const ELBOW = [99.4, 94];
const fore = (deg) => add(ELBOW, [27 * Math.cos(rad(deg)), 27 * Math.sin(rad(deg))]); // 90 = hanging, 180 = straight back
const hang = pose(fore(90));
const straight = pose([72.5, 94]); // the whole arm straight back, level with the floor
const half = pose(fore(135)); // on the way down: the elbow stays, the forearm turns
// the upper arm drops to hang down and swings to fling the weight (momentum, not triceps): elbow at about (121, 121), below the body
const swung = pose([114, 146]); // r9: arm long and swung down-back (a forearm flung past straight bends the elbow backward)

/** Where the dumbbell waits: on the floor beside the bench, under the working shoulder. */
const ON_FLOOR = [146, 170];
// picking it up and putting it back: knee and hand stay on the bench, the STANDING knee bends, back flat
const reach = { hip: [98, 113], lean: 93, head: 0, legs: { near: leg([111, 177], 0, -1), far: leg([24, 134], 180, -1) },
  arms: { near: arm(ON_FLOOR, 1), far: arm([170, 134], 1) } };

export default {
  id: 'kickback',
  short: 'Kickback',
  starts: 'bottom',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad flat. A 5 lb dumbbell on the floor by the bench. Left knee and hand on the bench; bend the standing knee to lift it.',
  depth: 'arm straight back, level with the floor; pause 1 s',
  up: 'push the dumbbell back until your arm is straight. Pause 1 s; only the forearm moves.',
  down: 'let the forearm swing down until it hangs straight. The elbow stays at your side.',
  finish: 'Bend the standing knee, back flat, and set it on the floor. Then switch: right knee and right hand on the bench.',
  perSide: 'All reps with the right arm, then switch: right knee and hand on the bench, dumbbell in your left hand.',
  tooHeavy: 'the upper arm drops or swings: do it with an empty hand first.', // the start, 5 lb, is the lightest there is
  mistake: { fault: 'Upper arm swings down', fix: 'upper arm stays still at your side', parts: ['elbow'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dbEnd(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: reach,
      cues: [
        { word: 'Left knee,\nleft hand', part: 'knee', side: 'far', at: [8, 54] },
        { word: 'Bend this\nknee', part: 'knee', at: [60, 160] },
        { word: 'Dumbbell under\nyour shoulder', part: 'hands', at: [96, 62] },
      ],
      extra: flatEdge,
    },
    start: {
      pose: hang,
      say: 'Right upper arm at your side, level with the floor; forearm hangs. Stop while you could still do 2-3 more good reps.',
      cues: [
        { word: 'Upper arm\nat your side', part: 'elbow', at: [8, 50] },
        { word: 'Forearm\nhangs', part: 'hands', at: [60, 152] },
        { word: 'Back flat', part: 'back', at: [118, 44] },
      ],
      extra: lime(triceps, flatEdge),
    },
    top: {
      pose: straight,
      title: 'Arm straight',
      verb: 'straighten',
      ghost: 'start',
      depthAt: { x0: 60, x1: 100, y: 92 },
      cues: [
        { word: 'Pause 1 s', part: 'hands', at: [8, 50] },
        { word: 'Only the\nforearm moves', part: 'elbow', at: [100, 150] },
      ],
      arrows: [{ a: [104, 130], b: [70, 108], bow: -10, label: 'straighten\n1 s', at: [8, 92], anchor: 'start' }],
      extra: lime(triceps),
    },
    down: {
      pose: half,
      verb: 'lower',
      ghost: 'top',
      cues: [
        { word: 'Elbow stays\nat your side', part: 'elbow', at: [8, 50] },
        { word: 'Back flat', part: 'back', at: [118, 44] },
      ],
      arrows: [{ a: [66, 108], b: [100, 132], bow: 10, label: 'lower\n2 s', at: [8, 92], anchor: 'start' }],
      extra: lime(triceps),
    },
    finish: {
      pose: reach,
      title: 'Set it down',
      cues: [
        { word: 'Bend this\nknee', part: 'knee', at: [60, 160] },
        { word: 'Back flat', part: 'back', at: [40, 60] },
        { word: 'Down to\nthe floor', part: 'hands', at: [128, 86] },
      ],
      extra: (j) => [...flatEdge(j), ...arrow([176, 128], [176, 164], { w: 4 })],
    },
    mistake: {
      pose: swung,
      // where the upper arm belongs (at the side, level), dim over the body, and the drop from there
      extra: () => [...ghost([{ k: 'cap', a: [127.4, 94], b: ELBOW, w: 11, c: 'ghost' }]), ...arrow([100, 102], [114, 122], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
