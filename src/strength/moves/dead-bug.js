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
  },
  start: {
    pose: start,
    extra: core,
  },
  bottom: {
    pose: bottom,
    depthAt: { x0: 4, x1: 36, y: 173 },
    extra: core,
  },
  up: {
    pose: blend(start, bottom, 0.45),
    ghost: 'bottom',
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
  depth: 'as low as you can go with your low back still pressed down',
  up: 'bring that arm and leg back over you, then do the other pair.',
  mistake: { fault: 'Low back lifts', fix: 'press it down, leg stays higher', parts: ['back'] },
  supports: [...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards,
};
