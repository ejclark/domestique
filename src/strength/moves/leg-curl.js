/**
 * Lying leg curl on the bench's leg attachment: face down, kneecaps just
 * off the end with the knees in line with the lever's pivot, the pad on
 * the backs of the ankles. The rep starts with the legs long, curls the
 * heels up as far as the pad allows, and lowers under control. The lower
 * legs hang past the bench on purpose (hangs() lists the feet for the
 * foot check). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues; prone curls on the plate-loaded weight pegs are
 * from the maker's page (leg-attachment).
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs, pivotMark } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 132, y: 140 };
const prone = (near, far, more = {}) => ({ face: -1, hip: [96, 129], lean: -90, upper: -90, head: -4, ...more, legs: { near, far }, arms: { near: arm([26, 152], -1), far: arm([30, 152], -1) } });

// as far as the pad allows: the heels well past vertical, toward the glutes
const curled = prone(leg([118, 95], -30, 1), leg([122, 95], -30, 1));
const straight = prone(leg([175, 132], 80, 1), leg([171, 132], 80, 1));
// the pad sits on the back of the lower calf, just above the heel (not on the
// Achilles tendon); the lever pivots beside the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.76), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [0, 3]);

const cards = {
  setup: {
    pose: straight,
    cues: [
      { word: 'Knees line up\nwith pivot', part: 'knee', at: [100, 48] },
      { word: 'Pad just\nabove heels', part: 'shin', at: [110, 92] },
      { word: 'Hold the\nbench', part: 'hands', at: [8, 100] },
    ],
    extra: (j) => pivotMark(pivot(j), 'pivot', [146, 166]),
  },
  start: {
    pose: straight,
    say: 'Legs long. Brace, press your hips and belly into the pad, hands holding the bench.',
    cues: [{ word: 'Hips, belly\ninto the pad', part: 'hips', at: [84, 88] }, { word: 'Brace,\nhold bench', part: 'hands', at: [8, 100] }],
  },
  top: {
    pose: curled,
    depthAt: { x0: 92, x1: 150, y: 88 },
    cues: [{ word: 'As far as\npad allows', part: 'heel', at: [8, 44] }, { word: 'Hips\npressed down', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [186, 112], b: [150, 62], bow: 16, label: 'up\n1 s', at: [166, 46] }],
  },
  down: {
    pose: blend(curled, straight, 0.45),
    ghost: 'top',
    cues: [{ word: 'Slow,\nunder control', part: 'heel', at: [70, 44] }, { word: 'Hips\ndown', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [160, 56], b: [188, 106], bow: -14, label: 'down\n2 s', at: [194, 132], anchor: 'end' }],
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
  setup: 'Move the pad to its curl spot. Load plates on the attachment, light to start. Lie face down, knees at the pivot, pad above the heels.',
  depth: 'heels up as far as the pad allows, hips still down',
  up: 'curl your heels up as far as the pad allows, hips pressed into the pad.',
  down: 'lower your heels until your legs are long again, plates not resting.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips down; hips lift? fewer plates', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => [...bench(BENCH), ...lever({ pivot: pivot(j), pad: pad(j.near), post: [BENCH.x1 - 6, 172] })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
