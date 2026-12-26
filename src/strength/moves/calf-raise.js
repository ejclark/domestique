/**
 * Single-leg calf raise: one dumbbell in the hand on the working side, the
 * other hand on a wall for balance, the free foot tucked behind the
 * working ankle (it hangs on purpose; hangs() lists it for the foot
 * check). Calves marked with calf() as in calf-raise-bw.js. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, add, joints } from '../figure.js';
import { calf, ghostPose, hangs } from '../figure-legs.js';
import { PLATE, plate, heelLens } from '../calf-plate.js';
import { SUNK, HIGH, OVER, ankleAt, hipsAt, hangingArms } from './calf-raise-bw.js';

const WALL = 156;
/** On the near foot, the free one tucked behind its ankle; the far hand flat on the wall, sliding with the body. */
const pose = (foot, x, more = {}) => {
  const hip = more.hip ?? hipsAt(foot, x);
  const p = { hip, lean: 2, head: 0, legs: { near: leg(ankleAt(foot), foot, -1), far: leg(add(hip, [-18, 52.8]), 70, -1) }, ...more };
  return { ...p, arms: { near: hangingArms(p).near, far: arm([WALL - 5, joints({ ...p, arms: hangingArms(p) }).shoulder[1] + 24], -1) } };
};

const low = pose(SUNK, OVER.sunk);
const up = pose(HIGH, OVER.high);
const halfway = pose((SUNK + HIGH) / 2, (OVER.sunk + OVER.high) / 2);
/** Wrong: the knee folds and shoves the body up. */
const bent = pose(HIGH, 0, { hip: [104, 100], lean: 10 });
const lime = (j) => calf(j);

const cards = {
  setup: {
    pose: low,
    cues: [{ word: 'Hand on\nthe wall', part: 'hands', side: 'far', at: [130, 45] }, { word: 'Plate flat,\nheel off it', part: 'foot', at: [16, 140] }],
  },
  start: {
    pose: low,
    say: 'Heel below the plate, knee straight, standing tall, hand on the wall.',
    cues: [{ word: 'Heel\nlow', part: 'heel', at: [20, 148] }, { word: 'Knee\nstraight', part: 'knee', at: [120, 112] }],
    extra: (j) => [...lime(j), ...heelLens([4, 76], j)],
  },
  top: {
    pose: up,
    depthAt: { x0: 70, x1: 99, y: ankleAt(HIGH)[1] },
    cues: [{ word: 'Up high,\nsqueeze', part: 'heel', at: [8, 64] }, { word: 'Ball of\nyour foot', part: 'foot', at: [124, 156] }],
    arrows: [{ a: [60, 172], b: [60, 126], label: 'up\n1 s', at: [24, 140] }],
    extra: lime,
  },
  down: {
    pose: halfway,
    ghost: 'top',
    cues: [{ word: 'Lower\nslowly', part: 'heel', at: [8, 64] }, { word: 'Knee\nstraight', part: 'knee', at: [120, 112] }],
    arrows: [{ a: [60, 126], b: [60, 172], label: 'down\n2 s', at: [16, 142] }],
    extra: lime,
  },
  mistake: {
    behind: () => ghostPose(up),
    pose: bent,
  },
};

export default {
  id: 'calf-raise',
  short: 'One-leg calf raise',
  muscles: [],
  starts: 'bottom',
  tempo: { down: 2, up: 1 },
  setup: 'Lay a 45 lb plate flat by a wall. Ball of one foot on it, heel off the edge, dumbbell on that side, other hand on the wall.',
  depth: 'up as high as you can onto the ball of your foot',
  up: 'rise as high as you can onto the ball of your foot and squeeze your calf.',
  perSide: 'All reps on one leg, then switch.',
  down: 'lower your heel below the edge of the plate.',
  mistake: { fault: 'Knee bends to push up', fix: 'knee straight; bends? go lighter', parts: ['knee'] },
  supports: [PLATE, ...hangs(cards, 'far')],
  sources: [],
  kit: () => [...plate(), { k: 'rect', x: WALL, y: 30, w: 8, h: 152, rx: 1, c: 'panel', stroke: 'kit', sw: 2.6 }],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: [] }),
  cards,
};
