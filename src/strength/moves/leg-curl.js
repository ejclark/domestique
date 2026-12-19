/**
 * Lying leg curl on the bench's leg attachment: face down, knees just off
 * the end, the pad on the backs of the ankles, heels curl toward the
 * glutes. The lower legs hang past the bench on purpose (hangs() lists the
 * feet for the foot check). Move file format: docs/strength-moves.md.
 * Cues are standard coaching cues; prone curls on the plate-loaded horns
 * are from the maker's page (leg-attachment).
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 132, y: 140 };
const prone = (near, far, more = {}) => ({ face: -1, hip: [96, 129], lean: -90, upper: -90, head: -4, ...more, legs: { near, far }, arms: { near: arm([26, 152], -1), far: arm([30, 152], -1) } });

const curled = prone(leg([132, 91], -10, 1), leg([136, 91], -10, 1));
const straight = prone(leg([175, 132], 80, 1), leg([171, 132], 80, 1));
// the pad sits on the backs of the ankles; the lever pivots beside the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.86), mul([d[1], -d[0]], 9)); };

const cards = {
  setup: {
    pose: straight,
    cues: [{ word: 'Knees just\noff the end', part: 'knee', at: [118, 52] }, { word: 'Pad on\nback of ankles', part: 'heel', at: [96, 92] }],
  },
  start: {
    pose: curled,
    say: 'Lower your heels over 2 s until your legs are almost straight.',
    cues: [{ word: 'Hips\npressed down', part: 'hips', at: [40, 60] }, { word: 'Hold the\nbench', part: 'hands', at: [8, 100] }],
    arrows: [{ a: [152, 60], b: [184, 108], bow: -14, label: 'down\n2 s', at: [160, 44] }],
  },
  bottom: {
    pose: straight,
    depthAt: { x0: 140, x1: 192, y: 120 },
    cues: [{ word: 'Legs almost\nstraight', part: 'knee', at: [110, 52] }, { word: 'Hips\ndown', part: 'hips', at: [56, 90] }],
  },
  up: {
    pose: blend(curled, straight, 0.45),
    ghost: 'bottom',
    cues: [{ word: 'Heels to\nglutes', part: 'heel', at: [70, 52] }, { word: 'Hips\npressed down', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [186, 106], b: [156, 62], bow: 14, label: 'up\n1 s', at: [166, 48] }],
  },
  mistake: {
    // hips pike up off the pad to swing the heels in
    pose: { ...prone(leg([136, 96], -10, 1), leg([140, 96], -10, 1)), hip: [98, 116], lean: -70, upper: -86 },
  },
};

export default {
  id: 'leg-curl',
  short: 'Leg curl',
  muscles: ['hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Load equal plates on both horns. Lie face down, knees just off the end, the pad on the backs of your ankles.',
  depth: 'legs almost straight, plates not resting',
  up: 'curl your heels toward your glutes, hips pressed into the pad.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips down, lighter plates', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => [...bench(BENCH), ...lever({ pivot: add(j.near.knee, [0, 3]), pad: pad(j.near), post: [BENCH.x1 - 6, 172] })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
