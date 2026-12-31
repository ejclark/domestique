/** Raised split squat, one and a half reps: down, half way up, down to the same place, then all the way up. */
import plain from './rfe-split-squat.js';

export default {
  ...plain,
  id: 'rfe-1half',
  wrong: 'He turns round too soon and never gets down.',
  pose: (at, { wrong = 0, ...now }) => plain.pose(at * (1 - 0.46 * wrong), now),
  beat: { ...plain.beat, top: 0.7, half: { to: 0.5, up: 0.8, top: 0, down: 0.95, turn: 0.1 } },
  sourced: [...plain.sourced, 'the half rise stops at a front knee bent about 60 to 75 degrees (the sheet)'],
  ours: [...plain.ours, 'the half rise takes 0.8 seconds and the second way down 0.95; it turns round without a stop and he stays braced and leaned in, so only the full stand, with its wait and its breath, reads as the end of a rep', 'both dips reach the same bottom'],
};
