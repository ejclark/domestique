/**
 * Picking a weight up off the floor (leadin.js): stand over it with empty
 * hands, then the lift's own squat down to it.
 */
import { stand } from './stand.js';
import { wayIn } from '../getin.js';
import { cardOf, poseOf } from '../card.js';
import { dbFlat } from '../figure-arms.js';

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
  'goblet-squat': before('Stand close to the dumbbell, on end, feet a bit wider than your shoulders', { 'setup-1': 'Squat down, back flat, one hand round the handle, the other over it', start: 'Stand up, hugging it to your chest' }),
  'db-squat': before('Stand with a dumbbell on each side of your feet', { 'setup-1': TAKE, start: TALL }),
  'reverse-lunge': before('Stand between the dumbbells', { 'setup-1': TAKE, start: TALL }),
  'split-squat': before('Stand behind the dumbbells', { 'setup-1': TAKE, 'setup-2': TALL, start: 'Take a long step forward with your right foot' }),
  'rfe-split-squat': before('Stand with your back to the bench, dumbbells by your toes', { 'setup-1': TAKE, 'setup-3': 'Stand tall and step forward, one long stride from the bench', start: 'Put your left foot back on the bench, laces down' }),
  'rfe-1half': before('Stand with your back to the bench, dumbbells by your toes', { 'setup-1': TAKE, 'setup-3': 'Stand tall and step forward, one long stride from the bench', start: 'Put your left foot back on the bench, laces down' }),
  'ez-curl': before('Stand with the bar on the floor, close to your shins', { setup: 'Squat down, back flat, palms up under the bar', start: 'Stand tall, arms straight, the bar at your thighs' }, { round: true }),
  // the pair comes up the way it is picked up, palms in; the palms turn once you stand still
  curl: (move) => ({
    then: ['setup-1', 'setup', 'lead-1', 'start'],
    steps: [{ pose: { ...move.cards.start.pose }, say: TALL, hold: (j) => ({ near: dbFlat(j), far: dbFlat(j, 'far') }) }],
    says: { 'setup-1': 'Stand with the dumbbells on the floor by your feet', setup: TAKE, start: 'Turn your palms to face forward' },
  }),
  'hammer-curl': already({ 'setup-1': 'Stand with the dumbbells on the floor by your feet', setup: TAKE, start: 'Stand tall, palms facing in' }),
  // the free hand stays on its own knee, so there is no doubt which one takes the weight
  'sl-rdl': (move) => {
    const [first, pick] = move.cards.setup.frames;
    const { near: hand } = first.pose.arms;
    return {
      then: ['start'],
      says: { start: 'Stand tall, then set your left foot back on its toes' },
      steps: [
        { pose: first.pose, say: 'Stand with the dumbbell on the floor in front of your left foot', hold: none, kit: (j) => move.hold({ ...j, far: { ...j.far, wrist: pick.pose.arms.far.wrist } }).near },
        { pose: { ...pick.pose, arms: { near: { ...hand, wrist: [112, 132] }, far: pick.pose.arms.far } }, say: 'Bend down, right hand on your right knee, take it in your left hand', hold: pick.hold },
      ],
    };
  },
};
