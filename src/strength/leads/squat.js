/**
 * Picking a weight up off the floor (leadin.js): stand over it with empty
 * hands, then the lift's own squat down to it.
 */
import { stand } from './stand.js';
import { wayIn } from '../getin.js';
import { cardOf, poseOf } from '../card.js';

const none = () => ({ near: [], far: [] });

/** Lifts whose way in begins in the squat: one step before it, standing on the same feet over the same weight. */
const before = (say, more = {}) => (move) => {
  const first = wayIn(move)[0];
  const { pose, kit, extra, behind, hold, ...card } = cardOf(move, first);
  const legs = poseOf(move, first).legs;
  const x = (legs.near.ankle[0] + legs.far.ankle[0]) / 2;
  return { steps: [{ pose: stand(x, { near: legs.near.ankle, far: legs.far.ankle }), say, hold: none }], ...more };
};

export const SQUAT_LEADS = {
  'goblet-squat': before('Stand close to the dumbbell, feet a bit wider than your shoulders'),
  'reverse-lunge': before('Stand between the dumbbells'),
  'split-squat': before('Stand between the dumbbells'),
  'rfe-split-squat': before('Stand in front of the bench, dumbbells by your feet'),
  'rfe-1half': before('Stand in front of the bench, dumbbells by your feet'),
  'ez-curl': before('Stand with the bar over your feet, close to your shins', { round: true }),
};
