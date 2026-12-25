/**
 * Picking a weight up off the floor (leadin.js): stand over it with empty
 * hands, then the lift's own squat down to it.
 */
import { stand } from './stand.js';
import { wayIn } from '../getin.js';
import { cardOf, poseOf } from '../card.js';

const none = () => ({ near: [], far: [] });

/** Lifts whose way in begins in the squat: one step before it, standing on the same feet over the same weight. */
const before = (say, says, more = {}) => (move) => {
  const first = wayIn(move)[0];
  const { pose, kit, extra, behind, hold, ...card } = cardOf(move, first);
  const legs = poseOf(move, first).legs;
  const x = (legs.near.ankle[0] + legs.far.ankle[0]) / 2;
  return { steps: [{ pose: stand(x, { near: legs.near.ankle, far: legs.far.ankle }), say, hold: none }], says, ...more };
};

const TAKE = 'Squat down, back flat, and take one in each hand';
const TALL = 'Stand tall, a dumbbell at each side';
/** A lift whose own way in already opens standing with empty hands: only the words are new. */
const already = (says) => () => ({ steps: [], says });

export const SQUAT_LEADS = {
  'goblet-squat': before('Stand close to the dumbbell, feet a bit wider than your shoulders', { 'setup-1': 'Squat down, back flat, both hands round its top end', start: 'Stand up, hugging it to your chest' }),
  'reverse-lunge': before('Stand between the dumbbells', { 'setup-1': TAKE, start: TALL }),
  'split-squat': before('Stand behind the dumbbells', { 'setup-1': TAKE, 'setup-2': TALL, start: 'Take a long step forward with your right foot' }),
  'rfe-split-squat': before('Stand in front of the bench, dumbbells by your toes', { 'setup-1': TAKE, 'setup-3': 'Stand tall, a long stride from the bench', start: 'Put your left foot back on the bench, laces down' }),
  'rfe-1half': before('Stand in front of the bench, dumbbells by your toes', { 'setup-1': TAKE, 'setup-3': 'Stand tall, a long stride from the bench', start: 'Put your left foot back on the bench, laces down' }),
  'ez-curl': before('Stand with the bar over your feet, close to your shins', { setup: 'Squat down, back flat, palms up under the bar', start: 'Stand tall, arms straight, the bar at your thighs' }, { round: true }),
  curl: already({ 'setup-1': 'Stand with the dumbbells on the floor by your feet', setup: TAKE, start: 'Stand tall and turn your palms forward' }),
  'hammer-curl': already({ 'setup-1': 'Stand with the dumbbells on the floor by your feet', setup: TAKE, start: 'Stand tall, palms facing in' }),
  'sl-rdl': already({ 'setup-1': 'Stand with the dumbbell on the floor by your feet', 'setup-2': 'Bend your knees, back flat, and take it in your left hand', start: 'Stand tall and lift your left foot just off the floor' }),
};
