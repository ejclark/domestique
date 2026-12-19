/**
 * Single-leg calf raise: one dumbbell in the hand on the working side, the
 * other hand on a wall for balance, the free foot tucked behind the
 * working ankle (it hangs on purpose; hangs() lists it for the foot
 * check). Calves marked with calf() as in calf-raise-bw.js. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';
import { calf, ghostPose, hangs } from '../figure-legs.js';
import { TOES, RISE } from './calf-raise-bw.js';

const WALL = 146;
const pose = (dy, foot, more = {}) => ({
  hip: [102, 97.2 - dy], lean: 2, head: 0, ...more,
  legs: { near: leg([104, 177 - dy], foot, -1), far: leg([84, 150 - dy], 70, -1) },
  arms: { near: arm([107, 103 - dy], -1), far: arm([WALL - 6, 84 - dy], -1) },
});

const flat = pose(0, 0);
const up = pose(RISE, TOES);
const lime = (j) => calf(j);

const cards = {
  setup: {
    pose: flat,
    cues: [{ word: 'Hand on\nthe wall', part: 'hands', side: 'far', at: [118, 44] }, { word: 'Other foot\ntucked behind', part: 'foot', side: 'far', at: [6, 118] }],
  },
  start: {
    pose: up,
    say: 'Lower your heel over 2 s, knee straight.',
    cues: [{ word: 'Knee\nstraight', part: 'knee', at: [120, 112] }, { word: 'Balls of\nfeet', part: 'foot', at: [124, 156] }],
    arrows: [{ a: [60, 132], b: [60, 172], label: 'down\n2 s', at: [16, 142] }],
    extra: lime,
  },
  bottom: {
    pose: flat,
    depthAt: { x0: 80, x1: 130, y: 182 },
    cues: [{ word: 'Heel\ndown', part: 'heel', at: [20, 150] }, { word: 'Knee\nstraight', part: 'knee', at: [120, 112] }],
    extra: lime,
  },
  up: {
    pose: blend(up, flat, 0.45),
    ghost: 'bottom',
    cues: [{ word: 'Up high,\nsqueeze', part: 'heel', at: [8, 64] }, { word: 'Knee\nstraight', part: 'knee', at: [120, 112] }],
    arrows: [{ a: [60, 172], b: [60, 126], label: 'up\n1 s', at: [24, 140] }],
    extra: lime,
  },
  mistake: {
    behind: () => ghostPose(up),
    pose: { ...pose(RISE, TOES), hip: [96, 112], lean: 12, arms: { near: arm([104, 117], -1), far: arm([WALL - 6, 96], -1) } },
  },
};

export default {
  id: 'calf-raise',
  short: 'One-leg calf raise',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Stand on one foot facing a wall, a dumbbell in the hand on that side, the other hand on the wall. Tuck the free foot behind.',
  depth: 'heel touches the floor (on a step, just below it)',
  up: 'rise as high as you can onto the ball of your foot and squeeze your calf.',
  perSide: 'Do all the reps on one leg, then switch.',
  mistake: { fault: 'Knee bends to push up', fix: 'knee straight, rise slowly', parts: ['knee'] },
  supports: hangs(cards, 'far'),
  sources: [],
  kit: () => [{ k: 'rect', x: WALL, y: 30, w: 8, h: 152, rx: 1, c: 'panel', stroke: 'kit', sw: 2.6 }],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: [] }),
  cards,
};
