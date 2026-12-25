/**
 * Reverse crunch: on your back, knees over the hips, the hips curl up off
 * the floor toward the ribs and lower slowly. The upper back and the arms
 * stay down, so the spine bends in the drawing (lean and upper differ).
 * The belly is marked with core() (core-mark.js). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, blend } from '../figure.js';
import { ghostPose, hangs } from '../figure-legs.js';
import { core, onBack } from '../core-mark.js';

const ARMS = [[80, 174], [83, 171]]; // flat on the floor by the sides
const low = onBack({ arms: ARMS });
const top = onBack({
  arms: ARMS, hip: [90.3, 155.7], lean: 125,
  legs: { near: leg([83, 96], -130, 1), far: leg([86, 94], -130, 1) },
});

const cards = {
  setup: {
    pose: low,
    cues: [{ word: 'Knees over\nyour hips', part: 'knee', at: [112, 96] }, { word: 'Arms flat\non the floor', part: 'hands', at: [128, 136] }],
  },
  start: {
    pose: low,
    say: 'Low back on the floor, knees bent 90° over your hips.',
    cues: [{ word: 'Low back\ndown', part: 'back', at: [128, 136] }, { word: 'Knees\nbent 90°', part: 'knee', at: [112, 96] }],
    extra: core,
  },
  top: {
    pose: top,
    depthAt: { x0: 66, x1: 112, y: 174 },
    cues: [{ word: 'Hips off\nthe floor', part: 'glutes', at: [6, 146] }, { word: 'Shoulders\nstay down', part: 'shoulder', at: [134, 130] }],
    arrows: [{ a: [40, 126], b: [54, 84], label: 'up\n1 s', at: [16, 86], bow: -6 }],
    extra: core,
  },
  down: {
    pose: blend(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Lower\nslowly', part: 'glutes', at: [6, 146] }, { word: 'Don\'t\ndrop', part: 'hips', at: [140, 130] }],
    arrows: [{ a: [40, 74], b: [26, 118], label: 'down\n2 s', at: [6, 52], bow: 6 }],
    extra: core,
  },
  mistake: {
    behind: () => ghostPose(top),
    // the legs fly over and the hips never leave the floor
    pose: onBack({ arms: ARMS, legs: { near: leg([118, 100], -70, 1), far: leg([121, 100], -70, 1) } }),
  },
};

export default {
  id: 'reverse-crunch',
  short: 'Reverse crunch',
  muscles: [],
  starts: 'bottom',
  tempo: { down: 2, up: 1 },
  setup: 'Lie on your back, arms flat by your sides. Lift your knees over your hips, bent to 90°.',
  depth: 'hips about a fist off the floor, knees over your chest',
  up: 'curl your hips up off the floor, knees toward your chest. Breathe out.',
  down: 'lower your hips until your low back is flat on the floor again.',
  tooHeavy: 'you have to swing your legs: smaller curl, or fewer reps.',
  mistake: { fault: 'Legs swing, hips stay down', fix: 'curl your hips up, no swing', parts: ['hips'] },
  supports: [...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards,
};
