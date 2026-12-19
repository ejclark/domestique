/**
 * Dumbbell hip thrust: the same thrust as the EZ-bar one (poses shared
 * from ez-hip-thrust.js), one dumbbell held across the hip crease with
 * both hands. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { bench, leg, blend } from '../figure.js';
import { dbEnd, ghostPose } from '../figure-legs.js';
import { BENCH, thrust, onHips, top, low, sit } from './ez-hip-thrust.js';

export default {
  id: 'db-hip-thrust',
  short: 'Hip thrust',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the floor, back against the bench side. Lay one dumbbell across your hip crease, a hand on each end. Feet flat.',
  depth: 'hips just above the floor, upper back still on the bench',
  up: 'drive through your heels until your body is flat from knees to shoulders. Squeeze your glutes.',
  mistake: { fault: 'Feet too far out', fix: 'feet closer, shins upright on top', parts: ['shin'] },
  supports: [],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dbEnd(onHips(j, 12), { r: 11 }), far: [] }),
  cards: {
    setup: {
      pose: sit,
      cues: [{ word: 'Dumbbell on\nhip crease', part: 'hands', at: [112, 92] }, { word: 'Back on the\nbench edge', part: 'back', at: [6, 60] }],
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
      // feet a long way out: the knees open up and the hamstrings take over
      pose: thrust([88, 136], -90, [88, 125], { legs: { near: leg([154, 177], 0, -1), far: leg([150, 177], 0, -1) } }),
    },
  },
};
