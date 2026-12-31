/** Close grip dumbbell press on a flat bench: palms facing, elbows kept by the ribs. */
import { SIDES, facing } from '../rig.js';
import { pressing, footing, lyingOn, pinned, braced, onBack, levered } from './family-presses.js';
import { mix } from '../maths.js';

const PRESS = { open: 37, dip: 6, turn: 82, sweep: 0, under: 9, inward: 5, apart: -0.052, out: 2 };
export default {
  id: 'close-press', starts: 'top', still: ['feet', 'hips'],
  beat: { down: 2.1, turn: 0.12, up: 1.35, top: 0.5 },
  bench: { incline: 0, seat: 0 }, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['triceps'],
  rest: lyingOn(), once: true,
  work: (s) => levered(s),
  wrong: 'His elbows flare out and it turns into a bench press.',
  pose(k, { push, breath, wrong = 0 }) {
    const { fill, give } = braced(k, push, breath), b = pinned(k);
    return {
      hips: [0.1, 0.53, 0], ...onBack(fill), head: facing(99.5 - 0.8 * push), blades: { back: b.back + 1.5 * give, up: b.up + 1.5 * fill - 1.5 * give },
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, wrong ? { ...PRESS, open: mix(PRESS.open, 80, wrong) } : PRESS)])), legs: footing(-0.36, 0.24),
    };
  },
  sourced: [
    'Elbows close to the ribs, so the triceps does more (ace-chest-press, nfpt-close-grip); palms facing (ms-close-db).',
    'Straight arms over the shoulder joint, not the face (hk-db-bench, nasm-bench-elbow); wrist over elbow (nasm-bench-elbow, nsca-lifts).',
  ],
  ours: [
    '37 degrees from the ribs at the bottom: no source gives a number. The elbow only comes in on the way up, never out.',
    'The dumbbells end about 1.5 cm apart and never touch; the palms are 8 degrees short of facing, as elbows a little out turn them.',
  ],
};
