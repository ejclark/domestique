/**
 * Leg extension on the bench's leg attachment: sit on the end, knees in
 * line with the lever's pivot, the pad on the lower shins; the rep starts
 * low (knees bent about 90°), straightens without snapping into lockout,
 * and lowers under control. The feet hang under the pad on purpose
 * (hangs() lists them for the foot check). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues; the
 * plate-loaded weight pegs are from the maker's page (leg-attachment).
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs, pivotMark } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 120, y: 140 };
const HIP = [86, 129];
// hands grip the seat beside the hips
const seat = (near, far, more = {}) => ({ hip: HIP, lean: -2, head: 2, ...more, legs: { near, far }, arms: { near: arm([93, 134], 1), far: arm([90, 133], 1) } });

const top = seat(leg([165.5, 123], -95, -1), leg([161.5, 123], -95, -1));
// toes pulled up toward the shins, so the pad stays on the shin, not the foot
const low = seat(leg([128, 170], -14, -1), leg([124, 170], -14, -1));
// the pad rides on the front of the shin just above the ankle; the lever pivots beside the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.74), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [1, 2]);

const cards = {
  setup: {
    pose: low,
    cues: [
      { word: 'Knee lines up\nwith pivot', part: 'knee', at: [100, 44] },
      { word: 'Pad just\nabove ankle', part: 'shin', at: [140, 96] },
      { word: 'Grip the\nseat', part: 'hands', at: [8, 96] },
    ],
    extra: (j) => pivotMark(pivot(j), 'pivot', [146, 130]),
  },
  start: {
    pose: low,
    say: 'Sit tall, grip the seat, knees bent about 90°, the plates just lifted.',
    cues: [{ word: 'Grip the\nseat', part: 'hands', at: [8, 96] }, { word: 'Sit\ntall', part: 'back', at: [24, 60] }],
  },
  top: {
    pose: top,
    depthAt: { x0: 150, x1: 196, y: 112 },
    cues: [{ word: 'Squeeze\nthighs', part: 'thigh', at: [96, 84] }, { word: 'No snap\nat the top', part: 'knee', at: [122, 44] }, { word: 'Sit tall,\nhips glued', part: 'hips', at: [8, 96] }],
    arrows: [{ a: [150, 174], b: [182, 134], bow: 14, label: 'up\n1 s', at: [194, 168], anchor: 'end' }],
  },
  down: {
    pose: blend(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [16, 96] }, { word: 'Slow,\nunder control', part: 'shin', at: [96, 44] }],
    arrows: [{ a: [186, 118], b: [162, 168], bow: -14, label: 'down\n2 s', at: [196, 98], anchor: 'end' }],
  },
  mistake: {
    pose: { ...seat(leg([162, 112], -70, -1), leg([158, 112], -70, -1)), hip: [90, 120], lean: -30, head: 14, arms: { near: arm([88, 128], 1), far: arm([85, 127], 1) } },
  },
};

export default {
  id: 'leg-extension',
  short: 'Leg extension',
  starts: 'bottom',
  muscles: ['quads'],
  tempo: { down: 2, up: 1 },
  setup: 'Load plates on the attachment, 5-10 lb a side to start. Knees at the pivot, pad just above the ankles. Grip the seat.',
  depth: 'legs straight, knees not snapped into lockout',
  up: 'straighten your legs and squeeze your thighs. Stop just short of snapping the knees locked.',
  down: 'lower the pad until your knees are back at about 90°, plates not resting.',
  mistake: { fault: 'Hips lift, weight swings', fix: 'hold the seat; hips lift? fewer plates', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => [...bench(BENCH), ...lever({ pivot: pivot(j), pad: pad(j.near), post: [BENCH.x1 - 6, 172], side: -1 })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
