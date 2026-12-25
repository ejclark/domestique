/**
 * Bodyweight calf raise, both feet: rise onto the balls of the feet, knees
 * straight, lower the heels back to the floor under control. The calves
 * are marked with calf() (figure-legs.js): figure.js's muscle() has no
 * calf, so the lime goes on as an extra on the rep cards. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { leg, arm, blend, add } from '../figure.js';
import { calf, ghostPose } from '../figure-legs.js';

/** Up on the balls of the feet: the ankle rises round the toes, which stay where they are, so the body comes up and a little forward over them. */
export const TOES = 40;
export const RISE = 9.6; // 15 sin 40°: how far the ankle (and the body) rises
export const OVER = 3.5; // 15 (1 - cos 40°): how far it comes forward
const hang = (hip) => add(hip, [5, 6]); // hands hang at the sides
const pose = (hip, ankleY, foot, more = {}, x = 104) => ({
  hip, lean: 2, head: 0, ...more,
  legs: { near: leg([x, ankleY], foot, -1), far: leg([x - 4, ankleY], foot, -1) },
  arms: { near: arm(hang(hip), -1), far: arm(add(hang(hip), [-3, -1]), -1) },
});

const flat = pose([102, 97.2], 177, 0);
const up = pose([102 + OVER, 97.2 - RISE], 177 - RISE, TOES, {}, 104 + OVER);
const lime = (j) => calf(j);

export default {
  id: 'calf-raise-bw',
  short: 'Calf raise',
  muscles: [],
  starts: 'bottom',
  tempo: { down: 2, up: 1 },
  setup: 'Stand tall, feet hip-width, toes pointing ahead. Rest a fingertip on a wall for balance if you need it.',
  depth: 'up as high as you can onto the balls of your feet',
  up: 'rise as high as you can onto the balls of your feet and squeeze your calves.',
  down: 'lower your heels until they touch the floor (on a step, just below it).',
  mistake: { fault: 'Knees bend to push up', fix: 'knees straight, rise slowly', parts: ['knee'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards: {
    setup: {
      pose: flat,
      cues: [{ word: 'Feet\nhip-width', part: 'foot', at: [134, 150] }, { word: 'Stand\ntall', part: 'chest', at: [140, 60] }],
    },
    start: {
      pose: flat,
      say: 'Heels down, knees straight, standing tall.',
      cues: [{ word: 'Heels\ndown', part: 'heel', at: [24, 150] }, { word: 'Knees\nstraight', part: 'knee', at: [140, 110] }],
      extra: lime,
    },
    top: {
      pose: up,
      depthAt: { x0: 70, x1: 99, y: 177 - RISE },
      cues: [{ word: 'Up high,\nsqueeze', part: 'heel', at: [8, 64] }, { word: 'Balls of\nfeet', part: 'foot', at: [136, 150] }],
      arrows: [{ a: [60, 172], b: [60, 126], label: 'up\n1 s', at: [24, 140] }],
      extra: lime,
    },
    down: {
      pose: blend(up, flat, 0.45),
      ghost: 'top',
      cues: [{ word: 'Lower\nslowly', part: 'heel', at: [8, 64] }, { word: 'Knees\nstraight', part: 'knee', at: [140, 110] }],
      arrows: [{ a: [60, 126], b: [60, 172], label: 'down\n2 s', at: [16, 142] }],
      extra: lime,
    },
    mistake: {
      behind: () => ghostPose(up),
      pose: { ...pose([96, 112], 177 - RISE, TOES), lean: 12 },
    },
  },
};
