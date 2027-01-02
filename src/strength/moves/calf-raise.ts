/**
 * Single-leg calf raise: one dumbbell in the hand on the working side, the
 * other hand on a wall for balance, the free foot tucked behind the
 * working ankle (it hangs on purpose; hangs() lists it for the foot
 * check). Calves marked with calf() as in calf-raise-bw.ts. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.ts covers form).
 */
import { dumbbell, leg, arm, add, joints } from '../figure.ts';
import { calf, ghostPose, hangs } from '../figure-legs.ts';
import { PLATE, plate, heelLens } from '../calf-plate.ts';
import { SUNK, HIGH, OVER, ankleAt, hipsAt, hangingArms } from './calf-raise-bw.ts';

const WALL = 156;
/** On the near foot, the free one tucked behind its ankle; the far hand flat on the wall, sliding with the body. */
const pose = (foot, x, more: {hip?: number[], lean?: number} = {}) => {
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
  },
  start: {
    pose: low,
    extra: (j) => [...lime(j), ...heelLens([4, 76], j)],
  },
  top: {
    pose: up,
    depthAt: { x0: 70, x1: 99, y: ankleAt(HIGH)[1] },
    extra: lime,
  },
  down: {
    pose: halfway,
    ghost: 'top',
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
  depth: 'up as high as you can onto the ball of your foot',
  up: 'rise as high as you can onto the ball of your foot and squeeze your calf.',
  mistake: { fault: 'Knee bends to push up', fix: 'knee straight; bends? go lighter', parts: ['knee'] },
  supports: [PLATE, ...hangs(cards, 'far')],
  sources: [],
  kit: () => [...plate(), { k: 'rect', x: WALL, y: 30, w: 8, h: 152, rx: 1, c: 'panel', stroke: 'kit', sw: 2.6 }],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: [] }),
  cards,
};
