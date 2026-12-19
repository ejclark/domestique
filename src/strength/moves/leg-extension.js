/**
 * Leg extension on the bench's leg attachment: sit on the end, the pad on
 * the lower shins, straighten the knees, lower under control. The feet
 * hang under the pad on purpose (hangs() lists them for the foot check).
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues; the plate-loaded horns are from the maker's page (leg-attachment).
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2, arrow } from '../figure.js';
import { lever, hangs } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 120, y: 140 };
const HIP = [86, 129];
const seat = (near, far, more = {}) => ({ hip: HIP, lean: -6, head: 2, ...more, legs: { near, far }, arms: { near: arm([94, 133], 1), far: arm([91, 132], 1) } });

const top = seat(leg([165.5, 123], -75, -1), leg([161.5, 123], -75, -1));
const low = seat(leg([128, 170], 12, -1), leg([124, 170], 12, -1));
// the pad rides on the front of the lower shin; the lever pivots beside the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.86), mul([d[1], -d[0]], 9)); };

const cards = {
  setup: {
    pose: low,
    cues: [{ word: 'Knees at the\nseat edge', part: 'knee', at: [118, 52] }, { word: 'Pad on\nlower shin', part: 'shin', at: [148, 104] }],
  },
  start: {
    pose: top,
    say: 'Lower the pad over 2 s, all the way under control.',
    cues: [{ word: 'Hold the\nseat', part: 'hands', at: [8, 166] }, { word: 'Back\nstays put', part: 'back', at: [6, 96] }],
    arrows: [{ a: [184, 116], b: [160, 168], bow: -14, label: 'down\n2 s', at: [156, 70] }],
  },
  bottom: {
    pose: low,
    depthAt: { x0: 112, x1: 150, y: 177 },
    cues: [{ word: 'Knees bent\nabout 90°', part: 'knee', at: [118, 52] }, { word: 'Hips on\nthe seat', part: 'hips', at: [16, 96] }],
  },
  up: {
    pose: blend(top, low, 0.45),
    ghost: 'bottom',
    cues: [{ word: 'Squeeze\nthighs', part: 'thigh', at: [100, 54] }, { word: 'Hips stay\ndown', part: 'hips', at: [16, 96] }],
    arrows: [{ a: [158, 170], b: [184, 120], bow: 14, label: 'up\n1 s', at: [166, 60] }],
  },
  mistake: {
    pose: { ...seat(leg([162, 112], -70, -1), leg([158, 112], -70, -1)), hip: [90, 120], lean: -30, head: 14, arms: { near: arm([88, 128], 1), far: arm([85, 127], 1) } },
  },
};

export default {
  id: 'leg-extension',
  short: 'Leg extension',
  muscles: ['quads'],
  tempo: { down: 2, up: 1 },
  setup: 'Load the same plates on each horn. Sit with the backs of your knees at the seat edge, pad on your lower shins.',
  depth: 'knees bent about 90°, plates not resting',
  up: 'straighten your knees until your legs are straight, squeeze your thighs.',
  mistake: { fault: 'Hips lift, weight swings', fix: 'hold the seat, lift slower', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => [...bench(BENCH), ...lever({ pivot: add(j.near.knee, [1, 2]), pad: pad(j.near), post: [BENCH.x1 - 6, 172], side: -1 })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
