/**
 * Rear-foot-elevated split squat with 1½ reps: all the way down, halfway
 * up, back to the bottom, then all the way up is one rep. The stance, kit
 * and poses come from the plain version (rfe-split-squat.js) so the two
 * always match; only the way up and the Don't card differ. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { blend } from '../figure.js';
import { ghostPose } from '../figure-legs.js';
import base from './rfe-split-squat.js';

const start = base.cards.start.pose;
const bottom = base.cards.bottom.pose;
const half = blend(start, bottom, 0.5);

export default {
  ...base,
  id: 'rfe-1half',
  short: 'Bulgarian squat 1½',
  up: 'rise halfway, sink back to the bottom, then stand all the way. That is one rep.',
  mistake: { fault: 'Second dip too shallow', fix: 'back knee near the floor twice', parts: [] },
  cards: {
    ...base.cards,
    start: { ...base.cards.start },
    up: {
      pose: half,
      ghost: 'bottom',
      // the 1½ path: half up, back down, all the way up
      extra: () => [
        { k: 'line', pts: [[8, 50], [84, 50]], w: 1.5, c: 'rule', dash: [3, 3] },
        { k: 'line', pts: [[8, 106], [84, 106]], w: 1.5, c: 'rule', dash: [3, 3] },
        { k: 'text', at: [8, 46], s: 'top', size: 9, c: 'sub', anchor: 'start', weight: 700 },
        { k: 'text', at: [8, 117], s: 'bottom', size: 9, c: 'sub', anchor: 'start', weight: 700 },
      ],
    },
    mistake: {
      // the second dip stops high: a ghost of the real bottom, an amber gap under the back knee
      behind: () => ghostPose(bottom),
      pose: blend(start, bottom, 0.45),
      extra: (j) => {
        const knee = j.far.knee;
        return [
          { k: 'circle', at: knee, r: 8.5, c: 'none', stroke: 'amber', sw: 3 },
          { k: 'line', pts: [[knee[0], knee[1] + 10], [knee[0], 178]], w: 2.5, c: 'amber', dash: [3, 3] },
        ];
      },
    },
  },
};
