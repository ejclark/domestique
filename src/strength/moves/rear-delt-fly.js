/**
 * Rear-delt fly, chest-supported (fix list r5): chest down on the incline
 * bench (back pad on its 45° notch, the same setting as the chest-supported
 * row on Day B, so the bench doesn't change between them), toes on the
 * floor behind the seat, light fixed dumbbells hanging under the
 * shoulders; raise them out wide to the sides. Round 4 drew it standing,
 * bent over, from the front, and riders read it as a lateral raise; now
 * the lifter is plainly face down on the pad. Set up, Finish and Don't are
 * drawn from the side (the pad, the chest on it); the rep is drawn from the
 * bench's top end (the arms go out to the sides, which a side view can't
 * show), the pad end drawn under the chin and over the hips (padFront in
 * figure-pulls.js), with a small side view on the Start card. The rep
 * starts with the arms hanging (starts: 'bottom'). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { bench, leg, arm, add, arrow, ghost } from '../figure.js';
import { frontJoints } from '../figure-views.js';
import { dbEnd, miniSide, stepBadge, padFront } from '../figure-pulls.js';

// ---- side view (set up, finish, don't): the chest-supported row's bench and body
const BENCH = { x0: 30, x1: 142, y: 140, incline: 45, hinge: 80 }; // back pad on its 45° notch
const LEGS = { near: leg([14, 167], 50, -1), far: leg([20, 167], 50, -1) }; // up on the toes behind the seat
const side = (near, more = {}) => ({ hip: [77, 125], lean: 45, head: -6, legs: LEGS, arms: { near: arm(near, 1), far: arm(add(near, [4, -2]), 1) }, ...more });
const hangSide = side([111, 145.5]); // arms straight down from the shoulders
/** Where the dumbbells wait: on the floor under the front of the pad. */
const FLOOR_DB = [118, 172];
const standing = { hip: [24, 99], lean: 2, head: 0, legs: { near: leg([26, 177], 0, -1), far: leg([22, 177], 0, -1) }, arms: { near: arm([28, 104], 1), far: arm([25, 103], 1) } };
const isStanding = (j) => j.hip[1] < 110;
const small = (at, faint = false) => dbEnd(at, { r: 7, faint });

// ---- front view (the rep), from the bench's top end: chest on the pad, head down, legs behind the bench
// Seen from the bench's top end, the floor under the toes (behind the seat, far from you) sits higher in
// the picture than the bench's near foot, so the legs and toes are hidden behind the pad, as they would be.
const FAR_FLOOR = { x0: 82, x1: 118, y: 156 };
const FEET = { near: leg([113, 145], 90, -1), far: leg([87, 145], 90, 1) };
const face = (near, more = {}) => ({ hip: [100, 130], lean: 45, head: 30, legs: FEET,
  arms: { near: arm(near, -1), far: arm([200 - near[0], near[1]], 1) }, ...more });
// the hand goes round the shoulder on one long arm: the elbow keeps its small bend (it used to fold into a row half way)
const SH = frontJoints(face([118, 146])).near.shoulder;
const round = (deg) => [SH[0] + 53 * Math.sin((deg * Math.PI) / 180), SH[1] + 53 * Math.cos((deg * Math.PI) / 180)];
const hang = face(round(5)); // arms hang under the shoulders, elbows a little bent
const wide = face(round(84)); // arms out wide, hands about level with the back
const half = face(round(45));
const PAD_TOP = 103; // the pad's end, just under the chin

export default {
  id: 'rear-delt-fly',
  short: 'Rear-delt fly',
  starts: 'bottom',
  muscles: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  // r7: name the dumbbell (riders didn't know which)
  setup: 'Back pad: 3rd notch up from flat (45°), seat flat. Fixed dumbbells by its front. Lie chest-down; lift one, then the other.',
  depth: 'arms out wide, hands about level with your back',
  up: 'raise your arms out wide to the sides, not back, elbows a little bent. Shoulders away from your ears.',
  down: 'lower slowly until the dumbbells hang under your shoulders again.',
  finish: 'Chest still on the pad, set the dumbbells on the floor one at a time. Then stand up off the bench.',
  mistake: { fault: 'Chest lifts off the pad', fix: 'chest stays down, lighter pair', parts: ['chest'] },
  tooHeavy: 'the chest lifts or the elbows bend more: use the 3 lb pair instead.',
  supports: [FAR_FLOOR], // the toes on the floor behind the seat, front view only (see FAR_FLOOR)
  sources: [],
  kit: (j, card) => {
    if (j.view === 'front') return []; // the pad goes over the body: hold() draws it
    return [...bench(BENCH),
      ...(card === 'setup' || card === 'finish' ? small(FLOOR_DB, true) : []),
      ...(card === 'setup' && isStanding(j) ? small(add(FLOOR_DB, [-14, 0])) : [])];
  },
  hold: (j, card) => {
    if (j.view === 'front') return { near: [...padFront(100, PAD_TOP), ...small(j.near.wrist), ...small(j.far.wrist)], far: [] };
    if (card === 'setup' || card === 'finish') return { near: isStanding(j) ? [] : small(j.near.wrist), far: [] };
    return { near: small(j.near.wrist), far: small(j.far.wrist, true) };
  },
  cards: {
    setup: {
      // 2, the big figure: chest on the pad, the first dumbbell just lifted, the other still on the floor
      pose: hangSide,
      cues: [
        { word: 'Chest on pad,\nhead clear', part: 'chest', at: [96, 44] },
        { word: 'One, then\nthe other', part: 'hands', at: [124, 112] },
      ],
      // 1, small: standing behind the seat, the dumbbells on the floor under the pad's front
      extra: () => [
        ...miniSide(standing, 4, 34, 76, 86, { label: 'stand behind', src: [-22, 20, 150, 182],
          more: () => [...bench(BENCH), ...small(FLOOR_DB, true), ...small(add(FLOOR_DB, [-14, 0]))] }),
        ...stepBadge(14, 44, 1),
        ...arrow([62, 124], [76, 136], { w: 3 }),
        ...stepBadge(90, 112, 2),
      ],
    },
    start: {
      view: 'front',
      pose: hang,
      say: 'Arms hang straight down, palms in, elbows a little bent. Stop each set while you could still do 2-3 more good reps.',
      cues: [
        { word: 'Arms\nhang', part: 'hands', side: 'far', at: [8, 132] },
        { word: 'Chest on\nthe pad', part: 'chest', at: [8, 52] },
      ],
      // the same moment from the side: face down on the incline pad
      extra: () => miniSide(hangSide, 130, 96, 66, 80, { src: [0, 60, 150, 182], more: (j) => [...bench(BENCH), ...small(j.near.wrist)] }),
    },
    top: {
      view: 'front',
      pose: wide,
      title: 'Arms out',
      verb: 'raise',
      ghost: 'start',
      depthAt: { x0: 22, x1: 178, y: 104 },
      cues: [
        { word: 'Out wide,\nnot back', part: 'hands', at: [126, 146] },
        { word: 'Shoulders\ndown', part: 'shoulder', at: [128, 44] },
        { word: 'Chest stays\non the pad', part: 'chest', side: 'far', at: [8, 44] },
      ],
      arrows: [{ a: [54, 170], b: [20, 146], bow: -8, label: 'up 1 s', at: [8, 132] }],
    },
    down: {
      view: 'front',
      pose: half,
      ghost: 'top',
      cues: [
        { word: 'Slow', part: 'hands', at: [154, 76] },
        { word: 'Chest still\non the pad', part: 'chest', side: 'far', at: [8, 44] },
      ],
      arrows: [{ a: [180, 116], b: [144, 160], bow: -10, label: 'down 2 s', at: [194, 178], anchor: 'end' }],
    },
    finish: {
      pose: hangSide,
      title: 'Put them down',
      cues: [
        { word: 'One at\na time', part: 'hands', at: [138, 104] },
        { word: 'Chest stays\non the pad', part: 'chest', at: [8, 52] },
      ],
      arrows: [{ a: [150, 128], b: [150, 160], label: '', at: [150, 128] }],
    },
    mistake: {
      // the chest comes up off the pad to swing the dumbbells; ghost: where the chest should stay
      behind: () => ghost([{ k: 'cap', a: [77, 125], b: add([77, 125], [33.9, -33.9]), w: 25, c: 'ghost' }]),
      pose: side([104, 128], { lean: 26, head: -2 }),
      extra: () => [...arrow([150, 100], [150, 62], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
