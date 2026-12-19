/**
 * EZ-bar hip thrust: upper back on the bench's long edge (the bench seen
 * end-on), the bar across the hips, feet flat, hips drive up until the
 * body is flat from knees to shoulders. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form). The poses are shared
 * with the dumbbell hip thrust (db-hip-thrust.js).
 */
import { bench, ezEnd, leg, arm, blend, add, front, mul } from '../figure.js';
import { ghostPose } from '../figure-legs.js';

export const BENCH = { x0: 8, x1: 46, y: 143 };
const FEET = { near: leg([128, 177], 0, -1), far: leg([124, 177], 0, -1) };
/** A thrust pose: hip, torso lean, hands on the load at the hips. */
export const thrust = (hip, lean, hands, more = {}) => ({ hip, lean, head: 35, legs: FEET, ...more, arms: { near: arm(hands, 1), far: arm(add(hands, [-3, 0]), 1) } });
/** Where the load sits: on the hip crease, out from the belly side. */
export const onHips = (j, r) => add(j.hip, mul(front(j), r));

export const top = thrust([88, 136], -90, [88, 121]);
export const low = thrust([79, 164], -54.3, [87, 152]);
export const sit = thrust([62, 168], -10, [76, 165], { head: 5 });

export default {
  id: 'ez-hip-thrust',
  short: 'Hip thrust',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the floor, back against the bench side. Roll the bar onto your hip crease (a folded towel helps). Feet flat.',
  depth: 'hips just above the floor, upper back still on the bench',
  up: 'drive through your heels until your body is flat from knees to shoulders. Squeeze your glutes.',
  mistake: { fault: 'Low back arches', fix: 'chin tucked, ribs down', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: ezEnd(onHips(j, 15)), far: [] }),
  cards: {
    setup: {
      pose: sit,
      cues: [{ word: 'Bar on the\nhip crease', part: 'hands', at: [112, 92] }, { word: 'Back on the\nbench edge', part: 'back', at: [6, 60] }],
    },
    start: {
      pose: top,
      say: 'Lower your hips over 2 s. Your upper back pivots on the bench edge.',
      cues: [{ word: 'Chin\ntucked', part: 'head', at: [6, 70] }, { word: 'Shins\nupright', part: 'shin', at: [148, 120] }],
      arrows: [{ a: [150, 52], b: [150, 98], label: 'down\n2 s', at: [158, 66] }],
    },
    bottom: {
      pose: low,
      depthAt: { x0: 60, x1: 104, y: 178 },
      cues: [{ word: 'Upper back\nstays on bench', part: 'shoulder', at: [8, 60] }, { word: 'Heels\ndown', part: 'heel', at: [150, 140] }],
    },
    up: {
      pose: blend(top, low, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Drive\nheels', part: 'heel', at: [150, 140] }, { word: 'Squeeze\nglutes', part: 'glutes', at: [92, 52] }],
      arrows: [{ a: [150, 104], b: [150, 56], label: 'up\n1 s', at: [158, 72] }],
    },
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // ribs flare: the hips go past flat and the head tips back
      pose: thrust([90, 128], -104, [92, 113], { upper: -70, head: -30 }),
    },
  },
};
