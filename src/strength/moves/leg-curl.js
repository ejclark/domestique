/**
 * Lying leg curl on the bench's leg attachment: the pad moved to its curl
 * spot and a plate on each peg first, then face down with the kneecaps
 * just off the end of the pad and the knees in line with the lever's
 * pivot, the pad on the backs of the ankles. The rep starts with the legs
 * long (a tiny bend, not locked), curls the heels up as far as the pad
 * allows, and lowers under control. The lower legs hang past the bench on
 * purpose (hangs() lists the feet for the foot check). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues; prone curls on
 * the plate-loaded pegs are from the maker's page (leg-attachment). How
 * the pad moves to its curl spot isn't on the maker's page, so it is drawn
 * generically.
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs, pivotMark } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 128, y: 140 }; // the knees sit just past its end
const prone = (near, far, more = {}) => ({ face: -1, hip: [96, 129], lean: -90, upper: -90, head: -4, ...more, legs: { near, far }, arms: { near: arm([26, 152], -1), far: arm([30, 152], -1) } });

// the top: shins about upright over the knees, hips still down
const curled = prone(leg([138, 92], -40, 1), leg([142, 92], -40, 1));
// legs long with a tiny bend (not locked), toes pulled toward the shins
const straight = prone(leg([175, 132], 80, 1), leg([171, 132], 80, 1));
// set-up step 1: standing at the end, hands on the pad, moving it to its curl spot
const atEnd = (() => { const hip = Object.assign([154, 104], { stand: true }); return { face: -1, hip, lean: -60, head: 10, legs: { near: leg([162, 177], 180, -1), far: leg([166, 177], 180, -1) }, arms: { near: arm([141, 122], 1), far: arm([144, 121], 1) } }; })();
// step 1 draws a shorter bench so the lifter standing at its end fits the small frame
const SHORT = { x0: 20, x1: 106, y: 140 };
const REST = { pivot: [115, 134], pad: [144, 126] }; // the lever while nobody lies on the bench
// the pad sits on the back of the lower calf, just above the heel (not on the
// Achilles tendon); the lever pivots at the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.76), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [0, 3]);

const cards = {
  setup: {
    pose: straight,
    frames: [
      { pose: atEnd, say: 'Roller to curl spot, plate on each peg', arrows: [{ a: [160, 152], b: [154, 120], bow: 8 }] },
      { pose: straight, say: 'Lie face down, knees just off the pad' },
    ],
  },
  start: {
    pose: straight,
    say: 'Knees in line with the pivot. Hold the bench, hips and belly pressed into the pad.',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [70, 88] }, { word: 'Legs long,\ntiny bend', part: 'knee', at: [118, 48] }, { word: 'Toes to\nshins', part: 'foot', at: [148, 160] }],
    extra: (j) => pivotMark(pivot(j), 'pivot', [56, 170]),
  },
  top: {
    pose: curled,
    depthAt: { x0: 92, x1: 150, y: 88 },
    cues: [{ word: 'Shins about\nupright', part: 'heel', at: [8, 44] }, { word: 'Hips\npressed down', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [186, 112], b: [150, 62], bow: 16, label: 'up\n1 s', at: [166, 46] }],
  },
  down: {
    pose: blend(curled, straight, 0.45),
    ghost: 'top',
    cues: [{ word: 'Slow,\nunder control', part: 'heel', at: [70, 44] }, { word: 'Hips\ndown', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [160, 56], b: [188, 106], bow: -14, label: 'down\n2 s', at: [194, 132], anchor: 'end' }],
  },
  finish: {
    pose: straight,
    title: 'Get off',
    cues: [{ word: 'Plates\nresting', part: 'shin', at: [118, 44] }, { word: 'Feet down\nto the floor', part: 'foot', at: [70, 168] }],
    arrows: [
      { a: [60, 104], b: [120, 104], label: 'slide back', at: [56, 96] },
      { a: [186, 146], b: [186, 172], label: '', at: [0, 0] },
    ],
  },
  mistake: {
    // hips pike up off the pad to swing the heels in
    pose: { ...prone(leg([136, 96], -10, 1), leg([140, 96], -10, 1)), hip: [98, 116], lean: -70, upper: -86 },
  },
};

export default {
  id: 'leg-curl',
  short: 'Leg curl',
  starts: 'bottom',
  muscles: ['hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Pads flat (0°). Roller to its curl spot: on the backs of your lower legs, just above the heels. Plate on each peg, clips on.',
  depth: 'heels up until your shins are about upright, hips still down',
  up: 'curl your heels up until your shins are about upright, hips pressed into the pad.',
  down: 'lower your heels until your legs are long again (a tiny bend), plates not resting.',
  finish: 'After the last rep, lower until the plates rest. Push up on your hands and slide back off the end until your feet reach the floor.',
  tooHeavy: 'your hips lift off the pad: fewer plates on the pegs.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips down; still lift? fewer plates', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => (j.hip.stand
    ? [...bench(SHORT), ...lever({ ...REST, post: [SHORT.x1 - 2, 172], both: true })]
    : [...bench(BENCH), ...lever({ pivot: pivot(j), pad: pad(j.near), post: [BENCH.x1 - 2, 172], both: true })]),
  hold: () => ({ near: [], far: [] }),
  cards,
};
