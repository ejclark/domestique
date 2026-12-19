/**
 * Leg extension on the bench's leg attachment: back pad up (most upright
 * notch), sit so the backs of the knees meet the seat edge and the knees
 * line up with the lever's pivot, the pad on the lower shins, hands on the
 * side handles. The rep starts low (knees about 90°), straightens without
 * snapping into lockout, and lowers under control. The feet hang under the
 * pad on purpose (hangs() lists them for the foot check). Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues; the
 * pegs, handles and "knees in line with the pivot" are from the maker's
 * pages (leg-attachment).
 */
import { leg, arm, blend, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs, pivotMark, uprightBench, handle, kitNote, pegAt } from '../figure-legs.js';

const SEAT = { x0: 65, x1: 118, y: 140 };
const HIP = [80, 131]; // thigh flat on the seat, the back of the knee at its edge
const HAND = [97, 135]; // on the side handle beside the thigh
const seat = (near, far, more = {}) => ({ hip: HIP, lean: 0, head: 0, ...more, legs: { near, far }, arms: { near: arm(HAND, 1), far: arm(add(HAND, [-3, -1]), 1) } });

const top = seat(leg([159.5, 129], -92, -1), leg([155.5, 129], -92, -1));
// toes pulled up toward the shins, so the pad stays on the shin, not the foot
const low = seat(leg([121, 171], -16, -1), leg([117, 171], -16, -1));
// the pad rides on the front of the shin just above the ankle; the lever pivots at the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.74), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [1, 1]);
const arm_ = (j) => ({ pivot: pivot(j), pad: pad(j.near), side: -1 });

const cards = {
  setup: {
    pose: low,
    cues: [
      { word: 'Knee lines up\nwith pivot', part: 'knee', at: [100, 44] },
      { word: 'Pad just\nabove ankle', part: 'shin', at: [140, 96] },
      { word: 'Thigh\nflat', part: 'thigh', at: [6, 104] },
    ],
    extra: (j) => [...pivotMark(pivot(j), 'pivot', [134, 128]), ...kitNote([150, 160], ['plate on', 'each peg'], add(pegAt(arm_(j)), [5, 4]))],
  },
  start: {
    pose: low,
    say: 'Sit tall against the pad, hold the handles, knees bent about 90°, plates just lifted.',
    cues: [{ word: 'Hold the\nhandles', part: 'hands', at: [6, 150] }, { word: 'Sit\ntall', part: 'back', at: [16, 60] }, { word: 'Toes\npulled up', part: 'foot', at: [140, 110] }],
  },
  top: {
    pose: top,
    depthAt: { x0: 150, x1: 196, y: 120 },
    cues: [{ word: 'Squeeze\nthighs', part: 'thigh', at: [96, 84] }, { word: 'No snap\nat the top', part: 'knee', at: [122, 44] }, { word: 'Sit tall,\nhips down', part: 'hips', at: [6, 150] }],
    arrows: [{ a: [150, 174], b: [182, 140], bow: 14, label: 'up\n1 s', at: [194, 168], anchor: 'end' }],
  },
  down: {
    pose: blend(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [6, 150] }, { word: 'Slow,\nunder control', part: 'shin', at: [96, 44] }],
    arrows: [{ a: [186, 118], b: [162, 168], bow: -14, label: 'down\n2 s', at: [196, 98], anchor: 'end' }],
  },
  finish: {
    pose: low,
    title: 'Get out',
    cues: [{ word: 'Plates\nresting', part: 'shin', at: [140, 96] }, { word: 'Slide feet\nout', part: 'foot', at: [134, 150] }],
  },
  mistake: {
    // the hips come up off the seat and the back leaves the pad as the weight swings
    pose: { ...seat(leg([158, 112], -70, -1), leg([154, 112], -70, -1)), hip: [86, 121], lean: -26, head: 10, arms: { near: arm([88, 124], 1), far: arm([85, 123], 1) } },
  },
};

export default {
  id: 'leg-extension',
  short: 'Leg extension',
  starts: 'bottom',
  muscles: ['quads'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad up. Knees at the seat edge, in line with the pivot. Pad just above the ankles. Leave 2-3 reps in the tank.',
  depth: 'legs straight, knees not snapped into lockout',
  up: 'straighten your legs and squeeze your thighs. Stop just short of snapping the knees locked.',
  down: 'lower the pad until your knees are back at about 90°, plates not resting.',
  finish: 'After the last rep, lower until the plates rest. Then slide your feet out from under the pad and stand up.',
  mistake: { fault: 'Hips lift, weight swings', fix: 'hold the handles; lifts? fewer plates', parts: ['hips'] },
  supports: [SEAT, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => [...uprightBench(SEAT), ...handle(HAND), ...lever({ ...arm_(j), post: [SEAT.x1 - 6, 172], both: true })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
