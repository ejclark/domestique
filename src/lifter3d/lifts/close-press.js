/** Close grip dumbbell press on a flat bench: palms facing, elbows kept by the ribs. */
import { SIDES } from './kit.js';
import { pressing, footing, lyingOn, pinned, breath, levered, facing } from './family-presses.js';

const PRESS = { open: 40, dip: 6, turn: 82, sweep: 0, under: 9, inward: 5, apart: -0.055, out: 2 };
export default {
  id: 'close-press', starts: 'top', still: ['feet', 'hips'],
  beat: { down: 2.1, turn: 0.12, up: 1.35, top: 0.5 },
  bench: { incline: 0, seat: 0 }, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['triceps'],
  rest: lyingOn(), once: true,
  work: (s) => levered(s),
  pose(k, { push }) {
    const b = breath(k, push);
    return {
      hips: [0.1, 0.53, 0], pelvis: facing(82), chest: facing(91 - 1.2 * b), head: facing(97.5), blades: pinned(k),
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, PRESS)])), legs: footing(-0.36, 0.24),
    };
  },
  sourced: [
    'Elbows close to the ribs, so the triceps does more (ace-chest-press, nfpt-close-grip); palms facing (ms-close-db).',
    'Straight arms over the shoulder joint, not the face (hk-db-bench, nasm-bench-elbow); wrist over elbow (nasm-bench-elbow, nsca-lifts).',
  ],
  ours: [
    '40 degrees from the ribs at the bottom: no source gives a number. The elbow only comes in on the way up, never out.',
    'The dumbbells end about a hand apart and never touch; the palms are 8 degrees short of facing, as elbows a little out turn them.',
  ],
};
