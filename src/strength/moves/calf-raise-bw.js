/**
 * Bodyweight calf raise, both feet, off the edge of a flat plate: rise onto
 * the balls of the feet, knees straight, lower the heels below the edge under
 * control: the stretched half is the half that builds the most calf. The calves
 * are marked with calf() (figure-legs.js): figure.js's muscle() has no
 * calf, so the lime goes on as an extra on the rep cards. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { leg, arm, add, sub, rad, joints, SEG } from '../figure.js';
import { calf, ghostPose } from '../figure-legs.js';
import { PLATE, plate, heelLens } from '../calf-plate.js';

/** The joint the foot turns on, over the plate. It stays put for the whole rep. */
const BALL = [119, PLATE.y - 4];
/** How far the foot tips: heel sunk below the edge, and up on the ball of the foot. */
export const SUNK = -8.5;
export const HIGH = 40;
/** The ankle when the foot is tipped this far: it goes round the ball of the foot. */
export const ankleAt = (foot) => sub(BALL, [Math.cos(rad(foot)) * SEG.foot, Math.sin(rad(foot)) * SEG.foot]);
/** The hips over it at x, the knee soft (8 degrees off straight) and the same all the way: the body only goes up and down. */
export const hipsAt = (foot, x) => { const a = ankleAt(foot); return [x, a[1] - Math.sqrt(79.8 ** 2 - (x - a[0]) ** 2)]; };
/** Where the hips are over the ball of the foot, sunk and high. */
export const OVER = { sunk: 113, high: 115.5 };

/** Hands hang long from the shoulders. */
export const hangingArms = (p) => { const s = joints({ ...p, arms: { near: arm(p.hip, -1), far: arm(p.hip, -1) } }).shoulder; return { near: arm(add(s, [1, 54.6]), -1), far: arm(add(s, [-2, 54.6]), -1) }; };
const pose = (foot, x, more = {}) => {
  const p = { hip: hipsAt(foot, x), lean: 2, head: 0, legs: { near: leg(ankleAt(foot), foot, -1), far: leg(add(ankleAt(foot), [-3, 0]), foot, -1) }, ...more };
  return { ...p, arms: hangingArms(p) };
};

const low = pose(SUNK, OVER.sunk);
const up = pose(HIGH, OVER.high);
const halfway = pose((SUNK + HIGH) / 2, (OVER.sunk + OVER.high) / 2);
/** Wrong: the knees fold and shove the body up. */
const bent = pose(HIGH, 0, { hip: [104, 100], lean: 10 });
const lime = (j) => calf(j);

export default {
  id: 'calf-raise-bw',
  short: 'Calf raise',
  muscles: [],
  starts: 'bottom',
  tempo: { down: 2, up: 1 },
  depth: 'up as high as you can onto the balls of your feet',
  up: 'rise as high as you can onto the balls of your feet and squeeze your calves.',
  mistake: { fault: 'Knees bend to push up', fix: 'knees straight, rise slowly', parts: ['knee'] },
  supports: [PLATE],
  sources: [],
  kit: plate,
  hold: () => ({ near: [], far: [] }),
  cards: {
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
  },
};
