/**
 * Dead bug: on your back, arms up, knees over the hips; one leg reaches out
 * long while the opposite arm reaches back past the head, and the low back
 * stays on the floor. Drawn with the near leg and the far arm. The belly is
 * marked with core() (core-mark.js). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, blend } from '../figure.js';
import { ghostPose, hangs } from '../figure-legs.js';
import { core, onBack, HIP } from '../core-mark.js';

const UP = [134, 115]; // a hand straight over the shoulder
const start = onBack({ arms: [UP, [137, 115]] });
const LONG = { near: leg([9, 158], -100, 1), far: start.legs.far };
const bottom = { ...start, legs: LONG, arms: { near: start.arms.near, far: arm([185, 153], -1) } };

const cards = {
  setup: {
    pose: start,
    cues: [{ word: 'Hands over\nshoulders', part: 'hands', at: [150, 84] }, { word: 'Knees over\nyour hips', part: 'knee', at: [14, 74] }],
  },
  start: {
    pose: start,
    say: 'Press your low back into the floor. Reach one leg and the opposite arm away over 2 s.',
    cues: [{ word: 'Low back\npressed down', part: 'back', at: [40, 50] }, { word: 'Arms\nstraight', part: 'hands', at: [150, 84] }],
    arrows: [{ a: [34, 112], b: [14, 140], label: 'down\n2 s', at: [6, 84], bow: 5 }],
    extra: core,
  },
  bottom: {
    pose: bottom,
    depthAt: { x0: 4, x1: 36, y: 173 },
    cues: [{ word: 'Leg long,\nheel up', part: 'foot', at: [4, 104] }, { word: 'Opposite\narm back', part: 'hands', side: 'far', at: [150, 104] }],
    extra: core,
  },
  up: {
    pose: blend(start, bottom, 0.45),
    ghost: 'bottom',
    cues: [{ word: 'Breathe out', part: 'chest', at: [66, 62] }, { word: 'Then the\nother side', part: 'knee', side: 'far', at: [66, 92] }],
    arrows: [{ a: [12, 134], b: [30, 104], label: 'up\n1 s', at: [6, 76], bow: -5 }],
    extra: core,
  },
  mistake: {
    behind: () => ghostPose(bottom),
    // the low back arches off the floor as the leg goes down
    pose: { ...bottom, hip: HIP, lean: 72, upper: 108, head: 18, arms: { near: bottom.arms.near, far: arm([182, 150], -1) } },
  },
};

export default {
  id: 'dead-bug',
  short: 'Dead bug',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Lie on your back. Arms straight up over your shoulders, knees over your hips, bent to 90°.',
  depth: 'as low as you can go with your low back still pressed down',
  up: 'bring that arm and leg back over you, then do the other pair.',
  perSide: 'Alternate sides: right leg with left arm, then left leg with right arm.',
  tooHeavy: 'your low back lifts: keep the leg higher, or only move the leg.',
  mistake: { fault: 'Low back lifts', fix: 'press it down, leg stays higher', parts: ['back'] },
  supports: [...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards,
};
