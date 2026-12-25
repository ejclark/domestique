/** Raised split squat, one and a half reps: down, half way up, down to the same place, then all the way up. */
import plain from './rfe-split-squat.js';

export default {
  ...plain,
  id: 'rfe-1half',
  beat: { ...plain.beat, half: { to: 0.55, up: 0.95, top: 0.05, down: 1.25, turn: 0.15 } },
  sourced: [...plain.sourced, 'the half rise stops at a front knee bent about 60 to 75 degrees (the sheet)'],
  ours: [...plain.ours, 'the half rise takes 1 second and the second way down 1.25; both dips reach the same bottom'],
};
