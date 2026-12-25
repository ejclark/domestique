/**
 * Getting onto a bench with the weights (leadin.js): stand in front of it,
 * sit, take the dumbbells off the floor, then the lift's own Get in steps.
 * The dumbbells wait standing on end beside the feet: the handle is then a
 * hand's height nearer, so a seated reach keeps the back flat.
 */
import { add, arm } from '../figure.js';
import { stand, pairAt, ON_END } from './stand.js';

/** Flat bench, its end at x 60, feet at 39 and 45 as the presses have them. */
const FEET = { near: [39, 177], far: [45, 177] };
const legsAt = (feet) => ({ near: { ankle: feet.near, foot: 180, bend: 1 }, far: { ankle: feet.far, foot: 180, bend: 1 } });
const WAIT = [27, ON_END];
const waiting = () => pairAt(WAIT);
const none = () => ({ near: [], far: [] });
const sit = (more = {}) => ({ face: -1, hip: [76, 130], lean: -4, head: 0, legs: legsAt(FEET), arms: { near: arm([47, 118], 1), far: arm([53, 116], 1) }, ...more });
/** Seated, tipped forward from the hips with a flat back, both hands on the handles. */
const take = sit({ lean: -63, head: -22, arms: { near: arm(WAIT, 1), far: arm(add(WAIT, [5, -2]), 1) } });

const flat = () => ({
  steps: [
    { pose: stand(42, { face: -1, ...FEET }), say: 'Stand with your back to the bench end, dumbbells on end by your feet', hold: none, kit: waiting },
    { pose: sit({ nod: 34 }), say: 'Sit down on the end', hold: none, kit: waiting },
    { pose: take, say: 'Lean forward, back flat, and take one in each hand', hold: none, kit: waiting },
  ],
});

export const BENCH_LEADS = {
  'db-bench': flat,
  'close-press': flat,
};
