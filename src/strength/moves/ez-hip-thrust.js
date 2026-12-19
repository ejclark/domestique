/**
 * EZ-bar hip thrust: upper back on the bench's long edge (the bench seen
 * end-on, its long side against a wall so it can't slide), the bar lifted
 * over the legs onto the hip crease, feet flat. The rep starts with the
 * hips down and drives up until the body is flat from knees to shoulders.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form). The
 * poses are shared with the dumbbell hip thrust (db-hip-thrust.js).
 */
import { bench, ezEnd, leg, arm, blend, add, front, mul } from '../figure.js';
import { ghostPose, wall } from '../figure-legs.js';

export const BENCH = { x0: 8, x1: 46, y: 143 };
const FEET = { near: leg([128, 177], 0, -1), far: leg([124, 177], 0, -1) };
/** A thrust pose: hip, torso lean, hands on the load at the hips. */
export const thrust = (hip, lean, hands, more = {}) => ({ hip, lean, head: 35, legs: FEET, ...more, arms: { near: arm(hands, 1), far: arm(add(hands, [-3, 0]), 1) } });
/** Where the load sits: on the hip crease, out from the belly side. */
export const onHips = (j, r) => add(j.hip, mul(front(j), r));
/** The bench against the wall: the wall stops it sliding back under the thrust. */
export const benchKit = () => [...wall(), ...bench(BENCH)];

export const top = thrust([88, 136], -90, [88, 121]);
export const low = thrust([79, 164], -54.3, [87, 152]);
export const sit = thrust([62, 168], -10, [76, 165], { head: 5 });
/** Shared rep cards (start low, top flat, down), with the load's own cue words. */
export const repCards = {
  start: {
    pose: low,
    say: 'Hips down near the floor, the bench edge just below your shoulder blades, chin tucked.',
    cues: [{ word: 'Edge under\nshoulder blades', part: 'shoulder', at: [6, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 140] }],
  },
  top: {
    pose: top,
    depthAt: { x0: 34, x1: 136, y: 116 },
    cues: [{ word: 'Chin\ntucked', part: 'head', at: [6, 82] }, { word: 'Squeeze\nglutes', part: 'glutes', at: [76, 44] }, { word: 'Shins\nupright', part: 'shin', at: [148, 120] }],
    arrows: [{ a: [150, 104], b: [150, 56], label: 'up\n1 s', at: [194, 72], anchor: 'end' }],
  },
  down: {
    pose: blend(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Back pivots\non the edge', part: 'shoulder', at: [6, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 140] }],
    arrows: [{ a: [150, 56], b: [150, 104], label: 'down\n2 s', at: [194, 70], anchor: 'end' }],
  },
};

export default {
  id: 'ez-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Bench long side against a wall. Sit with your back to it. Lift the bar over your legs onto your hip crease, a towel under it.',
  depth: 'body flat from knees to shoulders, not arched past it',
  up: 'drive through your heels until your body is flat from knees to shoulders. Squeeze your glutes.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  mistake: { fault: 'Low back arches', fix: 'chin tucked, stop when flat', parts: ['back'] },
  supports: [],
  sources: [],
  kit: benchKit,
  hold: (j) => ({ near: ezEnd(onHips(j, 15)), far: [] }),
  cards: {
    setup: {
      pose: sit,
      cues: [{ word: 'Bar lifted\nonto hip crease', part: 'hands', at: [100, 92] }, { word: 'Back to\nthe bench', part: 'back', at: [52, 48] }],
    },
    ...repCards,
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // the hips go past flat, the low back arches and the head tips back
      pose: thrust([90, 128], -104, [92, 113], { upper: -70, head: -30 }),
    },
  },
};
